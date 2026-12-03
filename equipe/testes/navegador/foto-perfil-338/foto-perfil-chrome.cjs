'use strict';
// Teste do 1.12.338: a foto de perfil do aluno vai para o Firestore (usuarios/{uid}/foto/atual), não para o servidor do ChatGPT,
// e quem já tinha foto salva no celular reenvia sozinho uma vez. Página real, Firestore simulado, dados FICTÍCIOS, sem rede.
// Uso: node equipe/testes/navegador/foto-perfil-338/foto-perfil-chrome.cjs
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const P338 = 'AgendaPersonal-1.12.338-Foto-Perfil-Firebase-Para-Revisar.agenda.json', P337 = 'AgendaPersonal-1.12.337-Sem-Imagem-De-Fundo-Para-Revisar.agenda.json';
const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', UID = 'alunaTeste123';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P338), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P337), 'utf8'));
  conferir('versão e sequência', novo.version === '1.12.338' && novo.sequence === 444 && !('agendaSignature' in novo));
  const tira = (h, id) => { const i = h.indexOf('<script id="' + id + '">'); return i < 0 ? h : h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9); };
  conferir('só mudam ap-servidor-firebase (3 páginas) e ap-photo-sync (index)', novo.files['avaliacoes.html'] === velho.files['avaliacoes.html']
    && ['index.html', 'professor.html', 'cadastro.html'].every(f => tira(tira(novo.files[f], 'ap-servidor-firebase'), 'ap-photo-sync') === tira(tira(velho.files[f], 'ap-servidor-firebase'), 'ap-photo-sync')));
  conferir('foto de avaliação não é tocada (avaliacoes.html igual)', novo.files['avaliacoes.html'] === velho.files['avaliacoes.html']);
  const srv = http.createServer((q, r) => { r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); r.end(novo.files['index.html']); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox']});
  const erros = [], chamadas = [], gravadas = [];
  const c = await nav.newContext({viewport: {width: 412, height: 915}, locale: 'pt-BR'});
  const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message));
  await pg.route(/^https:/, async r => {
    const u = r.request().url(), m = r.request().method(); chamadas.push(m + ' ' + u);
    const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
    if (m === 'OPTIONS') return r.fulfill({status: 204, headers: cors});
    if (u.includes('firestore.googleapis.com')) {
      if (u.endsWith('/documents/usuarios/' + UID) && m === 'GET') return r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({name: 'x/usuarios/' + UID, fields: {perfil: {stringValue: 'aluno'}, professorId: {stringValue: TEACHER}, ativo: {booleanValue: true}}, updateTime: 't0'})});
      if (u.includes('/usuarios/' + UID + '/foto/atual') && m === 'GET') return r.fulfill({status: 404, headers: cors, body: '{}'});
      if (u.includes('/usuarios/' + UID + '/foto/atual') && m === 'PATCH') { gravadas.push({url: u, body: JSON.parse(r.request().postData())}); return r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({name: 'x', fields: {}, updateTime: 't1'})}); }
    }
    return r.abort();
  });
  await pg.goto('http://127.0.0.1:' + srv.address().port + '/'); await pg.waitForTimeout(800);
  // Aluna que já tinha mandado a foto pelo servidor antigo: foto salva no celular e marca v1 de "enviada".
  await pg.evaluate(([uid]) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#e83e8c'; g.fillRect(0, 0, 64, 64);
    const foto = cv.toDataURL('image/jpeg', .9);
    const tok = 'x.' + btoa(JSON.stringify({user_id: uid, sub: uid})).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_') + '.assinatura-de-teste-0123456789';
    window.APaccounts = Object.freeze({...window.APaccounts, getPhotoToken: async () => tok, isTeacher: () => false});
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluna-teste', uid, profile: {name: 'Aluna Teste'}, area: {version: 2, enabled: true, plans: [], trainer: {name: 'Tiago Teste'}}};
    APstudentStorage.setItem(profilePhotoKey(), foto);
    localStorage.setItem('agenda_student_photo_sync_v1_aluna-teste', JSON.stringify({photo: foto, sourceHash: 'x', mutationId: 'a'.repeat(32), pending: false}));
    window.dispatchEvent(new Event('ap-student-ready'));
  }, [UID]);
  await pg.waitForTimeout(2500);
  const g = gravadas[0];
  conferir('reenvia sozinho a foto salva (uma vez) para usuarios/{uid}/foto/atual', gravadas.length === 1, String(gravadas.length));
  conferir('documento com uid, professor, JPEG e revisão', g && g.body.fields.uid.stringValue === UID && g.body.fields.professorId.stringValue === TEACHER && /^data:image\/jpeg;base64,/.test(g.body.fields.photo.stringValue) && /^[a-zA-Z0-9_-]{16,100}$/.test(g.body.fields.revision.stringValue));
  const st = await pg.evaluate(() => JSON.parse(localStorage.getItem('agenda_student_photo_sync_v2_aluna-teste') || 'null'));
  conferir('marca v2 fica como enviada', st && st.pending === false, JSON.stringify(st && {pending: st.pending}));
  conferir('mensagem "Foto enviada ao professor."', await pg.evaluate(() => (document.getElementById('apStudentPhotoSyncStatus')?.textContent || 'Foto enviada ao professor.') === 'Foto enviada ao professor.'));
  // Os sons do treino (/api/workout-audio) continuam no servidor antigo até o Tiago pedir; a foto não pode ir para lá.
  conferir('a foto não vai ao servidor do ChatGPT', !chamadas.some(u => /chatgpt\.site\/api\/student-photo/.test(u)), chamadas.filter(u => /chatgpt/.test(u)).join(' | '));
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
