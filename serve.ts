// Serves game/ to this computer only, so it can be played:  node serve.ts [port]
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const gameFolder = resolve(import.meta.dirname, 'game');
const port = Number(process.argv[2] ?? 8190);
const kinds: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

createServer(async (request, response) => {
  try {
    const asked = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(join(gameFolder, asked.endsWith('/') ? `${asked}index.html` : asked));
    if (!file.startsWith(gameFolder + sep)) throw new Error('outside game/');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': kinds[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`GLAZEWAY is on http://localhost:${port}`));
