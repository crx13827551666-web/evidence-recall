import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};

const name = process.argv[2] ?? 'preview';
if (name !== 'preview' && name !== 'hosted') throw new Error('Use preview or hosted.');

const folder = new URL(`../build/${name}/`, import.meta.url);
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (!Object.hasOwn(FILES, pathname)) {
    response.writeHead(404).end('Not found');
    return;
  }
  const [file, type] = FILES[pathname];
  try {
    const body = await readFile(new URL(file, folder));
    response.writeHead(200, {
      'content-type': type,
      'cache-control': 'no-store',
      // Blocks inline code and every outside request, so the preview stays local.
      'content-security-policy': "default-src 'self'",
    });
    response.end(body);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end('Run "npm run build" first.');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Serving build/${name} at http://127.0.0.1:${port}`);
});
