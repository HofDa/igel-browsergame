// Server side of the world editor. Loaded per request by worldEditor.mjs, so edits here apply
// without a Vite restart (a restart re-optimizes dependencies and can leave Phaser missing).
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, rename, access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const hash = text => createHash('sha256').update(text).digest('hex');
const speakers = ['hedgehog','wood_mouse','dormouse','owl','fox','dog','frog','badger','blackbird','moth',
  'cat','marten','hen','sparrow','snail','bat','mole'];
// Qwen speaks every line as Pippa or Toni; the animal effects come afterwards.
const pippa = ['wood_mouse','dormouse','blackbird','moth','cat','hen','snail','bat'];
const moods = ['neutral','curious','excited','cautious','sleepy','warm'];
// Lines without a mood keep their old file names, so existing takes stay valid.
const file = line => hash(JSON.stringify(line.mood ? [1, line.speaker, line.text, line.mood] : [1, line.speaker, line.text])) + '.wav';
const validLine = l => speakers.includes(l?.speaker) && typeof l.text === 'string' && l.text.length <= 180 &&
  (l.mood === undefined || moods.includes(l.mood));
const flag = v => v === undefined || v === '' || (typeof v === 'string' && /^[\w-]{1,40}$/.test(v));
const voiced = l => validLine(l) && (!l.audio || l.audio === file(l));
const validChoice = c => c && typeof c.text === 'string' && c.text.length <= 80 && flag(c.set) &&
  typeof c.again === 'boolean' && Array.isArray(c.lines) && c.lines.length <= 8 && c.lines.every(voiced);
const valid = item => item && /^[\w-]{1,90}$/.test(item.asset) && typeof item.asset === 'string' &&
  [item.x,item.y,item.scale,item.radius].every(Number.isFinite) && item.scale >= .2 && item.scale <= 4 &&
  item.radius >= 20 && item.radius <= 300 && typeof item.flip === 'boolean' &&
  typeof item.event === 'string' && item.event.length < 60 && typeof item.after === 'boolean' &&
  Array.isArray(item.lines) && item.lines.length <= 32 && item.lines.every(voiced) &&
  (item.id === undefined || /^[\w-]{1,40}$/.test(item.id)) &&
  [undefined, 'near', 'interact'].includes(item.trigger) && [undefined, true, false].includes(item.repeat) &&
  flag(item.requires) && flag(item.unless) && flag(item.sets) &&
  (item.choices === undefined || (Array.isArray(item.choices) && item.choices.length <= 4 && item.choices.every(validChoice))) &&
  [undefined, true, false].includes(item.collect) && [undefined, true, false].includes(item.solid) &&
  (item.note === undefined || (typeof item.note === 'string' && item.note.length <= 240));

const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const validLake = l => l && /^[\w-]{1,40}$/.test(l.id) && typeof l.name === 'string' && l.name.length <= 40 &&
  int(l.x, 0, 1000000) && int(l.y, 0, 1000000) && int(l.w, 96, 1600) && int(l.h, 64, 1000) &&
  int(l.stamina, 0, 90) && ['', 'n', 'e', 's', 'w'].includes(l.current) && int(l.strength, 0, 40) && flag(l.sets) &&
  Array.isArray(l.treats) && l.treats.length <= 12 && l.treats.every(t => Number.isFinite(t?.x) && Number.isFinite(t?.y)) &&
  Array.isArray(l.ports) && l.ports.length <= 16 && l.ports.every(p => p && ['north','south','east','west'].includes(p.side) &&
    ['bank','ramp','drop','mud'].includes(p.kind) && [undefined, true, false].includes(p.goal) &&
    int(p.from, 0, 1600) && int(p.to, 0, 1600) && p.to - p.from >= 24 &&
    p.to <= (p.side === 'north' || p.side === 'south' ? l.w : l.h));
const validLandscape = land => land?.kind === 'landscape' &&
  land.chunks && typeof land.chunks === 'object' && !Array.isArray(land.chunks) &&
  Object.entries(land.chunks).every(([id, cells]) => /^\d{1,5},\d{1,5}$/.test(id) &&
    typeof cells === 'string' && /^[0gmlebkswprt]{1024}$/.test(cells)) &&
  Array.isArray(land.walls) && land.walls.length <= 1000 && land.walls.every(w =>
    ['fence','step','dry-stone','concrete','hedge','gate'].includes(w?.type) && flag(w.opens) &&
    (w.heightCm === undefined || int(w.heightCm, 1, 200)) &&
    (w.grip === undefined || (typeof w.grip === 'number' && w.grip >= 0 && w.grip <= 1)) &&
    [w.x,w.y,w.dx,w.dy].every(n => Number.isInteger(n) && n >= 0 && n <= 1000000) &&
    (w.dx === 0 || w.dy === 0) && w.dx+w.dy >= 16 && w.dx+w.dy <= 2048) &&
  (land.lakes === undefined || (Array.isArray(land.lakes) && land.lakes.length <= 20 && land.lakes.every(validLake)));

async function atomic(path, bytes) {
  const temp = path + '.' + randomUUID() + '.tmp';
  await writeFile(temp, bytes);
  await rename(temp, path);
}

async function generate(server, dir, lines, job) {
  const pending = [];
  for (const line of lines) {
    try { await access(join(dir, file(line))); job.done++; }
    catch { pending.push(line); }
  }
  if (!pending.length) return;
  const dsp = await server.ssrLoadModule('/src/game/systems/VoiceTransformer.ts');
  const child = spawn(join(homedir(), '.cache/igel-cast/env/bin/python'), ['tools/editor-voice.py'],
    { cwd: server.config.root, stdio: ['pipe', 'pipe', 'inherit'] });
  const result = new Promise(resolve => {
    child.once('error', () => resolve(-1));
    child.once('close', resolve);
  });
  const output = createInterface({input: child.stdout});
  child.stdin.on('error', () => {});
  child.stdin.end(JSON.stringify(pending.map(l => ({
    role: pippa.includes(l.speaker) ? 'pippa' : 'toni', text: l.text
  }))));
  let i = 0;
  for await (const message of output) {
    if (!message.startsWith('TAKE ')) continue;
    const line = pending[i++];
    const wav = dsp.decodeWavMono(await readFile(message.slice(5)));
    const take = dsp.transformVoiceToAnimal(wav.samples, wav.sampleRate, line.speaker, {
      strength: line.speaker === 'wood_mouse' ? .62 : .8, mood: line.mood
    });
    await atomic(join(dir, file(line)), dsp.encodeWav([take.samples], take.sampleRate));
    job.done++;
  }
  if (await result !== 0 || i !== pending.length) throw Error('Qwen render failed');
}

/** Handles /api/editor requests. `state` lives in the plugin, so it survives reloads of this file. */
export async function handle(server, state, req, res) {
  const dir = join(server.config.publicDir, 'created');
  const world = join(dir, 'world.json');
  const {jobs} = state;
  const send = (code, value) => res.writeHead(code, {'Content-Type':'application/json'}).end(JSON.stringify(value));
  const host = req.headers.host;
  if (req.method !== 'POST' || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || req.headers.origin !== 'http://' + host)
    return send(403, 'Editor nur lokal über localhost verfügbar.');
  if (!(Number(req.headers['content-length']) <= 2_000_000)) return send(413, 'Projekt zu groß.');
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (req.url === '/save') {
      if (!Array.isArray(data.items) || !data.items.every((item,i) => item?.kind === undefined ? valid(item) : i === data.items.length-1 && validLandscape(item))) return send(400, 'Ungültige Einträge.');
      const targetWorld = data.target === 'beutezug' ? join(dir, 'beutezug-world.json') : world;
      if (state.writing) return send(409, 'Bitte erneut speichern.');
      state.writing = true;
      try {
        let previous = [];
        try { previous = JSON.parse(await readFile(targetWorld, 'utf8')); }
        catch { previous = []; }
        if (JSON.stringify(previous) !== data.previous) return send(409, 'Welt wurde extern geändert. Bitte neu laden.');
        await atomic(targetWorld, JSON.stringify(data.items, null, 2) + '\n');
        return send(200, true);
      } finally { state.writing = false; }
    }
    if (req.url === '/status') return jobs.has(data.id) ? send(200, jobs.get(data.id)) : send(404, 'Auftrag abgelaufen. Bitte erneut vertonen.');
    if (req.url !== '/voices' || !Array.isArray(data) || !data.length || data.length > 64 ||
        !data.every(l => validLine(l) && l.text.trim())) return send(400, 'Bitte alle Texte ausfüllen.');
    if (state.busy) return send(409, 'Qwen arbeitet noch. Bitte später erneut versuchen.');
    const id = randomUUID();
    const job = {id, done:0, state:'running', files:data.map(file)};
    if (jobs.size >= 50) jobs.delete(jobs.keys().next().value);
    jobs.set(id, job);
    state.busy = true;
    generate(server, dir, data, job).then(() => { job.state = 'ready'; })
      .catch(e => { console.error(e); job.state = 'error'; }).finally(() => { state.busy = false; });
    send(202, job);
  } catch (e) { console.error(e); send(500, 'Editor-Fehler. Siehe Serverprotokoll.'); }
}
