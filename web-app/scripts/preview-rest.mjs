// Local QA only: no live API requests, account tokens, or production bucket.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../worker/index.js';
const handler = createHandler(async () => { throw Error('External APIs disabled in preview'); });
const root = new URL('../', import.meta.url);
const server = http.createServer(async (req, res) => {
 try {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/__qa/rest') {
   res.setHeader('Content-Type', 'text/html;charset=utf-8'); return res.end(await readFile(new URL('tests/fixtures/rest.html', root)));
  }
  if (url.pathname.startsWith('/api/')) { res.writeHead(503); return res.end('Preview: external API disabled'); }
  const response = await handler(new Request(url), {});
  res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
 } catch (_) { res.writeHead(500); res.end('Preview failed'); }
});
const portFlag=process.argv.indexOf('--port'),hostFlag=process.argv.indexOf('--host');
server.listen(Number(portFlag>=0?process.argv[portFlag+1]:process.env.PORT)||5173,hostFlag>=0?process.argv[hostFlag+1]:'127.0.0.1',()=>console.log('Rest QA preview ready'));
