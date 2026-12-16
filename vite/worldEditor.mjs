import { stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The editor API lives in worldEditorApi.mjs and is imported at request time, not at config time.
// Vite therefore does not treat it as a config dependency and does not restart when it changes.
const api = fileURLToPath(new URL('./worldEditorApi.mjs', import.meta.url));
let loaded;

async function load() {
  const {mtimeMs} = await stat(api);
  if (loaded?.mtimeMs !== mtimeMs) loaded = {mtimeMs, module: await import(pathToFileURL(api).href + '?v=' + mtimeMs)};
  return loaded.module;
}

export const worldEditor = {
  name: 'world-editor',
  configureServer(server) {
    const state = {busy: false, writing: false, jobs: new Map()};
    server.middlewares.use('/api/editor', async (req, res) => {
      try { await (await load()).handle(server, state, req, res); }
      catch (e) {
        console.error(e);
        if (!res.headersSent) res.writeHead(500, {'Content-Type': 'application/json'}).end(JSON.stringify('Editor-Fehler. Siehe Serverprotokoll.'));
      }
    });
  }
};
