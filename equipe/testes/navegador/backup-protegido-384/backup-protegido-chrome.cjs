'use strict';
// Teste no Chromium do 1.12.384 (backup protegido por senha). Página real do professor, botões reais da janela "Backup completo",
// dados FICTÍCIOS, rede isolada (nada sai do Chromium). Confere também, fora do navegador, que o arquivo segue o padrão anunciado
// (PBKDF2-HMAC-SHA-256 + AES-256-GCM, cabeçalho autenticado, gzip) abrindo-o com o node:crypto, sem o código do app.
// Uso: node equipe/testes/navegador/backup-protegido-384/backup-protegido-chrome.cjs [pacote]
// CONTROLE: no 1.12.382 (anterior) o arquivo de backup sai legível; o roteiro precisa reprovar.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const pacoteArq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.384-Backup-Protegido-Por-Senha-Para-Revisar.agenda.json');
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', ORIGEM = 'https://t.local/', DB_KEY = 'agendaPersonalTL_v1', AVAL = 'tiago-lima-avaliacoes-v1', PIX = 'agendaPersonalPixReceipts_v1';
const SENHA = 'senha-ficticia-7Q!', NOME = 'Bianca Ficticia Zuleide', FONE = '(69) 90000-1234';
let falhas = 0, mudo = false, externos = 0;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 300))); if (!ok) falhas++; return ok; };
const info = t => { if (!mudo) console.log('INFO ' + t); };

const AGENDA = {students: [{id: 'f-bia', name: NOME, phone: FONE, cpf: '000.000.001-00', studentType: 'online', photoDataUrl: 'data:image/png;base64,' + Buffer.from('foto-ficticia-'.repeat(50)).toString('base64')}],
  lessons: [], workoutPlans: [{id: 'f-ficha', studentId: 'f-bia', name: 'Treino A', days: []}],
  payments: [{id: 'f-pg-1', studentId: 'f-bia', studentName: NOME, dueDate: '2026-12-01', paidAt: '2026-12-01', amount: '150,00', method: 'pix'}], workoutExecutions: []};
const AVALIACOES = {clients: [{id: 'f-cli', name: NOME, agendaStudentId: 'f-bia', assessments: [{id: 'f-av-1', date: '2026-12-01', data: {weight: 61}, photos: [], createdAt: '2026-12-01T10:00:00.000Z'}]}]};
const COMPROVANTE = 'comprovante-pix-ficticio-' + 'x'.repeat(2000);

function preparo(T) { window.APaccounts = {isTeacher: () => true, teacherUid: () => T, getPublicationToken: () => Promise.resolve('token-ficticio'), retry() {}, logout() {}, registrationSdk: () => null}; }
async function contexto(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Cuiaba', acceptDownloads: true});
  await ctx.addInitScript(preparo, T);
  await ctx.route('**/*', r => { const u = r.request().url();
    if (u === ORIGEM + '?vazio') return r.fulfill({contentType: 'text/html', body: '<!doctype html><title>vazio</title>'});
    if (u === ORIGEM) return r.fulfill({contentType: 'text/html', body: html});
    externos++; return r.abort(); });
  return ctx;
}
async function comAppFechado(ctx, fn, arg) { const p = await ctx.newPage(); await p.goto(ORIGEM + '?vazio'); const r = await p.evaluate(fn, arg); await p.close(); return r; }
const semear = ({DB_KEY, AVAL, PIX, AGENDA, AVALIACOES, COMPROVANTE}) => { localStorage.setItem(DB_KEY, JSON.stringify(AGENDA)); localStorage.setItem(AVAL, JSON.stringify(AVALIACOES));
  return new Promise((res, rej) => { const q = indexedDB.open(PIX, 1); q.onupgradeneeded = () => q.result.createObjectStore('receipts', {keyPath: 'key'});
    q.onsuccess = () => { const tx = q.result.transaction('receipts', 'readwrite'); tx.objectStore('receipts').put({key: 'f-pg-1', blob: new Blob([COMPROVANTE], {type: 'text/plain'})}); tx.oncomplete = () => { q.result.close(); res(); }; tx.onerror = () => rej(tx.error); }; q.onerror = () => rej(q.error); }); };
const foto = ({DB_KEY, PIX}) => new Promise(res => { const q = indexedDB.open(PIX); q.onsuccess = () => { const g = q.result.transaction('receipts').objectStore('receipts').get('f-pg-1');
  g.onsuccess = async () => { const t = g.result ? await g.result.blob.text() : null; q.result.close(); res({agenda: localStorage.getItem(DB_KEY), pix: t}); }; }; });
async function abrirApp(ctx, erros, dialogo) {
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push((e.stack || e.message).slice(0, 300)));
  page.on('dialog', d => { dialogo.vistos.push(d.message()); (dialogo.aceitar ? d.accept() : d.dismiss()).catch(() => {}); });
  await page.goto(ORIGEM, {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForFunction(() => typeof APFullBackupCore === 'object' && !!document.getElementById('moreFullBackup'), null, {timeout: 60000});
  await page.evaluate(() => { const b = document.getElementById('moreFullBackup'); for (let i = 0; i < 2 && !document.getElementById('apFullBackup').open; i++) b.click(); });
  return page;
}
const status = page => page.locator('#apFullBackup [data-status]').innerText();
const senhaAberta = page => page.waitForFunction(() => document.getElementById('apBackupSenha')?.open === true, null, {timeout: 30000});
async function digitar(page, senha, confirma) {
  await senhaAberta(page);
  await page.locator('#apBackupSenha [data-senha]').fill(senha);
  if (confirma !== undefined) await page.locator('#apBackupSenha [data-confirma]').fill(confirma);
  await page.locator('#apBackupSenha [data-ok]').click();
}
async function criar(page, {senha = SENHA, confirma = SENHA, cancelar = false} = {}) {
  const dl = page.waitForEvent('download', {timeout: 120000}).catch(() => null);
  await page.locator('#apFullBackup [data-export]').click();
  if (cancelar) { await senhaAberta(page); await page.locator('#apBackupSenha [data-cancelar]').click(); }
  else await digitar(page, senha, confirma);
  if (cancelar) { await page.waitForFunction(() => /cancelado/.test(document.querySelector('#apFullBackup [data-status]').textContent), null, {timeout: 30000}); return null; }
  const d = await dl; return d ? fs.readFileSync(await d.path()) : null;
}
async function escolher(page, buffer) {
  await page.locator('#apFullBackup [data-file]').setInputFiles({name: 'backup-ficticio.json', mimeType: 'application/json', buffer});
}
const previa = page => page.waitForFunction(() => { const p = document.querySelector('#apFullBackup [data-preview]').textContent, s = document.querySelector('#apFullBackup [data-status]').textContent;
  return /Criado em/.test(p) ? 'ok' : /inválid|outra conta|cancelad|50 MB|Atualize/.test(s) && !document.getElementById('apBackupSenha')?.open ? 'erro:' + s : false; }, null, {timeout: 120000}).then(h => h.jsonValue());

// Abre o arquivo sem o app: o formato é o anunciado e o conteúdo é o backup de sempre (format 1 com o SHA-256 correto).
function abrirForaDoApp(f, senha) {
  const ad = Buffer.from(JSON.stringify([f.format, f.appId, f.owner, f.createdAt, f.kdf.name, f.kdf.hash, f.kdf.iterations, f.kdf.salt, f.cipher.name, f.cipher.iv, f.cipher.tagLength, f.compression]));
  const chave = crypto.pbkdf2Sync(Buffer.from(senha.normalize('NFC')), Buffer.from(f.kdf.salt, 'base64'), f.kdf.iterations, 32, 'sha256');
  const c = Buffer.from(f.ciphertext, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', chave, Buffer.from(f.cipher.iv, 'base64'));
  d.setAAD(ad); d.setAuthTag(c.subarray(c.length - 16));
  let p = Buffer.concat([d.update(c.subarray(0, c.length - 16)), d.final()]);
  if (f.compression === 'gzip') p = zlib.gunzipSync(p);
  return JSON.parse(p.toString('utf8'));
}
function fechar(f, senha, conteudo) { // cifra como o app (para os casos de arquivo malicioso)
  const salt = Buffer.from(f.kdf.salt, 'base64'), iv = Buffer.from(f.cipher.iv, 'base64');
  const ad = Buffer.from(JSON.stringify([f.format, f.appId, f.owner, f.createdAt, f.kdf.name, f.kdf.hash, f.kdf.iterations, f.kdf.salt, f.cipher.name, f.cipher.iv, f.cipher.tagLength, f.compression]));
  const k = crypto.pbkdf2Sync(Buffer.from(senha), salt, f.kdf.iterations, 32, 'sha256'), e = crypto.createCipheriv('aes-256-gcm', k, iv); e.setAAD(ad);
  const c = Buffer.concat([e.update(conteudo), e.final(), e.getAuthTag()]); return {...f, ciphertext: c.toString('base64')};
}

async function roteiro(browser, html, anterior) {
  const erros = [], dialogo = {vistos: [], aceitar: true}, ctx = await contexto(browser, html);
  await comAppFechado(ctx, semear, {DB_KEY, AVAL, PIX, AGENDA, AVALIACOES, COMPROVANTE});
  let page = await abrirApp(ctx, erros, dialogo);
  const original = await page.evaluate(foto, {DB_KEY, PIX});
  // Senha curta, senhas diferentes e cancelar: nenhum arquivo.
  await page.locator('#apFullBackup [data-export]').click();
  await digitar(page, 'curta', 'curta');
  conferir('senha com menos de 8 caracteres é recusada', /pelo menos 8/.test(await page.locator('#apBackupSenha [data-erro]').innerText()));
  await page.locator('#apBackupSenha [data-senha]').fill(SENHA); await page.locator('#apBackupSenha [data-confirma]').fill(SENHA + 'x'); await page.locator('#apBackupSenha [data-ok]').click();
  conferir('as duas senhas precisam ser iguais', /não são iguais/.test(await page.locator('#apBackupSenha [data-erro]').innerText()));
  await page.locator('#apBackupSenha [data-cancelar]').click();
  await page.waitForFunction(() => /cancelado/.test(document.querySelector('#apFullBackup [data-status]').textContent), null, {timeout: 30000});
  conferir('cancelar a senha não salva arquivo', /Nenhum arquivo foi salvo/.test(await status(page)));
  // Backup protegido.
  const t0 = Date.now(), bruto = await criar(page), ms = Date.now() - t0;
  const texto = bruto ? bruto.toString('utf8') : '', f = (() => { try { return JSON.parse(texto); } catch (_) { return null; } })();
  conferir('o arquivo salvo é o formato protegido (format 2, AES-GCM, PBKDF2 600.000)', f?.format === 2 && f.cipher?.name === 'AES-GCM' && f.kdf?.name === 'PBKDF2' && f.kdf.iterations === 600000, texto.slice(0, 200));
  const legivel = [NOME, FONE, '000.000.001-00', 'f-bia', 'comprovante-pix', Buffer.from(NOME).toString('base64').slice(0, 16), Buffer.from(COMPROVANTE).toString('base64').slice(0, 16)].filter(x => texto.includes(x));
  conferir('nada dos dados fica legível no arquivo (nome, telefone, CPF, ids, comprovante)', bruto && legivel.length === 0, legivel.join(' | '));
  info('criar o backup protegido (PBKDF2 600.000 + AES-GCM, Chromium deste computador): ' + ms + ' ms; arquivo ' + (bruto?.length || 0) + ' bytes');
  let interno = null;
  try { interno = abrirForaDoApp(f, SENHA); } catch (e) { interno = null; }
  const sha = interno && crypto.createHash('sha256').update(JSON.stringify({format: interno.format, appId: interno.appId, owner: interno.owner, createdAt: interno.createdAt, payload: interno.payload})).digest('hex');
  conferir('fora do app (node:crypto), a senha abre o arquivo e dentro está o backup de sempre, com o SHA-256 certo', !!interno && interno.format === 1 && interno.owner === T && sha === interno.sha256 && interno.createdAt === f.createdAt);
  let errou = false; try { abrirForaDoApp(f, 'outra-senha-123'); } catch (_) { errou = true; }
  conferir('fora do app, senha errada não abre (tag GCM)', errou);
  // Mexe nos dados e restaura com o app: senha errada primeiro, depois a certa.
  await page.close();
  await comAppFechado(ctx, ({DB_KEY}) => { const a = JSON.parse(localStorage.getItem(DB_KEY)); a.students[0].name = 'Nome mudado'; localStorage.setItem(DB_KEY, JSON.stringify(a)); }, {DB_KEY});
  page = await abrirApp(ctx, erros, dialogo);
  await escolher(page, bruto);
  await digitar(page, 'senha-errada-1');
  await page.waitForFunction(() => /Senha incorreta/.test(document.querySelector('#apBackupSenha [data-erro]')?.textContent || ''), null, {timeout: 60000});
  conferir('senha errada: aviso na própria janela e nada é aberto', !/Criado em/.test(await page.locator('#apFullBackup [data-preview]').innerText()));
  await page.locator('#apBackupSenha [data-senha]').fill(SENHA); await page.locator('#apBackupSenha [data-ok]').click();
  conferir('senha certa: a prévia do backup aparece', await previa(page) === 'ok');
  const recarregou = page.waitForEvent('framenavigated', {predicate: x => x === page.mainFrame(), timeout: 120000});
  await page.locator('#apFullBackup [data-restore]').click(); await recarregou;
  await page.waitForFunction(() => typeof APFullBackupCore === 'object', null, {timeout: 60000});
  const depois = await page.evaluate(foto, {DB_KEY, PIX});
  conferir('restaurado igual ao original (agenda e comprovante Pix)', JSON.parse(depois.agenda).students[0].name === NOME && depois.pix === COMPROVANTE, JSON.stringify({n: JSON.parse(depois.agenda).students[0].name, pix: depois.pix?.length}));
  await page.close();
  // Arquivos alterados ou maliciosos: nada é aberto.
  page = await abrirApp(ctx, erros, dialogo);
  const tentar = async (rotulo, arquivo, esperado, senha = SENHA) => {
    await page.locator('#apFullBackup [data-preview]').evaluate(e => { e.textContent = ''; });
    await escolher(page, Buffer.from(JSON.stringify(arquivo)));
    const r = await Promise.race([previa(page), senhaAberta(page).then(() => 'senha')]);
    let fim = r;
    if (r === 'senha') {
      await digitar(page, senha);
      fim = await Promise.race([previa(page), page.waitForFunction(() => /Senha incorreta/.test(document.querySelector('#apBackupSenha [data-erro]')?.textContent || ''), null, {timeout: 60000}).then(() => 'senha-incorreta')]);
      if (fim === 'senha-incorreta') await page.locator('#apBackupSenha [data-cancelar]').click();
    }
    conferir(rotulo, esperado.test(String(fim)), String(fim));
  };
  if (f?.format === 2) {
    const c = Buffer.from(f.ciphertext, 'base64'); c[Math.floor(c.length / 2)] ^= 1;
    await tentar('um byte do conteúdo cifrado alterado: recusado mesmo com a senha certa', {...f, ciphertext: c.toString('base64')}, /senha-incorreta/);
    await tentar('data do cabeçalho alterada (dado autenticado): recusado', {...f, createdAt: '2020-01-01T00:00:00.000Z'}, /senha-incorreta/);
    await tentar('iterações reduzidas para 50: recusado antes de pedir a senha', {...f, kdf: {...f.kdf, iterations: 50}}, /erro:.*inválido/);
    await tentar('backup de outra conta: recusado antes de pedir a senha', {...f, owner: 'outra-conta-ficticia'}, /erro:.*outra conta/);
    await tentar('campo a mais no arquivo: recusado', {...f, extra: 1}, /erro:.*inválido/);
    // Arquivo que "explode" ao descomprimir (cifrado com a senha certa): para em 50 MB.
    const bomba = fechar({...f, kdf: {...f.kdf, iterations: 100000}}, SENHA, zlib.gzipSync(Buffer.alloc(60 * 1024 * 1024, 32)));
    await tentar('conteúdo que passa de 50 MB ao descomprimir: recusado sem abrir', bomba, /erro:.*50 MB/);
    // Cifrado certo, mas o backup de dentro não é o que o cabeçalho descreve.
    const trocado = fechar({...f, kdf: {...f.kdf, iterations: 100000}}, SENHA, zlib.gzipSync(Buffer.from(JSON.stringify({...interno, createdAt: '2021-01-01T00:00:00.000Z'}))));
    await tentar('backup de dentro diferente do cabeçalho: recusado', trocado, /erro:.*inválido/);
  }
  await page.close();
  // Compatibilidade: backup antigo (sem senha), criado pela página do 1.12.382.
  const ctxAnt = await contexto(browser, anterior), errosAnt = [], dAnt = {vistos: [], aceitar: true};
  await comAppFechado(ctxAnt, semear, {DB_KEY, AVAL, PIX, AGENDA, AVALIACOES, COMPROVANTE});
  const pAnt = await abrirApp(ctxAnt, errosAnt, dAnt);
  const dl = pAnt.waitForEvent('download', {timeout: 60000}); await pAnt.locator('#apFullBackup [data-export]').click();
  const antigo = fs.readFileSync(await (await dl).path()); await ctxAnt.close();
  conferir('controle do formato antigo: o arquivo do 1.12.382 tem os dados legíveis', antigo.toString().includes(NOME));
  page = await abrirApp(ctx, erros, dialogo);
  dialogo.aceitar = false; dialogo.vistos.length = 0;
  await escolher(page, antigo);
  conferir('backup antigo: pede confirmação e, sem ela, não abre', await previa(page) !== 'ok' && dialogo.vistos.some(m => /formato antigo/.test(m)), JSON.stringify(dialogo.vistos));
  dialogo.aceitar = true;
  await escolher(page, antigo);
  conferir('backup antigo: com a confirmação, abre como antes (compatível)', await previa(page) === 'ok');
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

if (require.main === module) (async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-features=NetworkPrediction', '--dns-prefetch-disable']});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await roteiro(browser, pacote.files['professor.html'], anterior.files['professor.html']).catch(e => conferir('roteiro completo', false, e.message.split('\n')[0]));
    if (!process.argv.includes('--sem-controle')) {
      const reais = falhas; mudo = true; falhas = 0;
      await roteiro(browser, anterior.files['professor.html'], anterior.files['professor.html']).catch(() => { falhas++; });
      const ctl = falhas; mudo = false; falhas = reais;
      console.log('Controle: página do professor do ' + anterior.version);
      conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
    }
  } finally { await browser.close(); }
  console.log('Pedidos fora do app recusados: ' + externos + '; nenhum saiu do Chromium.');
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
