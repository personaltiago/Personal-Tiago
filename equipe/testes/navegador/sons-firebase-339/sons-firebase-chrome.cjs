'use strict';
// Teste do 1.12.339: os sons do treino vêm do Firestore (professor/{T}/audios e audiopartes), não do servidor do ChatGPT.
// O bloco ap-workout-audio (quando e como o som toca) não muda. Página real, Firestore simulado, dados FICTÍCIOS, sem rede.
// Uso: node equipe/testes/navegador/sons-firebase-339/sons-firebase-chrome.cjs
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAIZ = path.resolve(__dirname, '../../../..');
const P339 = 'AgendaPersonal-1.12.339-Sons-Firebase-Para-Revisar.agenda.json', P338 = 'AgendaPersonal-1.12.338-Foto-Perfil-Firebase-Para-Revisar.agenda.json';
const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', UID = 'alunaTeste123', REV = 'r'.repeat(24);
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P339), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P338), 'utf8'));
  conferir('versão e sequência', novo.version === '1.12.339' && novo.sequence === 445 && !('agendaSignature' in novo));
  const bloco = (h, id) => { const i = h.indexOf('<script id="' + id + '">'); return h.slice(i, h.indexOf('</script>', i)); };
  const tira = (h, id) => { const i = h.indexOf('<script id="' + id + '">'); return h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9); };
  conferir('só muda ap-servidor-firebase (index, professor, cadastro)', novo.files['avaliacoes.html'] === velho.files['avaliacoes.html'] && ['index.html', 'professor.html', 'cadastro.html'].every(f => tira(novo.files[f], 'ap-servidor-firebase') === tira(velho.files[f], 'ap-servidor-firebase')));
  conferir('ap-workout-audio (descanso, quando e como toca) igual ao 1.12.338', ['index.html', 'professor.html'].every(f => bloco(novo.files[f], 'ap-workout-audio') === bloco(velho.files[f], 'ap-workout-audio')));
  const som = Buffer.alloc(900000, 7); const b64 = som.toString('base64'), partes = [b64.slice(0, 700000), b64.slice(700000)];
  const sha = crypto.createHash('sha256').update(som).digest('hex');
  const srv = http.createServer((q, r) => { r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); r.end(novo.files['index.html']); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [], chamadas = [];
  const c = await nav.newContext({viewport: {width: 412, height: 915}, locale: 'pt-BR'});
  const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message));
  const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
  const docf = f => JSON.stringify({name: 'x', fields: f, updateTime: 't1'});
  await pg.route(/^https:/, async r => {
    const u = decodeURIComponent(r.request().url()), m = r.request().method(); chamadas.push(m + ' ' + u);
    if (m === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
    if (u.includes('firestore.googleapis.com')) {
      if (u.endsWith('/documents/usuarios/' + UID)) return r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: docf({perfil: {stringValue: 'aluno'}, professorId: {stringValue: TEACHER}, ativo: {booleanValue: true}})});
      if (u.endsWith('/professor/' + TEACHER + '/audios/rest')) return r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: docf({kind: {stringValue: 'rest'}, professorId: {stringValue: TEACHER}, revision: {stringValue: REV}, mode: {stringValue: 'custom'}, name: {stringValue: 'Apito.mp3'}, type: {stringValue: 'audio/mpeg'}, bytes: {integerValue: String(som.length)}, sha256: {stringValue: sha}, updatedAt: {stringValue: '2026-12-02T00:00:00Z'}, partes: {integerValue: '2'}})});
      const mp = u.match(/\/audiopartes\/rest-r+-(\d)$/); if (mp) return r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: docf({dado: {stringValue: partes[+mp[1]]}})});
      if (/\/audios\//.test(u)) return r.fulfill({status: 404, headers: cors, body: '{}'});
      return r.fulfill({status: 404, headers: cors, body: '{}'});
    }
    return r.abort();
  });
  await pg.goto('http://127.0.0.1:' + srv.address().port + '/'); await pg.waitForTimeout(800);
  const res = await pg.evaluate(async ([uid]) => {
    const tok = 'x.' + btoa(JSON.stringify({user_id: uid, sub: uid})).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_') + '.assinatura-de-teste-0123456789';
    const ORIGEM = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site', h = {Authorization: 'Bearer ' + tok};
    const cat = await (await fetch(ORIGEM + '/api/workout-audio?choices=1', {headers: h, cache: 'no-store'})).json();
    const d = await fetch(ORIGEM + '/api/workout-audio/rest?revision=' + cat.sounds.rest.revision, {headers: h, cache: 'no-store'});
    const bytes = new Uint8Array(await d.arrayBuffer());
    return {rest: cat.sounds.rest, pause: cat.sounds.pause, extras: Object.keys(cat.extraSounds || {}).length, status: d.status, len: bytes.length, type: d.headers.get('Content-Type'), todos7: bytes.every(b => b === 7)};
  }, [UID]);
  conferir('catálogo vem do Firestore (descanso personalizado; pausa padrão; 8 opções extras)', res.rest && res.rest.custom && res.rest.name === 'Apito.mp3' && res.pause === null && res.extras === 8, JSON.stringify(res));
  conferir('som baixado dos pedaços, byte a byte, com o tipo certo', res.status === 200 && res.len === som.length && res.todos7 && res.type === 'audio/mpeg', JSON.stringify({status: res.status, len: res.len, type: res.type}));
  conferir('nada vai ao servidor do ChatGPT', !chamadas.some(u => /chatgpt\.site/.test(u)), chamadas.filter(u => /chatgpt/.test(u)).join(' | '));
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
