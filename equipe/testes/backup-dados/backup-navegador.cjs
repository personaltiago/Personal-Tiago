'use strict';
// Teste integral do backup completo do professor (APFullBackupCore) no Chromium, com dados FICTÍCIOS, em ambiente
// isolado: as páginas são servidas por https://t.local (Playwright) e qualquer outro endereço é bloqueado e reprova.
// O código testado é o do pacote de referência (equipe/canonico/manifesto.json → referencia), sem alteração.
// Não acessa Firebase, alunos reais nem o aparelho. Nada é gravado fora da pasta temporária do navegador.
//
// Uso (da raiz):  node equipe/testes/backup-dados/backup-navegador.cjs [--relatorio saida.json] [--pacote arquivo.agenda.json]
//
// Resultado: "falhou" = comportamento diferente do esperado (código 1). "achado" = comportamento atual registrado como risco
// ou limitação conhecida; não reprova, mas fica no relatório e no ESTADO.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {chromium} = require('playwright');
const {gerar} = require('./massa-ficticia.cjs');

const RAIZ = path.resolve(__dirname, '../../..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };

// A referência pode ser um complemento (correção por área): monta o pacote como o CI (verificar-regressao.yml), partindo do
// último pacote completo da cadeia e aplicando os complementos até a referência.
function pacoteDeReferencia() {
  const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
  const M = L.lerJson(path.join(RAIZ, 'equipe/canonico/manifesto.json'));
  const fim = M.pacotes.findIndex(x => x.arquivo === M.referencia.arquivo); let ini = fim;
  while (M.pacotes[ini].tipo !== 'pacote-completo') ini--;
  let p = null; for (const x of M.pacotes.slice(ini, fim + 1)) p = x.tipo === 'complemento' ? L.aplicarCorrecao(p, L.lerJson(path.join(RAIZ, x.arquivo))) : L.lerJson(path.join(RAIZ, x.arquivo));
  return {nome: M.referencia.arquivo, pacote: p};
}
function scriptsDo(arquivo) {
  const pacote = typeof arquivo === 'string' ? JSON.parse(fs.readFileSync(arquivo, 'utf8')) : arquivo.pacote;
  if (typeof arquivo !== 'string') arquivo = arquivo.nome;
  const html = pacote.files['professor.html'];
  const todos = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const core = todos.find(s => s.includes('global.APFullBackupCore='));
  const nativo = (() => { const a = html.indexOf('<script id="ap-native-store">'), b = html.indexOf('</script>', a); return a > 0 ? html.slice(a + '<script id="ap-native-store">'.length, b) : null; })();
  const espelho = todos.find(s => s.includes('window.APNativeMirror='));
  const painel = todos.find(s => s.includes('window.APFullBackup='));
  const exclusao = todos.find(s => s.includes('root.APStudentDeletion=api'));
  assert.ok(core && nativo && espelho && painel, 'scripts do backup ausentes em ' + path.basename(arquivo));
  return {versao: pacote.version, core, nativo, espelho, exclusao, painel: html};
}

// Ponte Android simulada (modo telefone), no mesmo formato de app-fonte/.../tests/verify_native_store.cjs.
const PONTE = `(function(){const mem=JSON.parse(sessionStorage.getItem('fakeNative')||'{"on":false,"v":null,"writes":0}');
 const save=()=>{try{sessionStorage.setItem('fakeNative',JSON.stringify(mem))}catch(_){}};window.__mem=mem;
 window.Android={getMirrorVersion:()=>2,nsActive:()=>mem.on,nsRead:()=>mem.v||'',
  nsWrite:v=>{if(typeof v!=='string'||v[0]!=='{')return false;mem.v=v;mem.writes++;save();return true},
  nsActivate:v=>{mem.v=v;mem.on=true;save();return JSON.stringify({ok:true,length:v.length,hash:window.APNativeStore.hash(v)})},
  nsDeactivate:()=>{mem.on=false;save();return true},nsInfo:()=>JSON.stringify({active:mem.on,exists:!!mem.v,reserve:true,source:'main',length:(mem.v||'').length,savedAt:1}),
  mirrorInfo:()=>JSON.stringify(window.__espelho?{available:true,exists:true,length:window.__espelho.length,hash:window.APNativeMirror.hash(window.__espelho)}:{available:true,exists:false}),
  mirrorSave:(k,v)=>{window.__espelho=v;return true},mirrorSaveForce:(k,v)=>{window.__espelho=v;return true}};})();`;

// Utilitários dentro da página: semear, fotografar o estado (com SHA-256 de cada anexo), apagar tudo.
const UTIL = `window.__u=(()=>{
 const AG='agendaPersonalTL_v1',OPEN=indexedDB.open.bind(indexedDB);
 const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const hex=async buf=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('');
 function abrir(name,store,keyPath){return new Promise((res,rej)=>{const q=OPEN(name);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(store))q.result.createObjectStore(store,keyPath?{keyPath}:undefined)};q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
 async function semear(m,opc={}){
  for(const [k,v] of Object.entries(m.local))if(!(opc.semAgenda&&k===AG))localStorage.setItem(k,v);
  for(const [k,v] of Object.entries(m.foraDoBackup||{}))localStorage.setItem(k,v);
  for(const b of [...m.bancos,...(opc.comSons?m.bancosDeSom:[])]){const db=await abrir(b.name,b.store,b.keyPath);
   await new Promise((res,rej)=>{const tx=db.transaction(b.store,'readwrite'),s=tx.objectStore(b.store);
    for(const r of b.rows){const v=structuredClone(r.value);for(const [campo,a] of r.blobs)v[campo]=new Blob([b64(a.b64)],{type:a.mime});b.keyPath?s.put(v):s.put(v,r.key)}
    tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error)});db.close()}
 }
 async function ser(v){
  if(v instanceof Blob){const buf=await v.arrayBuffer();return {blob:v.type,size:buf.byteLength,sha256:await hex(buf)}}
  if(Array.isArray(v))return Promise.all(v.map(ser));
  if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort())o[k]=await ser(v[k]);return o}
  return v}
 async function ler(name){const lista=await indexedDB.databases();if(!lista.some(d=>d.name===name))return null;
  const db=await new Promise((res,rej)=>{const q=OPEN(name);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
  const out={};for(const st of db.objectStoreNames){out[st]=await new Promise((res,rej)=>{const tx=db.transaction(st),s=tx.objectStore(st),k=s.getAllKeys(),v=s.getAll();tx.oncomplete=()=>res(k.result.map((key,i)=>[key,v.result[i]]));tx.onerror=()=>rej(tx.error)});
   out[st]=await Promise.all(out[st].map(async([k,v])=>[k,await ser(v)]))}
  db.close();return out}
 async function foto(nomes){
  const local={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);local[k]=localStorage.getItem(k)}
  const nat=window.__mem&&window.__mem.on?window.__mem.v:null;
  const bancos={};for(const n of nomes)bancos[n]=await ler(n);
  const secoes={local:JSON.stringify(Object.keys(local).sort().map(k=>[k,local[k]])),agenda:localStorage.getItem(AG)||'',nativo:nat||''};
  for(const n of nomes)secoes['db:'+n]=JSON.stringify(bancos[n]);
  const hashes={};for(const [k,v] of Object.entries(secoes))hashes[k]=await hex(new TextEncoder().encode(v));
  return {hashes,chaves:Object.keys(local).sort()}}
 async function apagarTudo(){localStorage.clear();for(const d of await indexedDB.databases())await new Promise(r=>{const q=indexedDB.deleteDatabase(d.name);q.onsuccess=q.onerror=q.onblocked=()=>r()})}
 return {semear,foto,apagarTudo}})();`;

const NOMES_BANCOS = ['tiago-lima-avaliacoes-v1', 'agendaPersonalWorkoutDocs_v1', 'agendaPersonalPixReceipts_v1', 'agenda_personal_relatorios_pdf_v1'];
const NOMES_SONS = ['agenda_workout_audio_v1', 'agenda_sons_biblioteca_v1', 'agenda_cardio_sound_v1'];

async function main() {
  const arquivoRef = arg('--pacote') || pacoteDeReferencia();
  const ref = scriptsDo(arquivoRef);
  const antigo = (() => { const a = path.join(RAIZ, 'AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json'); try { return fs.existsSync(a) ? scriptsDo(a) : null; } catch (_) { return null; } })();
  const pagina = (s, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><script>${PONTE}</script><script>${s.nativo}</script><script>${s.core}</script><script>${s.espelho}</script>${s.exclusao ? '<script>' + s.exclusao + '</script>' : ''}<script>${UTIL}</script>${extra}</head><body></body></html>`;
  const br = await chromium.launch();
  const externos = [];
  const resultados = [];
  const achados = [];
  const novoContexto = async (s = ref, extra = '') => {
    const ctx = await br.newContext();
    await ctx.route('**/*', r => {
      const u = r.request().url();
      if (u.startsWith('https://t.local/')) return r.fulfill({contentType: 'text/html; charset=utf-8', body: pagina(s, extra)});
      externos.push(u); return r.abort();
    });
    const page = await ctx.newPage();
    const erros = []; page.on('pageerror', e => erros.push(String(e)));
    await page.goto('https://t.local/p.html');
    await page.waitForFunction(() => !!window.APFullBackupCore && !!window.__u);
    return {ctx, page, erros};
  };
  const caso = async (id, titulo, fn) => {
    const t0 = Date.now();
    try { const obs = await fn(); resultados.push({id, titulo, resultado: 'passou', ms: Date.now() - t0, ...(obs ? {obs} : {})}); console.log('ok    ' + id + ' ' + titulo); }
    catch (e) { resultados.push({id, titulo, resultado: 'falhou', erro: String(e && e.message || e).slice(0, 400)}); console.log('FALHOU ' + id + ' ' + titulo + ': ' + (e && e.message)); }
  };
  const achado = (id, gravidade, texto) => { achados.push({id, gravidade, texto}); console.log('achado ' + id + ' [' + gravidade + '] ' + texto); };

  const M = gerar({alunos: 5, semente: 1});
  const OWNER = M.owner;
  const criar = (page, owner = OWNER) => page.evaluate(async o => JSON.stringify(await APFullBackupCore.create(o)), owner);
  const restaurar = (page, texto, owner = OWNER) => page.evaluate(async ([t, o]) => { const p = await APFullBackupCore.prepare(t, o); await APFullBackupCore.restore(p, o); return p.summary; }, [texto, owner]);
  const recusa = (page, texto, owner = OWNER) => page.evaluate(async ([t, o]) => { try { const p = await APFullBackupCore.prepare(t, o); await APFullBackupCore.restore(p, o); return null; } catch (e) { return String(e.message); } }, [texto, owner]);
  const foto = (page, nomes = NOMES_BANCOS) => page.evaluate(n => __u.foto(n), nomes);
  const semAgendaNativa = h => { const c = {...h}; delete c.nativo; return c; };
  const iguaisNoBackup = (a, b) => { // compara só o que o backup cobre: chaves permitidas e os 4 bancos
    for (const k of ['agenda', ...NOMES_BANCOS.map(n => 'db:' + n)]) assert.equal(a.hashes[k], b.hashes[k], 'parte diferente: ' + k);
  };

  // ---------------------------------------------------------------------------------------------- 1 a 3
  let arquivo, antes;
  await caso('01', 'ida e volta no mesmo aparelho: criar, apagar tudo, restaurar; tudo igual (agenda, avaliações, documentos, Pix, PDFs)', async () => {
    const {ctx, page, erros} = await novoContexto();
    await page.evaluate(m => __u.semear(m), M);
    antes = await foto(page);
    arquivo = await criar(page);
    await page.evaluate(() => __u.apagarTudo());
    const vazio = await foto(page); assert.notEqual(vazio.hashes.agenda, antes.hashes.agenda);
    const resumo = await restaurar(page, arquivo);
    iguaisNoBackup(await foto(page), antes);
    assert.equal(erros.length, 0, erros.join(' | '));
    await ctx.close();
    return {alunos: resumo.students, bytes: arquivo.length};
  });
  await caso('02', 'restaurar num perfil limpo (outro aparelho): tudo igual', async () => {
    const {ctx, page} = await novoContexto();
    await restaurar(page, arquivo);
    iguaisNoBackup(await foto(page), antes);
    await ctx.close();
  });
  await caso('03', 'modo telefone: a agenda é gravada pela ponte do Android e confere com o backup', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(() => sessionStorage.setItem('fakeNative', JSON.stringify({on: true, v: '{"students":[],"workoutPlans":[]}', writes: 0})));
    await page.reload(); await page.waitForFunction(() => !!window.APFullBackupCore);
    assert.equal(await page.evaluate(() => APNativeStore.status().active), true, 'modo telefone não ativou');
    await restaurar(page, arquivo);
    await page.evaluate(() => APNativeStore.flush());
    const nat = await page.evaluate(() => window.__mem.v);
    assert.equal(crypto.createHash('sha256').update(nat).digest('hex'), crypto.createHash('sha256').update(M.local.agendaPersonalTL_v1).digest('hex'), 'agenda gravada no telefone difere do backup');
    // e o backup criado no modo telefone sai com a mesma agenda
    const de = JSON.parse(await criar(page));
    const outro = await novoContexto(); await restaurar(outro.page, JSON.stringify(de));
    iguaisNoBackup(await foto(outro.page), antes);
    await outro.ctx.close(); await ctx.close();
  });

  // ---------------------------------------------------------------------------------------------- 4 e 5
  await caso('04', 'arquivo adulterado, truncado, de outro professor, com chave não permitida ou acima de 50 MB: recusado sem mexer em nada', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m), M);
    const base = await foto(page);
    const f = JSON.parse(arquivo);
    const adulterado = JSON.stringify({...f, createdAt: f.createdAt.replace(/.$/, '9')});
    const umByte = arquivo.replace('Treino A', 'Treino B');
    const truncado = arquivo.slice(0, Math.floor(arquivo.length / 2));
    const motivos = {};
    motivos.adulterado = await recusa(page, adulterado);
    motivos.umByte = await recusa(page, umByte);
    motivos.truncado = await recusa(page, truncado);
    motivos.outroProfessor = await recusa(page, arquivo, 'outro-professor-ficticio');
    motivos.acima50MB = await page.evaluate(async o => { try { await APFullBackupCore.prepare(' '.repeat(50 * 1024 * 1024 + 20000), o); return null; } catch (e) { return e.message; } }, OWNER);
    // chave fora da lista, com o SHA-256 recalculado (passa na conferência de integridade, tem de cair na validação)
    motivos.chaveNaoPermitida = await page.evaluate(async ([t, o]) => {
      const f = JSON.parse(t); const d = APFullBackupCore.unpack(f.payload); d.local['chave_estranha'] = 'x';
      const payload = await APFullBackupCore.pack(d); const file = {format: 1, appId: f.appId, owner: o, createdAt: f.createdAt, payload};
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(file))))].map(b => b.toString(16).padStart(2, '0')).join('');
      try { await APFullBackupCore.prepare(JSON.stringify({...file, sha256: h}), o); return null; } catch (e) { return e.message; }
    }, [arquivo, OWNER]);
    for (const [k, v] of Object.entries(motivos)) assert.ok(v, 'não recusou: ' + k);
    iguaisNoBackup(await foto(page), base);
    await ctx.close();
    return motivos;
  });
  await caso('05', 'treino ou descanso ativo: criar e restaurar recusados', async () => {
    const {ctx, page} = await novoContexto();
    const ag = JSON.parse(M.local.agendaPersonalTL_v1);
    const ativo = {...M, local: {...M.local, agendaPersonalTL_v1: JSON.stringify({...ag, workoutDrafts: {x: {active: true}}})}};
    await page.evaluate(m => __u.semear(m), ativo);
    const r1 = await page.evaluate(async o => { try { await APFullBackupCore.create(o); return null; } catch (e) { return e.message; } }, OWNER);
    assert.match(String(r1), /treino ativo/);
    const descanso = {...M, local: {...M.local, agendaPersonalTL_v1: JSON.stringify({...ag, workoutRest: {endAt: Date.now() + 600000}})}};
    await page.evaluate(() => __u.apagarTudo()); await page.evaluate(m => __u.semear(m), descanso);
    const r2 = await page.evaluate(async o => { try { await APFullBackupCore.create(o); return null; } catch (e) { return e.message; } }, OWNER);
    assert.match(String(r2), /treino ativo/);
    await ctx.close();
  });

  // ---------------------------------------------------------------------------------------------- pedidos do Tiago
  await caso('E1', 'dados mais novos que o backup (pagamento, avaliação, treino) neste aparelho: a restauração os substitui, e a tela avisa', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m), M);
    const velho = await criar(page);
    await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('agendaPersonalTL_v1'));
      a.payments.push({id: 'pg-novo', studentId: a.students[0].id, amount: 999, paidAt: '2026-12-16'});
      a.workoutExecutions.push({id: 'exec-novo', studentId: a.students[0].id});
      localStorage.setItem('agendaPersonalTL_v1', JSON.stringify(a)); });
    await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('tiago-lima-avaliacoes-v1'); q.onsuccess = () => r(q.result); });
      await new Promise(r => { const tx = db.transaction('records', 'readwrite'), s = tx.objectStore('records'), g = s.get('workspace');
        g.onsuccess = () => { const v = g.result; v.clients[0].evaluations.push({date: '2026-12-16', weight: 1}); s.put(v, 'workspace'); }; tx.oncomplete = r; }); db.close(); });
    await restaurar(page, velho);
    const depois = await page.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')));
    const perdeuPagamento = !depois.payments.some(p => p.id === 'pg-novo'), perdeuTreino = !depois.workoutExecutions.some(w => w.id === 'exec-novo');
    assert.ok(perdeuPagamento && perdeuTreino, 'esperado: a restauração substitui (comportamento documentado)');
    assert.ok(ref.painel.includes('estes dados substituirão os atuais'), 'o aviso de substituição sumiu da tela');
    achado('E1', 'risco', 'Restaurar substitui tudo o que existe no aparelho: pagamento, avaliação e treino feitos depois do backup somem deste aparelho. A tela avisa ("estes dados substituirão os atuais"), marca a restauração como pendente e pausa a sincronização automática até o professor tocar em Sincronizar. Em aparelho NOVO a reunião com a conta traz esses dados de volta; no MESMO aparelho a reunião os apaga também da conta (DEFEITO, teste do emulador firebase/security/test/backup-restauracao.test.cjs, correção em PR separado). Não há cópia automática do estado atual antes de restaurar.');
    await ctx.close();
    return {perdeuPagamento, perdeuTreino};
  });
  await caso('E2', 'anexos: fotos, documentos, comprovantes e PDFs voltam byte a byte; sons ficam fora do arquivo (aviso na tela)', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m, {comSons: true}), M);
    const comSons = await foto(page, [...NOMES_BANCOS, ...NOMES_SONS]);
    const f = await criar(page);
    const outro = await novoContexto(); await restaurar(outro.page, f);
    const depois = await foto(outro.page, [...NOMES_BANCOS, ...NOMES_SONS]);
    iguaisNoBackup(depois, comSons);
    const sonsAusentes = NOMES_SONS.filter(n => depois.hashes['db:' + n] === crypto.createHash('sha256').update('null').digest('hex'));
    assert.equal(sonsAusentes.length, 3, 'esperado: os 3 bancos de som fora do backup');
    assert.ok(ref.painel.includes('sons personalizados do Android ficam fora do arquivo'), 'o aviso dos sons sumiu da tela');
    achado('E2', 'limitação', 'Os sons guardados no aparelho (agenda_workout_audio_v1, agenda_sons_biblioteca_v1, agenda_cardio_sound_v1) não entram no backup; a tela avisa. Os sons enviados ao Firestore (professor/{uid}/audios) ficam na conta. Vídeos são links e voltam com a ficha.');
    await outro.ctx.close(); await ctx.close();
    return {sonsAusentes};
  });
  await caso('E3', 'segurança do arquivo: confere integridade, mas não é criptografado nem autenticado', async () => {
    const {ctx, page} = await novoContexto();
    const textoClaro = ['Ana Fictícia', '000.000.100-00', '(69) 9'].filter(s => arquivo.includes(s) || arquivo.includes(JSON.stringify(s).slice(1, -1)));
    // forja: alterar o conteúdo e recalcular o SHA-256 com o próprio algoritmo do app
    const aceitouForjado = await page.evaluate(async ([t, o]) => {
      const f = JSON.parse(t); const d = APFullBackupCore.unpack(f.payload); const a = JSON.parse(d.local.agendaPersonalTL_v1);
      a.payments[0].amount = 1; d.local.agendaPersonalTL_v1 = JSON.stringify(a);
      const file = {format: 1, appId: f.appId, owner: o, createdAt: f.createdAt, payload: await APFullBackupCore.pack(d)};
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(file))))].map(b => b.toString(16).padStart(2, '0')).join('');
      try { await APFullBackupCore.prepare(JSON.stringify({...file, sha256: h}), o); return true; } catch (_) { return false; }
    }, [arquivo, OWNER]);
    assert.ok(textoClaro.length >= 2, 'esperado: dados legíveis no arquivo (sem criptografia)');
    assert.equal(aceitouForjado, true, 'esperado: o SHA-256 não autentica (o comportamento mudou: rever o achado)');
    achado('E3', 'risco', 'O arquivo de backup é JSON em texto claro (nomes, telefones, CPF, fotos, financeiro e avaliações legíveis por quem tiver o arquivo) e não tem senha. O SHA-256 detecta corrupção, mas não impede adulteração: quem altera o conteúdo recalcula o hash e o app aceita. Mitiga: só restaura na mesma conta do professor e o arquivo fica no aparelho/Downloads. Correção proposta (PR separado, exige autorização por mudar o app): criptografia com senha escolhida pelo professor (AES-GCM com chave derivada por PBKDF2/Argon2), mantendo a leitura dos backups antigos.');
    await ctx.close();
    return {legiveis: textoClaro.length, aceitouForjado};
  });
  await caso('E4', 'armazenamento cheio durante a restauração (agenda, anexos, registro de recuperação): recusa e volta ao estado anterior', async () => {
    const out = {};
    for (const onde of ['localStorage', 'indexeddb', 'registro']) {
      const {ctx, page} = await novoContexto();
      await page.evaluate(m => __u.semear(m), gerar({alunos: 2, semente: 7}));
      const base = await foto(page);
      out[onde] = await page.evaluate(async ([t, o, onde]) => {
        const p = await APFullBackupCore.prepare(t, o);
        const cheio = () => { try { return new DOMException('cheio (simulado)', 'QuotaExceededError'); } catch (_) { return Error('QuotaExceededError'); } };
        // só a gravação dos dados do backup (ids st-1-*) falha; a volta ao estado anterior (st-7-*) grava normalmente
        if (onde === 'localStorage') { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'agendaPersonalTL_v1' && String(v).includes('st-1-')) throw cheio(); return orig.apply(this, arguments); }; }
        // IndexedDB cheio: o navegador aborta a transação inteira (QuotaExceededError no onabort)
        if (onde === 'indexeddb') { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v) { const r = orig.apply(this, arguments), tx = this.transaction; if (this.name === 'pdfs' && v && /st-1-/.test(String(v.id))) queueMicrotask(() => { try { tx.abort(); } catch (_) {} }); return r; }; }
        if (onde === 'registro') { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { const r = orig.apply(this, arguments); if (this.name === 'restore' && arguments[0] && arguments[0].before) this.transaction.abort(); return r; }; }
        try { await APFullBackupCore.restore(p, o); return 'aceitou'; } catch (e) { return e.message; }
      }, [arquivo, OWNER, onde]);
      assert.notEqual(out[onde], 'aceitou', 'restauração com armazenamento cheio foi aceita: ' + onde);
      iguaisNoBackup(await foto(page), base);
      await ctx.close();
    }
    return out;
  });
  await caso('E4b', 'armazenamento cheio ao criar: criar só lê, não grava nada; nada muda', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m), M);
    const base = await foto(page);
    await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('cheio', 'QuotaExceededError'); }; IDBObjectStore.prototype.put = function () { throw new DOMException('cheio', 'QuotaExceededError'); }; });
    const f = await criar(page); assert.ok(JSON.parse(f).sha256);
    iguaisNoBackup(await foto(page), base);
    await ctx.close();
  });
  await caso('E5', 'interrupção durante a criação: fechar a tela no meio não altera nada e não deixa recuperação pendente', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m), gerar({alunos: 40, semente: 3, fotoBytes: 20000}));
    const base = await foto(page);
    page.evaluate(o => APFullBackupCore.create(o), OWNER).catch(() => {});
    await page.waitForTimeout(30);
    const p2 = await ctx.newPage(); await page.close(); await p2.waitForTimeout(500);
    await p2.goto('https://t.local/p.html'); await p2.waitForFunction(() => !!window.APFullBackupCore);
    assert.equal(await p2.evaluate(() => APFullBackupCore.recover()), false, 'ficou recuperação pendente depois de só criar');
    iguaisNoBackup(await foto(p2), base);
    await ctx.close();
  });
  await caso('E5b', 'interrupção durante a restauração (tela fechada no meio da gravação): ao reabrir, volta exatamente ao estado anterior', async () => {
    // Depois que o registro de recuperação é gravado, a abertura do banco de comprovantes Pix nunca responde (aparelho travado);
    // a página é fechada nesse ponto, com parte dos anexos já substituída.
    const extra = `<script>const o=indexedDB.open.bind(indexedDB);let registro=false;if(sessionStorage.getItem('travar')==='1')indexedDB.open=function(n,...a){if(n==='agenda-full-backup-control-v1')registro=true;if(registro&&n==='agendaPersonalPixReceipts_v1'){sessionStorage.setItem('travou','1');return {}}return o(n,...a)};</script>`;
    const {ctx, page} = await novoContexto(ref, extra);
    const outra = gerar({alunos: 3, semente: 9});
    await page.evaluate(m => __u.semear(m), outra);
    const base = await foto(page);
    await page.evaluate(() => sessionStorage.setItem('travar', '1')); await page.reload(); await page.waitForFunction(() => !!window.APFullBackupCore);
    page.evaluate(async ([t, o]) => { const p = await APFullBackupCore.prepare(t, o); await APFullBackupCore.restore(p, o); }, [arquivo, OWNER]).catch(() => {});
    await page.waitForFunction(() => sessionStorage.getItem('travou') === '1', null, {timeout: 20000});
    const meio = await foto(page);
    const mexeu = meio.hashes['db:tiago-lima-avaliacoes-v1'] !== base.hashes['db:tiago-lima-avaliacoes-v1'] || meio.hashes['db:agendaPersonalWorkoutDocs_v1'] !== base.hashes['db:agendaPersonalWorkoutDocs_v1'];
    assert.ok(mexeu, 'a interrupção deveria acontecer depois de gravar parte dos anexos');
    const p2 = await ctx.newPage(); await page.close(); await p2.waitForTimeout(500);
    await p2.goto('https://t.local/p.html'); await p2.waitForFunction(() => !!window.APFullBackupCore);
    assert.equal(await p2.evaluate(() => APFullBackupCore.recover()), true, 'a recuperação pendente não foi encontrada');
    iguaisNoBackup(await foto(p2), base);
    assert.equal(await p2.evaluate(() => APFullBackupCore.recover()), false, 'recuperação ficou pendente depois de concluída');
    await ctx.close();
    return {meioAlterado: mexeu};
  });
  await caso('E6', 'aluno excluído: a marca local sobrevive à restauração e o motor de exclusão do app o remove; sem marca (aparelho novo sem internet) ele fica', async () => {
    const {ctx, page} = await novoContexto();
    await page.evaluate(m => __u.semear(m), M);
    const marca = JSON.stringify({tombstones: [{studentId: 'st-1-0', at: 1}]});
    await page.evaluate(v => localStorage.setItem('agendaPersonalExclusoes_v1', v), marca);
    await restaurar(page, arquivo);
    assert.equal(await page.evaluate(() => localStorage.getItem('agendaPersonalExclusoes_v1')), marca, 'a restauração apagou a marca local de exclusão');
    const voltou = await page.evaluate(() => JSON.parse(localStorage.getItem('agendaPersonalTL_v1')).students.some(s => s.id === 'st-1-0'));
    // O motor real de exclusão (APStudentDeletion do pacote) aplicado ao que a restauração gravou, como faz a varredura do app.
    const motor = await page.evaluate(async () => {
      const D = window.APStudentDeletion, st = JSON.parse(localStorage.getItem('agendaPersonalTL_v1'));
      const db = await new Promise(r => { const q = indexedDB.open('tiago-lima-avaliacoes-v1'); q.onsuccess = () => r(q.result); });
      const av = await new Promise(r => { const g = db.transaction('records').objectStore('records').get('workspace'); g.onsuccess = () => r(g.result); }); db.close();
      const sobra = (r, id) => { const t = JSON.stringify(r.state); return {aluno: r.state.students.some(s => s.id === id), fichas: r.state.workoutPlans.filter(w => w.studentId === id).length,
        aulas: (r.state.lessons || []).filter(l => l.studentId === id).length, avaliacoes: r.assessments.clients.filter(c => c.agendaStudentId === id).length, citacoes: t.split(id + '"').length - 1}; };
      const marcas = JSON.parse(localStorage.getItem('agendaPersonalExclusoes_v1')).tombstones;
      const mesmo = D.filterIncoming({state: st, assessments: av, tombstones: marcas});
      const novoOffline = D.filterIncoming({state: st, assessments: av, tombstones: []});
      const novoOnline = D.filterIncoming({state: st, assessments: av, tombstones: D.tombstonesFromExcluded([{studentId: 'st-1-0'}])});
      return {mesmoAparelho: {dropped: mesmo.dropped, ...sobra(mesmo, 'st-1-0')}, aparelhoNovoSemInternet: {dropped: novoOffline.dropped, ...sobra(novoOffline, 'st-1-0')},
        aparelhoNovoOnline: {dropped: novoOnline.dropped, ...sobra(novoOnline, 'st-1-0')}};
    });
    for (const k of ['mesmoAparelho', 'aparelhoNovoOnline']) { const m = motor[k]; assert.ok(!m.aluno && !m.fichas && !m.aulas && !m.avaliacoes, 'o motor de exclusão não removeu o aluno: ' + k + ' ' + JSON.stringify(m)); }
    assert.ok(motor.aparelhoNovoSemInternet.aluno, 'sem marcas, o aluno deveria continuar (limitação documentada)');
    achado('E6', 'risco', 'O núcleo do backup não filtra alunos excluídos: logo depois de restaurar um backup antigo, o aluno excluído aparece de novo no aparelho até a varredura de exclusão rodar (evento ap-backup-ready, ao voltar online, a cada 2 min). No mesmo aparelho a marca local sobrevive e a varredura o remove; num aparelho novo e SEM internet não há marca local nem do servidor, então ele fica visível até ficar online. A conta não recebe o aluno de volta (filtro da ponte e regras: teste no PR do emulador). O próprio arquivo de backup antigo continua contendo os dados do aluno excluído.');
    await ctx.close();
    return {alunoReapareceLogoAposRestaurar: voltou, motor};
  });

  // ---------------------------------------------------------------------------------------------- 10 a 12
  await caso('10', 'backup criado pela versão 1.12.364 restaurado pela referência atual: aceito e igual', async () => {
    if (!antigo) return {pulado: 'pacote 1.12.364 ausente'};
    const velho = await novoContexto(antigo); await velho.page.evaluate(m => __u.semear(m), M);
    const base = await foto(velho.page); const f = await criar(velho.page); await velho.ctx.close();
    const novo = await novoContexto(); await restaurar(novo.page, f);
    iguaisNoBackup(await foto(novo.page), base); await novo.ctx.close();
    return {de: antigo.versao, para: ref.versao};
  });
  await caso('11', 'volume grande (150 alunos, ~35 MB): cria e restaura sem perda; tempo medido', async () => {
    const G = gerar({alunos: 150, semente: 5, fotoBytes: 12000, anexoBytes: 50000});
    const {ctx, page} = await novoContexto(); await page.evaluate(m => __u.semear(m), G);
    const base = await foto(page);
    const t0 = Date.now(); const f = await criar(page); const tCriar = Date.now() - t0;
    const outro = await novoContexto(); const t1 = Date.now(); await restaurar(outro.page, f); const tRest = Date.now() - t1;
    iguaisNoBackup(await foto(outro.page), base);
    await outro.ctx.close(); await ctx.close();
    return {mb: +(f.length / 1e6).toFixed(1), criarMs: tCriar, restaurarMs: tRest};
  });
  await caso('11b', 'acima de 50 MB: criar recusa sem omitir anexos', async () => {
    const G = gerar({alunos: 300, semente: 6, fotoBytes: 4000, anexoBytes: 60000});
    const {ctx, page} = await novoContexto(); await page.evaluate(m => __u.semear(m), G);
    const r = await page.evaluate(async o => { try { await APFullBackupCore.create(o); return null; } catch (e) { return e.message; } }, OWNER);
    assert.match(String(r), /50 MB/);
    await ctx.close();
    return {mensagem: r};
  });

  await br.close();
  const isolado = externos.length === 0;
  if (!isolado) resultados.push({id: 'REDE', titulo: 'nenhum pedido fora do ambiente isolado', resultado: 'falhou', erro: externos.slice(0, 5).join(' ')});
  const relatorio = {data: new Date().toISOString(), pacote: path.basename(typeof arquivoRef === 'string' ? arquivoRef : arquivoRef.nome), versao: ref.versao, isolado, pedidosExternos: externos.length,
    casos: resultados, achados, falhas: resultados.filter(r => r.resultado === 'falhou').length};
  const saida = arg('--relatorio'); if (saida) fs.writeFileSync(saida, JSON.stringify(relatorio, null, 1));
  console.log('\n' + (relatorio.falhas ? relatorio.falhas + ' caso(s) falharam' : 'todos os ' + resultados.length + ' casos passaram') + '; ' + achados.length + ' achado(s); rede externa: ' + externos.length);
  process.exit(relatorio.falhas ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
