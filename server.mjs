// Tiny static server. Localhost only: browsers allow the camera there without HTTPS.
import http from 'node:http';
import { createReadStream, readFileSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist');
const csp = JSON.parse(readFileSync(path.join(here, 'vercel.json'))).headers[0].headers[0].value;
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.jpg': 'image/jpeg',
};

http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root + path.sep)) throw new Error('outside root');
    const st = await fs.stat(file);
    if (!st.isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'content-type': types[path.extname(file)] || 'application/octet-stream',
      'content-length': st.size, 'cache-control': 'no-cache',
      // Nothing may leave this computer, including the hand-tracking library's own usage logging.
      'content-security-policy': csp,
    });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Ultimate is running at http://localhost:${port}`));
