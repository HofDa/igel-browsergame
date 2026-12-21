// Keeps the game on the phone, so that it opens without a connection and need not ask for each of its files again.
// Files in assets/ carry a fingerprint of their content in their name: once here, they are never asked for again.
// All others are asked for every time, so that a new version shows at once. Their copies are for times without a connection.

const STORE = 'igel';
/** A connection that takes longer than this to answer is none, and is not tried again for the rest of the start. */
const PATIENCE_MS = 4000, DISAPPOINTMENT_MS = 30000;
let disappointedUntil = 0;

addEventListener('install', () => { skipWaiting(); });

/**
 * The page sends what it has needed, and which version of the game it is. Classic and Year 2 need different files: what
 * one start of a version needed is kept along with what the others needed. The old version goes only when the new one is
 * complete. Files the page asks for after its first list come as an addition to it. Pages from before this message
 * carried a version send a bare list.
 */
let queue = Promise.resolve();
addEventListener('message', event => {
  const { build = '', files, more = false } = Array.isArray(event.data) ? { files: event.data } : event.data;
  const work = queue.then(() => keep(build, files, more));
  queue = work.catch(() => {});
  event.waitUntil(work);
});

/** Where the list of what the current version has needed so far is kept, apart from the files themselves. */
const LIST = 'igel-list', LIST_KEY = 'list.json';

async function keep(build, files, more) {
  const [store, lists] = await Promise.all([caches.open(STORE), caches.open(LIST)]);
  const known = await (await lists.match(LIST_KEY))?.json().catch(() => undefined);
  const sent = new Set(files.filter(isOurs).map(plain));
  const wanted = new Set(known?.build === build ? [...known.files, ...sent] : sent);
  // Whatever the page has just loaded comes from the browser's own memory here, in the version the page has seen.
  await Promise.all([...sent].map(async file => {
    if (isLasting(file) && await store.match(file)) return;
    const answer = await fetch(file, { cache: 'force-cache' });
    if (!answer.ok) throw Error(`${file}: ${answer.status}`);
    await store.put(file, answer);
  }));
  // An addition from another version, say from a second tab, must not take the place of a whole list.
  if (more && known?.build !== build) return;
  await lists.put(LIST_KEY, new Response(JSON.stringify({ build, files: [...wanted] })));
  for (const { url } of await store.keys()) if (!wanted.has(url)) await store.delete(url);
}

addEventListener('fetch', event => {
  const { request } = event;
  // Players for sound ask for parts of a file, which only a server can answer.
  if (request.method !== 'GET' || request.headers.has('range') || !isOurs(request.url)) return;
  event.respondWith(isLasting(request.url) ? fromPhone(request) : fromServer(request));
});

async function fromPhone(request) {
  const store = await caches.open(STORE);
  return await store.match(plain(request.url)) ?? fetch(request);
}

async function fromServer(request) {
  const store = await caches.open(STORE), kept = await store.match(plain(request.url));
  if (kept && Date.now() < disappointedUntil) return kept;
  const answer = fetch(request, { cache: 'no-cache' });
  if (!kept) return answer;
  let waiting;
  const tired = new Promise(resolve => {
    waiting = setTimeout(() => {
      disappointedUntil = Date.now() + DISAPPOINTMENT_MS;
      resolve(kept);
    }, PATIENCE_MS);
  });
  const known = answer.then(it => it.ok ? it : kept, () => kept).finally(() => clearTimeout(waiting));
  return Promise.race([known, tired]);
}

const path = url => url.slice(registration.scope.length);
/** The game without its spoken lines: there are 48 MB of them. */
const isOurs = url => url.startsWith(registration.scope) && !path(url).startsWith('voice/') && path(url) !== 'sw.js';
const isLasting = url => path(url).startsWith('assets/');
/** Without ?scene=… and the like. */
const plain = url => url.replace(/[?#].*/, '');
