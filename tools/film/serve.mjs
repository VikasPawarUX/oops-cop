// node serve.mjs folder : keeps the trailer's pictures and sounds, and hands them back. Only for this computer.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; const D = path.resolve(process.argv[2]);
http.createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5199'); r.setHeader('Cache-Control', 'no-store'); r.setHeader('Access-Control-Allow-Headers', 'content-type'); if (q.method === 'OPTIONS') { r.statusCode = 204; return r.end(); } const m = q.url.split('?')[0].match(/^\/((?:[a-z0-9]+\/)?[a-z0-9]+\.(?:jpg|json|wav))$/); if (!m) { r.statusCode = 404; return r.end(); } const f = path.join(D, m[1]);
  if (q.method === 'POST') { const b = []; q.on('data', (d) => b.push(d)).on('end', () => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.concat(b)); r.end('ok'); }); } else if (fs.existsSync(f)) fs.createReadStream(f).pipe(r); else { r.statusCode = 404; r.end(); }
}).listen(5196, '127.0.0.1');
