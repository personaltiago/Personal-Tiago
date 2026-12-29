'use strict';
// Bancada do site do aluno: a página montada como na publicação, o SDK do Firebase de verdade (o embutido no pacote), o emulador oficial
// do Firestore com as regras do projeto e um login fictício. Dados FICTÍCIOS. Nada sai da máquina: o navegador só conversa com um proxy
// local, que conhece os endereços do Firebase, leva todos para cá e recusa e anota qualquer outro.
//
// Precisa de Java e do emulador (baixado por: npm test --prefix firebase/security). Outro lugar: FIRESTORE_EMULATOR_JAR.
const http = require('node:http'), https = require('node:https'), net = require('node:net'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const {spawn, execFileSync} = require('node:child_process');
const RAIZ = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(RAIZ, 'site-aluno/montar.cjs'));
const PROJETO = 'agenda-personal-bdb58', PROFESSOR = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
// Os cabeçalhos que o Firebase Hosting manda em todos os arquivos (site-aluno/firebase.json).
const CABECALHOS = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(RAIZ, 'site-aluno/firebase.json'), 'utf8')).hosting.headers.find(h => h.source === '**').headers.map(h => [h.key, h.value]));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'site-aluno-')), SENHA = 'Ficticia1a';
const espera = ms => new Promise(r => setTimeout(r, ms));
// Espera uma condição assíncrona da página e diz se aconteceu. Não usar waitForFunction com função async: o Playwright recebe a promessa,
// que conta como verdadeira, e passa na hora sem conferir nada.
const ate = async (p, f, arg = null, prazo = 20000) => { for (const fim = Date.now() + prazo; ; await espera(250)) { if (await p.evaluate(f, arg).catch(() => false)) return true; if (Date.now() > fim) return false; } };
const ouvir = (s, porta = 0) => new Promise(r => s.listen(porta, '127.0.0.1', () => r(s.address().port)));

let total = 0, falhas = 0;
const repetidas = [];
const ver = (nome, ok, detalhe) => { total++; if (!ok) falhas++; console.log((ok ? 'OK     ' : 'FALHOU ') + nome + (ok ? '' : ' :: ' + JSON.stringify(detalhe ?? '').slice(0, 3200))); };

// Pacote completo de número mais alto na raiz, se nenhum for informado.
function pacoteAtual() {
  const n = f => Number((/^AgendaPersonal-1\.12\.(\d+)-.*\.agenda\.json$/.exec(f) || [])[1] || 0);
  return path.join(RAIZ, fs.readdirSync(RAIZ).sort((a, b) => n(b) - n(a))[0]);
}
function site(pacote, mudar) {
  const pasta = fs.mkdtempSync(path.join(TMP, 'site-')), aviso = console.warn; console.warn = () => {};
  try { montar(pacote, pasta); } finally { console.warn = aviso; }
  if (mudar) mudar(pasta);
  return pasta;
}

let emulador = null;
async function ligarEmulador() {
  const jar = process.env.FIRESTORE_EMULATOR_JAR || path.join(os.homedir(), '.cache/firebase/emulators/cloud-firestore-emulator-v1.22.0.jar');
  if (!fs.existsSync(jar)) throw Error('Emulador do Firestore não encontrado. Rode antes: npm ci --prefix firebase/security && npm test --prefix firebase/security');
  const s = net.createServer(), porta = await ouvir(s); await new Promise(r => s.close(r));
  const env = {...process.env}; delete env.JAVA_TOOL_OPTIONS;
  const p = spawn('java', ['-jar', jar, '--host', '127.0.0.1', '--port', String(porta), '--project_id', PROJETO, '--rules', path.join(RAIZ, 'firebase/firestore.rules')], {stdio: 'ignore', env});
  for (let i = 0; i < 300; i++) { if (p.exitCode !== null) throw Error('O emulador encerrou ao ligar.'); try { await fetch('http://127.0.0.1:' + porta + '/'); emulador = {porta, p}; return; } catch (_) { await espera(100); } }
  p.kill(); throw Error('O emulador não ligou no prazo.');
}
let certificado = null;
function cert() {
  if (certificado) return certificado;
  const k = path.join(TMP, 'k.pem'), c = path.join(TMP, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '2', '-subj', '/CN=bancada.local'], {stdio: 'ignore'});
  return certificado = {key: fs.readFileSync(k), cert: fs.readFileSync(c)};
}
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (uid, email) => { const t = Math.floor(Date.now() / 1000); return b64({alg: 'none', typ: 'JWT'}) + '.' + b64({iss: 'https://securetoken.google.com/' + PROJETO, aud: PROJETO, auth_time: t, user_id: uid, sub: uid, iat: t, exp: t + 3600, email, email_verified: true, firebase: {identities: {email: [email]}, sign_in_provider: 'password'}}) + '.'; };
const corpo = q => new Promise(ok => { const p = []; q.on('data', d => p.push(d)); q.on('end', () => ok(Buffer.concat(p).toString())); });
const valor = x => x === null ? {nullValue: null} : typeof x === 'boolean' ? {booleanValue: x} : typeof x === 'number' ? {integerValue: String(x)} : x instanceof Date ? {timestampValue: x.toISOString()} : {stringValue: String(x)};

// Cada bancada é um mundo: site, rede e uma conta. site: ok | caido | pendurado (conecta e não responde) | erro (503) | cortado (cai no
// meio do download). firebase: ok | caido | pendurado | cota (atende, mas recusa tudo: a cota grátis do dia acabou). hora: função que devolve a hora do servidor (null = resposta sem o cabeçalho Date).
// conta: aluno | professor (de quem é a conta que o login devolve).
let contagem = 0;
const COTA = {error: {code: 429, message: 'Quota exceeded.', status: 'RESOURCE_EXHAUSTED'}};
// Canal contínuo do Firestore, em quadros "tamanho\n[[n,[mensagem]],…]": cada escuta aceita vira escuta recusada, e cada gravação, erro.
function semCota(vem, vai, gravacao) {
  const letras = new (require('node:string_decoder').StringDecoder)('utf8'); let texto = '';
  const recusa = m => { const alvo = m[0]?.targetChange; return m[0] === 'noop' ? m : gravacao ? [COTA] : alvo?.targetChangeType === 'ADD' ? [{targetChange: {targetChangeType: 'REMOVE', targetIds: alvo.targetIds, cause: {code: 8, message: COTA.error.message}}}] : ['noop']; };
  vem.on('data', b => {
    texto += letras.write(b);
    for (let c; (c = /^(\d+)\n/.exec(texto)) && texto.length >= c[0].length + +c[1];) { const q = JSON.stringify(JSON.parse(texto.substr(c[0].length, +c[1])).map(([n, m]) => [n, recusa(m)])); texto = texto.slice(c[0].length + +c[1]); vai.write(q.length + '\n' + q); }
  });
  vem.on('end', () => vai.end());
}
async function bancada(pasta) {
  const uid = 'uidFicticio' + process.pid + 'n' + (++contagem), email = uid.toLowerCase() + '@example.com';
  const e = {pasta, site: 'ok', firebase: 'ok', hora: null, conta: 'aluno', sdkReserva: null, pedidos: [], fora: []}, abertos = new Set(), sessoes = new Map(), linha = [], anotar = x => linha.push((Date.now() % 1e6 / 1000).toFixed(2) + ' ' + x);
  const cuidar = s => { abertos.add(s); s.on('error', () => {}); s.on('close', () => abertos.delete(s)); };
  const documento = async (caminho, campos, metodo = 'PATCH') => {
    const r = await fetch('http://127.0.0.1:' + emulador.porta + '/v1/projects/' + PROJETO + '/databases/(default)/documents/' + caminho, {method: metodo, headers: {Authorization: 'Bearer owner', 'Content-Type': 'application/json'}, ...(campos ? {body: JSON.stringify({fields: Object.fromEntries(Object.entries(campos).map(([k, x]) => [k, valor(x)]))})} : {})});
    const t = await r.text(); if (!r.ok && r.status !== 404) throw Error(t); return t ? JSON.parse(t) : {};
  };
  const firebase = https.createServer(cert(), async (q, r) => {
    const host = q.headers.host.split(':')[0]; e.pedidos.push(host + ' ' + q.method + ' ' + q.url.split('?')[0]); anotar(q.method + ' ' + q.url.split('?')[0].slice(-46) + (/TYPE=(\w+)/.exec(q.url)?.[0] || ''));
    if (e.firebase === 'caido') return q.socket.destroy();
    if (e.firebase === 'pendurado') return;
    if (host === 'www.gstatic.com') { const f = e.sdkReserva && path.join(e.sdkReserva, path.basename(q.url)); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'Content-Type': 'text/javascript', 'Access-Control-Allow-Origin': '*'}); return r.end(fs.readFileSync(f)); }
    if (host === 'firestore.googleapis.com') {
      const cota = e.firebase === 'cota', canal = /\/(Listen|Write)\/channel\?/.exec(q.url);
      // A sessão do canal aberta antes da cota acabar já venceu, como acontece com o celular bloqueado: o app escuta tudo de novo.
      const sid = /[?&]SID=([^&]+)/.exec(q.url)?.[1]; if (sid && !sessoes.has(sid)) sessoes.set(sid, e.firebase);
      if (cota && sid && sessoes.get(sid) !== 'cota') { r.writeHead(400, {'Access-Control-Allow-Origin': '*'}); return r.end('Unknown SID'); }
      if (cota && !canal && q.method !== 'OPTIONS') { r.writeHead(429, {'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'}); return r.end(JSON.stringify(COTA)); }
      const p = http.request({host: '127.0.0.1', port: emulador.porta, path: q.url, method: q.method, headers: cota ? {...q.headers, 'accept-encoding': 'identity'} : q.headers}, s => { r.writeHead(s.statusCode, s.headers); if (cota && canal && q.method === 'GET') semCota(s, r, canal[1] === 'Write'); else s.pipe(r); }); p.on('error', x => { anotar('erro entre a bancada e o emulador: ' + x.code); r.destroy(); }); r.on('close', () => p.destroy()); return q.pipe(p);
    }
    const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': q.headers['access-control-request-headers'] || '*'}; if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
    const c = await corpo(q), j = (o, s = 200) => { r.writeHead(s, {...cors, 'Content-Type': 'application/json'}); r.end(JSON.stringify(o)); }, dono = e.conta === 'professor' ? PROFESSOR : uid, t = token(dono, email);
    if (host === 'securetoken.googleapis.com') return j({access_token: t, id_token: t, expires_in: '3600', refresh_token: 'rt', token_type: 'Bearer', user_id: dono});
    if (/accounts:signInWithPassword/.test(q.url)) { const p = JSON.parse(c); return p.email === email && p.password === SENHA ? j({localId: dono, email, idToken: t, refreshToken: 'rt', expiresIn: '3600'}) : j({error: {code: 400, message: 'INVALID_LOGIN_CREDENTIALS'}}, 400); }
    if (/accounts:signInWithIdp/.test(q.url)) return j({localId: dono, email, idToken: t, refreshToken: 'rt', expiresIn: '3600', providerId: 'google.com', federatedId: 'https://accounts.google.com/' + dono, rawId: dono, emailVerified: true});
    if (/accounts:lookup/.test(q.url)) return j({users: [{localId: dono, email, emailVerified: true, providerUserInfo: [{providerId: 'password', email, federatedId: email, rawId: email}], createdAt: '1700000000000', lastLoginAt: '1700000000000'}]});
    return j({error: {code: 404, message: 'NAO_SIMULADO'}}, 404);
  });
  firebase.on('connection', cuidar); const pf = await ouvir(firebase), CONHECIDOS = ['firestore.googleapis.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'www.gstatic.com'];
  const proxy = http.createServer((q, r) => { e.fora.push(q.url); r.writeHead(403); r.end(); });
  proxy.on('connect', (q, s, resto) => {
    const host = q.url.split(':')[0]; cuidar(s);
    if (!CONHECIDOS.includes(host)) { e.fora.push(host); return s.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
    if (e.firebase === 'caido') return s.destroy();
    if (e.firebase === 'pendurado') return;
    const d = net.connect(pf, '127.0.0.1', () => { s.write('HTTP/1.1 200 OK\r\n\r\n'); d.write(resto); d.pipe(s); s.pipe(d); }); d.on('error', () => s.destroy()); s.on('close', () => d.destroy());
  });
  const pp = await ouvir(proxy), TIPO = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
  const servidor = http.createServer((q, r) => {
    const nome = q.url.split('?')[0].replace(/^\/$/, '/index.html'), f = path.join(e.pasta, nome); e.pedidos.push('site ' + q.url);
    if (e.site === 'caido') return q.socket.destroy();
    if (e.site === 'pendurado') return;
    if (e.site === 'erro') { r.writeHead(503, {'Content-Type': 'text/html'}); return r.end('<h1>Quota exceeded</h1>'); }
    if (!f.startsWith(e.pasta) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    const b = fs.readFileSync(f), etag = '"' + crypto.createHash('sha256').update(b).digest('hex') + '"', h = {...CABECALHOS, 'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream', ETag: etag}, hora = e.hora ? e.hora() : Date.now();
    if (hora) h.Date = new Date(hora).toUTCString(); else r.sendDate = false;
    if (q.headers['if-none-match'] === etag) { r.writeHead(304, h); return r.end(); }
    e.pedidos.push('baixou ' + nome); r.writeHead(200, {...h, 'Content-Length': b.length});
    if (e.site === 'cortado' && nome === '/index.html') { r.write(b.subarray(0, b.length >> 1)); return setTimeout(() => q.socket.destroy(), 200); }
    r.end(b);
  });
  servidor.on('connection', cuidar); const url = 'http://localhost:' + await ouvir(servidor) + '/';
  const cortar = () => { for (const s of abertos) s.destroy(); };

  // Um celular: o contexto do navegador guarda tudo entre fechar e abrir o app. instalado: aberto pelo ícone da tela inicial.
  let nav = null; const erros = [];
  async function celular({instalado = true, inicio, escala = 1} = {}) {
    nav = nav || await require(process.env.PLAYWRIGHT_CORE || 'playwright').chromium.launch({args: ['--no-sandbox', '--ignore-certificate-errors'], proxy: {server: 'http://127.0.0.1:' + pp, bypass: 'localhost'}, ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
    const ctx = await nav.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: escala, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', ignoreHTTPSErrors: true});
    if (instalado) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', {get: () => true}));
    // Relógio do celular: relogio(dias) adianta ou atrasa a data que a página enxerga, na hora e nas próximas aberturas.
    await ctx.addInitScript(() => { const R = Date, d = () => Number(localStorage.teste_desvio || 0); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + d()); } static now() { return R.now() + d(); } }; });
    if (inicio) await ctx.addInitScript(inicio);
    ctx.on('page', p => p.on('pageerror', x => erros.push(x.message.slice(0, 300))));
    let p = null;
    const cel = {ctx, get p() { return p; },
      // Fecha e abre o app. Volta quando o treino está na tela, ou quando o app desistiu (tela de login), com o tempo que levou.
      async abrir(prazo = 25000) {
        if (p) await p.close(); p = await ctx.newPage(); const t = Date.now(); let erro = '';
        await p.goto(url, {waitUntil: 'commit', timeout: prazo}).catch(x => { erro = (/ERR_\w+|Timeout/.exec(x.message) || ['falhou'])[0]; });
        if (!erro) await p.waitForFunction(() => window.__AP_STUDENT_CONTEXT?.area || document.body?.dataset.view === 'login', null, {timeout: prazo}).catch(() => {});
        return {ms: Date.now() - t, erro, ...await cel.olhar()};
      },
      async entrar() {
        await cel.abrir(4000); await p.click('#apSiteEmail'); await p.fill('#email', email); await p.fill('#password', SENHA);
        await p.evaluate(() => { const r = document.getElementById('remember'); if (!r.checked) r.click(); });
        await p.click('#form button[type=submit]');
        await cel.chegar(() => p.click('#form button[type=submit]'));
        return cel.olhar();
      },
      // Depois de tocar em entrar: espera o treino na tela ou, quando pedido, o recado que tem esse texto.
      async chegar(repetir, texto = '') {
        const chegou = () => p.waitForFunction(t => { const r = ['apAccountStatus', 'apGoogleStatus'].map(i => document.getElementById(i)?.textContent || ''); return (t ? r.some(x => x.includes(t)) : window.__AP_STUDENT_CONTEXT?.area) ? 'chegou' : r.some(x => x.startsWith('Sem conexão com o servidor')) && 'sem conexão'; }, texto, {timeout: 20000}).then(r => r.jsonValue(), () => 'nada em 20 s');
        const estado = async () => JSON.stringify({...await cel.olhar(), conta: await p.evaluate(() => ({papel: window.__AP_STUDENT_CONTEXT?.role || null, conectado: Object.keys(localStorage).some(k => k.startsWith('firebase:authUser'))})), agora: (Date.now() % 1e6 / 1000).toFixed(2), linha: linha.slice(-26)});
        let fim = await chegou();
        // Raro, e só visto com a máquina cheia: o canal do emulador não abre nos 10 s que o SDK espera, e a primeira leitura volta como "sem
        // conexão". Tenta de novo, como o aluno faria, e deixa anotado. Duas vezes na mesma rodada reprova.
        if (fim === 'sem conexão') { repetidas.push(await estado()); await repetir(); fim = await chegou(); }
        if (fim !== 'chegou') throw Error('não entrou (' + fim + '): ' + await estado());
        await espera(400);
      },
      // O service worker ficou pronto e guardou a página.
      copia: (texto = '', prazo) => ate(p, async t => { const r = await navigator.serviceWorker.getRegistration(), c = r?.active?.state === 'activated' && await caches.match('/'); return !!c && (!t || (await c.text()).includes(t)); }, texto, prazo),
      olhar: () => p.evaluate(() => { const c = window.__AP_STUDENT_CONTEXT, x = id => document.getElementById(id), trava = x('apStudentAccessBlocked'), st = x('apAccountStatus'); return {tela: document.body.dataset.view || '', ficha: c?.area?.plans?.[0]?.name || null, bloqueado: !!trava && !trava.hidden, recado: st && !st.hidden ? st.textContent : '', aviso: x('apStudentAreaHomeStatus')?.textContent || '', salvo: Object.keys(localStorage).some(k => k.startsWith('agenda_student_area_v2_')), cadastro: Object.keys(localStorage).some(k => k.startsWith('ap_site_cadastro_v1_'))}; }).catch(() => ({tela: '', ficha: null})),
      async semRede(modo = 'caido') { e.site = e.firebase = modo; if (modo === 'caido') await ctx.setOffline(true); cortar(); },
      async comRede() { e.site = e.firebase = 'ok'; await ctx.setOffline(false); cortar(); },
      relogio: dias => p.evaluate(ms => { localStorage.teste_desvio = ms; }, dias * 864e5)
    };
    return cel;
  }
  // O que o professor grava: cadastro aprovado e ficha.
  const area = (extra = {}) => { const ex = (id, name, n) => ({id, name, muscles: 'Costas', rows: Array.from({length: n}, () => ({reps: '10', load: 40, rest: 60}))}); return {version: 2, professorId: PROFESSOR, studentId: 'aluno-ficticio', studentUid: uid, enabled: true, archived: false, profile: {name: 'Aluno Fictício', email, phone: '65999990000', birth: '1990-01-01', gender: 'Masculino', type: 'online', photo: '', goal: ''}, plans: [{id: 'f1', name: 'Ficha fictícia', goal: '', notes: '', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: null, notes: '', minutes: 50, exercises: [ex('e1', 'Remada baixa', 2), ex('e2', 'Puxada alta', 1)]}]}], ...extra}; };
  const professor = {
    cadastro: (extra = {}) => documento('usuarios/' + uid, {nome: 'Aluno Fictício', email, whatsapp: '65999990000', nascimento: '1990-01-01', genero: 'Masculino', perfil: 'aluno', ativo: true, professorId: PROFESSOR, criadoEm: new Date(), ...extra}),
    ficha: (extra = {}) => { const a = area(extra); return documento('usuarios/' + uid + '/treinos/atual', {version: 2, professorId: PROFESSOR, studentId: a.studentId, studentUid: uid, payload: JSON.stringify(a), updatedAt: new Date()}); },
    // Exclusão definitiva: o registro que o celular do aluno lê, sem o cadastro nem a ficha.
    excluir: async () => { await documento('exclusoes/' + uid, {etapa: 'concluida', iniciadaEm: new Date()}); await documento('usuarios/' + uid + '/treinos/atual', null, 'DELETE'); await documento('usuarios/' + uid, null, 'DELETE'); },
    fichaNova: nome => professor.ficha({plans: [{...area().plans[0], name: nome}]}),
    treinosRecebidos: async () => ((await documento('usuarios/' + uid + '/sessoes', null, 'GET')).documents || []).length
  };
  await professor.cadastro(); await professor.ficha();
  return {e, url, uid, email, proxy: 'http://127.0.0.1:' + pp, erros, cortar, celular, professor, fim: async () => { if (nav) await nav.close(); for (const s of [firebase, proxy, servidor]) s.close(); cortar(); }};
}

// Roda as situações em paralelo, cada uma na própria bancada, e termina com o placar. Google só aparece em "fora" por hábito do Chromium.
async function rodar(situacoes, juntas = 4) {
  if (!situacoes.length) { console.log('REPROVADO: nenhuma situação com esse nome'); process.exit(1); }
  await ligarEmulador(); const fila = [...situacoes];
  try {
    await Promise.all(Array.from({length: juntas}, async () => { for (let f; (f = fila.shift());) { try { await f(); } catch (x) { ver(f.name + ' terminou', false, x.message); } } }));
  } finally { emulador.p.kill(); fs.rmSync(TMP, {recursive: true, force: true}); }
  for (const x of repetidas) console.log('AVISO  entrada repetida: ' + x.slice(0, 3200));
  if (repetidas.length > 1) ver('no máximo uma entrada repetida por demora do emulador', false, repetidas.length);
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
}
module.exports = {bancada, rodar, ver, espera, ate, site, pacoteAtual, TMP, RAIZ};

// Só os servidores, para o teste no motor do Safari (sem-internet-webkit.py): responde na primeira linha com os endereços e obedece ao que
// chega pela entrada, uma ordem por linha: caido | ok | ficha <nome> | conta <aluno|professor> | recebidos.
if (require.main === module) (async () => {
  await ligarEmulador(); const b = await bancada(site(process.argv[2] ? path.resolve(process.argv[2]) : pacoteAtual())), diz = o => console.log(JSON.stringify(o));
  diz({url: b.url, proxy: b.proxy, email: b.email, senha: SENHA});
  for await (const linha of require('node:readline').createInterface({input: process.stdin})) {
    const [ordem, ...resto] = linha.split(' ');
    if (ordem === 'caido' || ordem === 'ok') { b.e.site = b.e.firebase = ordem; b.cortar(); diz({feito: ordem}); }
    else if (ordem === 'ficha') { await b.professor.fichaNova(resto.join(' ')); diz({feito: ordem}); }
    else if (ordem === 'conta') { b.e.conta = resto[0]; diz({feito: ordem}); }
    else if (ordem === 'recebidos') diz({recebidos: await b.professor.treinosRecebidos()});
  }
  await b.fim(); emulador.p.kill(); fs.rmSync(TMP, {recursive: true, force: true}); process.exit(0);
})().catch(x => { console.error(x.message); if (emulador) emulador.p.kill(); process.exit(1); });
