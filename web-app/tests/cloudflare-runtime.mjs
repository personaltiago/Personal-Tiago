// Roda o Worker GERADO (dist/server/index.js) dentro do workerd, o motor real do Cloudflare Workers.
// Os outros testes rodam no Node, que aceita coisas que o Cloudflare recusa: foi assim que o
// fetch com redirect:'error' (PR #73) derrubou toda rota autenticada com 503 em produção sem
// nenhum teste acusar. Aqui as chamadas ao Google saem pelo fetch do próprio workerd e caem num
// serviço falso (globalOutbound); o R2 é um bucket em memória. Exige `npm run build` antes.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, writeFile, copyFile, rm, access} from 'node:fs/promises';
import {createServer} from 'node:net';
import http from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const built = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'dist/server/index.js');
// Binário real (o node_modules/.bin/workerd é um script Node que abre outro processo e não morre junto).
const workerdModule = await import('workerd');
const workerd = workerdModule.default?.default ?? workerdModule.default;
await access(built).catch(() => { throw Error('Rode npm run build antes: falta ' + built); });

const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const port = await new Promise(ok => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const dir = await mkdtemp(path.join(tmpdir(), 'ap-workerd-'));

await copyFile(built, path.join(dir, 'index.js'));
await writeFile(path.join(dir, 'shim.mjs'), `import {createHandler} from './index.js';
class Bucket{map=new Map();n=0;
 async get(k){const i=this.map.get(k);if(!i)return null;return {...i,body:i.bytes,async json(){return JSON.parse(new TextDecoder().decode(i.bytes))},async text(){return new TextDecoder().decode(i.bytes)}}}
 async head(k){return this.get(k)}
 async put(k,v,o={}){const c=this.map.get(k),w=o.onlyIf;if(w?.etagMatches&&c?.etag!==w.etagMatches||w instanceof Headers&&w.get('If-None-Match')==='*'&&c)return null;const b=typeof v==='string'?new TextEncoder().encode(v):new Uint8Array(v instanceof ArrayBuffer?v:await new Response(v).arrayBuffer()),e=String(++this.n);this.map.set(k,{bytes:b,size:b.byteLength,etag:e,httpEtag:'"'+e+'"'});return {etag:e}}
 async delete(k){this.map.delete(k)}
 async list(){return {objects:[],truncated:false}}}
const handler=createHandler(),env={BUCKET:new Bucket()};
export default {fetch:request=>handler(request,env)};
`);
// Serviço falso no lugar do Google: o token decide quem é a pessoa; "redir" responde 302.
await writeFile(path.join(dir, 'google.mjs'), `export default {async fetch(request){
 const url=new URL(request.url),body=request.method==='POST'?await request.text():'';
 if(body.includes('"redir'))return new Response(null,{status:302,headers:{Location:'https://evil.example.invalid/'}});
 if(url.hostname==='identitytoolkit.googleapis.com')return Response.json({users:[{localId:body.includes('"teacher')?'${TEACHER}':'aluno1'}]});
 if(url.hostname==='firestore.googleapis.com')return Response.json({fields:{ativo:{booleanValue:true},perfil:{stringValue:'aluno'},professorId:{stringValue:'${TEACHER}'}}});
 return new Response('host não esperado: '+url.hostname,{status:599});
}};
`);
await writeFile(path.join(dir, 'config.capnp'), `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
 services = [ (name = "main", worker = .main), (name = "google", worker = .google) ],
 sockets = [ (name = "http", address = "127.0.0.1:${port}", http = (), service = "main") ]
);
const main :Workerd.Worker = ( modules = [ (name = "shim.mjs", esModule = embed "shim.mjs"), (name = "index.js", esModule = embed "index.js") ],
 compatibilityDate = "2024-09-23", compatibilityFlags = ["nodejs_compat"], globalOutbound = "google" );
const google :Workerd.Worker = ( modules = [ (name = "google.mjs", esModule = embed "google.mjs") ], compatibilityDate = "2024-09-23" );
`);

let log = '';
const proc = spawn(workerd, ['serve', 'config.capnp'], {cwd: dir, stdio: ['ignore', 'pipe', 'pipe']});
proc.stdout.on('data', d => log += d); proc.stderr.on('data', d => log += d);
// node:http direto (sem fetch): o fetch do Node pode passar por proxy do ambiente, e aqui é só localhost.
const local = (route, {method = 'GET', headers = {}, body} = {}) => new Promise((ok, fail) => {
  const req = http.request({host: '127.0.0.1', port, path: route, method, headers, timeout: 20000, agent: false}, res => {
    let text = ''; res.setEncoding('utf8'); res.on('data', d => text += d); res.on('end', () => ok({status: res.statusCode, text}));
  });
  req.on('timeout', () => req.destroy(Error('timeout em ' + route))); req.on('error', fail);
  if (body !== undefined) req.write(body); req.end();
});
try {
  for (let i = 0; ; i++) {
    try { await local('/'); break; } catch { if (i > 100 || proc.exitCode !== null) throw Error('workerd não subiu:\n' + log); await new Promise(r => setTimeout(r, 100)); }
  }
  const call = async (route, method, who, body = {}) => {
    return local(route, {method, headers: {
      ...(who ? {Authorization: 'Bearer ' + who + 'a'.repeat(40)} : {}), 'Content-Type': 'application/json', Origin: 'https://appassets.androidplatform.net'},
      ...(method === 'POST' ? {body: typeof body === 'string' ? body : JSON.stringify(body)} : {})});
  };
  const routes = [['/api/publish','POST'],['/api/android-installer','POST'],['/api/teacher-agenda','GET'],['/api/teacher-agenda','POST'],['/api/student-photo','POST'],['/api/student-photos','POST'],['/api/student-workout','POST'],['/api/student-workouts','POST'],['/api/student-evolution','POST'],['/api/feedback-request','POST'],['/api/feedback-inbox','POST'],['/api/feedback-submit','POST'],['/api/workout-audio','GET'],['/api/workout-audio/rest','POST'],['/api/workout-audio/rest','GET']];
  let checks = 0;
  for (const [route, method] of routes) {
    for (const who of ['teacher', 'aluno']) {
      const r = await call(route, method, who);
      assert.ok(r.status < 500, `${method} ${route} (${who}) deu ${r.status} no motor do Cloudflare: ${r.text}\n${log}`); checks++;
    }
    assert.equal((await call(route, method, null)).status, 401, `${method} ${route} sem login`); checks++;
    assert.equal((await call(route, method, 'redir')).status, 401, `${method} ${route}: redirecionamento do login não pode ser seguido`); checks++;
  }
  // A publicação passa da verificação de login e chega à validação do pacote (antes do PR #90: 503 "Etapa: authorization").
  const bad = await call('/api/publish', 'POST', 'teacher', '{"nao":"e um pacote"}');
  assert.equal(bad.status, 422, 'publicação inválida deve chegar à validação: ' + bad.text); checks++;
  console.log(`PASS: Worker gerado no workerd (motor do Cloudflare): ${checks} verificações — ${routes.length} rotas autenticadas sem 5xx para professor e aluno, 401 sem login e com redirecionamento, publicação chega à validação.`);
} finally {
  const exited = new Promise(r => proc.exitCode !== null ? r() : proc.once('exit', r));
  proc.kill('SIGKILL');
  await exited;
  proc.stdout.destroy(); proc.stderr.destroy();
  await rm(dir, {recursive: true, force: true});
}
