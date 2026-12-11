const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json' };
http.createServer((request, response) => {
  try {
    let target = path.resolve(root, '.' + decodeURIComponent(request.url.split('?')[0]));
    if (target !== root && !target.startsWith(root + path.sep)) { response.writeHead(403); return response.end(); }
    if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    response.setHeader('Content-Type', types[path.extname(target)] || 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-store');
    response.end(fs.readFileSync(target));
  } catch { response.writeHead(404); response.end('Not found'); }
}).listen(Number(process.argv[2]) || 8768, '127.0.0.1', () => console.log('Overland test server ready'));
