import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// public/sw.js decides on every phone which version of the game it gets. So it is tried out here as a whole.
const SCOPE = 'https://example.org/igelgame/';
type Asked = { method: string; url: string; headers: Headers };
type Event = { request?: Asked; data?: string[]; waitUntil?: (work: Promise<unknown>) => void; respondWith?: (answer: Promise<Response>) => void };

function phone(server: Record<string, string>) {
  const listeners = new Map<string, (event: Event) => void>(), kept = new Map<string, string>(), asked: string[] = [];
  const line = { state: 'online' as 'online' | 'offline' | 'silent' };
  const short = (url: string) => url.replace(SCOPE, '');
  const store = {
    match: async (url: string) => kept.has(short(url)) ? new Response(kept.get(short(url))) : undefined,
    put: async (url: string, answer: Response) => { kept.set(short(url), await answer.text()); },
    keys: async () => [...kept.keys()].map(name => ({ url: SCOPE + name })),
    delete: async (url: string) => kept.delete(short(url))
  };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    addEventListener: (name: string, listener: (event: Event) => void) => listeners.set(name, listener),
    caches: { open: async () => store },
    registration: { scope: SCOPE },
    skipWaiting: () => {},
    // A second here is a millisecond there.
    setTimeout: (go: () => void, ms: number) => setTimeout(go, ms / 100),
    clearTimeout,
    fetch: async (request: string | Asked) => {
      const name = short(typeof request === 'string' ? request : request.url);
      asked.push(name);
      if (line.state === 'offline') throw TypeError('Failed to fetch');
      if (line.state === 'silent') return new Promise(() => {});
      const body = server[name.replace(/\?.*/, '')];
      return new Response(body ?? 'not found', { status: body === undefined ? 404 : 200 });
    }
  });
  /** What the page gets, or undefined if the browser is left to fetch the file itself. */
  const get = async (name: string, { method = 'GET', headers = {} } = {}) => {
    let answer: Promise<Response> | undefined;
    const url = name.startsWith('https:') ? name : SCOPE + name;
    listeners.get('fetch')!({ request: { method, url, headers: new Headers(headers) }, respondWith: given => { answer = given; } });
    return answer && (await answer).text();
  };
  const keep = async (...names: string[]) => {
    let work: Promise<unknown> | undefined;
    listeners.get('message')!({ data: names.map(name => SCOPE + name), waitUntil: given => { work = given; } });
    await work;
  };
  return { kept, asked, line, get, keep };
}

const first = { '': 'page 1', 'style.css': 'style 1', 'assets/main-aaaa.js': 'code 1', 'assets/cat-cccc.png': 'cat' };
const server: Record<string, string> = { ...first };
const { kept, asked, line, get, keep } = phone(server);
const used = (names: object) => Object.keys(names);

// The first visit goes past it; afterwards the page tells what it has needed.
await keep(...used(first), '?scene=editor', 'voice/de/1234.mp3', 'sw.js');
assert.deepEqual([...kept].sort(), Object.entries(first).sort(), 'everything but the spoken lines is kept, whatever the address says');

// Requests that are none of its business.
for (const [name, options] of [
  ['voice/de/1234.mp3', {}], ['style.css', { method: 'POST' }], ['created/tune.wav', { headers: { range: 'bytes=0-' } }], ['https://example.org/other/', {}]
] as const) assert.equal(await get(name, options), undefined, `${name} is left to the browser`);

// With a connection: lasting files come from the phone, all others fresh from the server.
asked.length = 0;
server['style.css'] = 'style 2';
assert.equal(await get('assets/main-aaaa.js'), 'code 1');
assert.equal(await get('style.css'), 'style 2', 'a change shows at once');
assert.equal(await get('?scene=editor'), 'page 1');
assert.deepEqual(asked, ['style.css', '?scene=editor'], 'lasting files are not asked for again');
server['assets/new-ffff.png'] = 'unknown so far';
assert.equal(await get('assets/new-ffff.png'), 'unknown so far', 'files it has never heard of come from the server');

// Without one.
line.state = 'offline';
assert.equal(await get('?touch=1'), 'page 1', 'the page opens without a connection');
assert.equal(await get('assets/cat-cccc.png'), 'cat');
await assert.rejects(get('assets/new-ffff.png'), /Failed to fetch/, 'what was never kept is missing');
line.state = 'online';
delete server['style.css'];
assert.equal(await get('style.css'), 'style 1', 'an error of the server is no reason to lose the copy');

// A new version.
const second = { '': 'page 2', 'style.css': 'style 3', 'assets/main-bbbb.js': 'code 2', 'assets/cat-cccc.png': 'cat' };
for (const name of used(server)) delete server[name];
Object.assign(server, second);
assert.equal(await get(''), 'page 2', 'a new version shows at once');
assert.equal(await get('assets/main-bbbb.js'), 'code 2');
delete server['assets/main-bbbb.js'];
const before = [...kept];
await assert.rejects(keep(...used(second)), /404/);
assert.ok(before.every(([name]) => kept.has(name)), 'the old version stays until the new one is complete');
server['assets/main-bbbb.js'] = 'code 2';
asked.length = 0;
await keep(...used(second));
assert.deepEqual([...kept].sort(), Object.entries(second).sort(), 'then it makes way');
assert.ok(!asked.includes('assets/cat-cccc.png'), 'files that did not change are not fetched again');

// A connection that never answers.
line.state = 'silent';
asked.length = 0;
assert.equal(await get(''), 'page 2', 'the copy comes after a while');
assert.equal(await get('style.css'), 'style 3');
assert.deepEqual(asked, [''], 'and at once from then on');
console.log('Service worker passed.');
