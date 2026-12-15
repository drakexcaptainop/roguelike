import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.HOLLOW_CAIRN_PORT ?? 5173);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (request, response) => {
  try {
    const route = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, route === '/' ? 'index.html' : '.' + route);
    const type = mime[extname(file)];
    if (!file.startsWith(root) || !type || !(await stat(file)).isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('Port ' + port + ' is in use. Try HOLLOW_CAIRN_PORT=5174 npm start.');
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});
server.listen(port, 'localhost', () => {
  console.log('Hollow Cairn · http://localhost:' + server.address().port);
  console.log('Test room    · http://localhost:' + server.address().port + '/dev.html');
});
