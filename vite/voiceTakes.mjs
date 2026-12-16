import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const limit = 32 * 1024 * 1024;

function isMonoWav(data) {
  return data.length >= 46 && data.length % 2 === 0 &&
    data.toString('latin1', 0, 4) === 'RIFF' && data.readUInt32LE(4) === data.length - 8 &&
    data.toString('latin1', 8, 16) === 'WAVEfmt ' && data.readUInt32LE(16) === 16 &&
    data.readUInt16LE(20) === 1 && data.readUInt16LE(22) === 1 &&
    data.readUInt32LE(24) >= 8000 && data.readUInt32LE(24) <= 192000 &&
    data.readUInt32LE(28) === data.readUInt32LE(24) * 2 &&
    data.readUInt16LE(32) === 2 && data.readUInt16LE(34) === 16 &&
    data.toString('latin1', 36, 40) === 'data' && data.readUInt32LE(40) === data.length - 44;
}

export const voiceTakes = {
  name: 'voice-takes',
  configureServer(server) {
    server.middlewares.use('/api/voice-takes', async (req, res) => {
      const fail = code => res.writeHead(code).end();
      if (req.method !== 'POST') return fail(405);
      const host = req.headers.host;
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          req.headers.origin !== 'http://' + host) return fail(403);
      if (req.headers['content-type'] !== 'audio/wav') return fail(415);
      const size = Number(req.headers['content-length']);
      if (!Number.isSafeInteger(size) || size > limit) return fail(413);
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const data = Buffer.concat(chunks);
        if (!isMonoWav(data)) return fail(400);
        const dir = join(server.config.root, 'voice-takes');
        await mkdir(dir, { recursive: true, mode: 0o700 });
        const name = new Date().toISOString().replaceAll(':', '-') + '-' + randomUUID().slice(0, 8) + '.wav';
        await writeFile(join(dir, name), data, { flag: 'wx', mode: 0o600 });
        res.writeHead(201, { 'Content-Type': 'application/json' }).end(JSON.stringify({ name }));
      } catch {
        fail(500);
      }
    });
  }
};
