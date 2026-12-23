'use strict';
// Aparelhos simulados para os testes da sincronização: rodam os blocos REAIS do pacote (ap-exclusao-aluno, ap-servidor-firebase e
// ap-teacher-sync-core) com uma conta (Firestore falso em memória), armazenamento e DOM mínimos. Dados FICTÍCIOS, sem rede.
//   conta()                         a conta do professor, dividida pelos aparelhos
//   aparelho(c, pacote, irmao, op)  um aparelho; "irmao" = outra janela do mesmo aparelho (mesmo armazenamento, memória própria)
//     op.relogio      relógio próprio {agora: ms}, em vez do real
//     op.presencial   a página é a do app presencial (#350): roda também o ap-presencial-conta, com login simulado
//   Ganchos: x.aoLer (uma vez, quando o núcleo vai ler as avaliações), x.durante (uma ou mais ações, cada uma no meio do pedido
//   indicado, antes ou depois de a conta responder) e x.instante (chamado em toda espera do código: banco do aparelho, rede e impressão
//   digital SHA-256, que o navegador também calcula por fora).
//   JavaScript não é interrompido no meio de um trecho contínuo: outra gravação só cabe enquanto o código espera, e é aí que eles agem.
//   x.tela = 'avaliacoes' ou 'edicao': essa tela está aberta (com ela aberta, o núcleo não aplica nada da conta por cima).
//   x.aceita = última revisão deste aparelho que a conta aceitou.
//   x.esperaConta() = o núcleo está parado esperando a conta responder. A ponte pode publicar a evolução por fora, com o núcleo já lendo ou
//   gravando no aparelho: um pedido à rede, sozinho, não quer dizer que o núcleo está esperando.
const assert = require('node:assert/strict');
const {T, bloco} = require('./comum.cjs');
const BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents', DB_KEY = 'agendaPersonalTL_v1', SYNC = 'agenda-teacher-sync-' + T;
// Cada bloco roda com os nomes globais vindos do "window" do próprio aparelho, como na página.
// O núcleo ganha só para o teste uma saída (__eu): a função que o botão de escolha do conflito chama, a cópia deste aparelho e se dá para receber.
const FONTES = new Map(), SAIDA = 'window.APTeacherSync=Object.freeze({';
function rodarBloco(p, id, w) {
  if (!FONTES.has(p)) FONTES.set(p, {}); const F = FONTES.get(p);
  if (!F[id]) { let c = bloco(p, id); if (id === 'ap-teacher-sync-core') { assert.equal(c.split(SAIDA).length, 2); c = c.replace(SAIDA, 'window.__eu={I,conflito:()=>f,foto:()=>apLer().then(apFoto),pode:()=>j()},' + SAIDA); } F[id] = new Function('w', 'with(w){' + c + '\n}'); }
  F[id](w);
}
const TOKEN = 'x.' + Buffer.from(JSON.stringify({user_id: T, sub: T})).toString('base64url') + '.assinatura-fake-0123456789', s = v => ({stringValue: v}), clone = x => JSON.parse(JSON.stringify(x));

function conta() {
  const banco = new Map(); let relogio = 0; const por = (p, fields) => banco.set(p, {fields, updateTime: 't' + (++relogio)});
  const c = {banco, por, baixou: 0, enviou: 0, pedidos: 0,
    async rede(url, init = {}) {
      const u = new URL(url), p = decodeURIComponent(u.pathname.split('/documents/')[1]), m = init.method || 'GET', segs = p.split('/'), d = banco.get(p), r = (st, b) => ({status: st, ok: st === 200, json: async () => clone(b)}), doc = (q, v) => ({name: 'x/documents/' + q, fields: v.fields, updateTime: v.updateTime});
      assert.ok(url.startsWith(BASE)); c.pedidos++; if (/\/partes\//.test(p)) m === 'GET' ? c.baixou++ : m === 'PATCH' && c.enviou++;
      if (m === 'GET' && segs.length % 2 === 0) return d ? r(200, doc(p, d)) : r(404, {});
      if (m === 'GET') { const f = [...banco].filter(([q]) => q.startsWith(p + '/') && q.split('/').length === segs.length + 1).sort(); return r(200, f.length ? {documents: f.map(([q, v]) => doc(q, v))} : {}); }
      if (m === 'PATCH') { const ex = u.searchParams.get('currentDocument.exists'), ut = u.searchParams.get('currentDocument.updateTime'); if (ex === 'false' && d || ut && d?.updateTime !== ut) return r(400, {error: {status: 'FAILED_PRECONDITION'}}); por(p, JSON.parse(init.body).fields); return r(200, {}); }
      banco.delete(p); return r(200, {});
    },
    agenda() { const a = banco.get('professor/' + T + '/agenda/atual'); if (!a) return null; let t = ''; for (let i = 0; i < Number(a.fields.partes.integerValue); i++) t += banco.get('professor/' + T + '/revisoes/' + a.fields.revision.stringValue + '/partes/' + i).fields.dado.stringValue; return JSON.parse(t).snapshot; },
    evolucao() { return [...banco].filter(([k]) => k.endsWith('/evolucao/atual')).sort().map(([k, v]) => [k, v.fields.studentId.stringValue, v.fields.bloqueio.stringValue, v.fields.json.stringValue]); },
    excluir(id, uid) { const k = 'professor/' + T + '/controle/exclusoes', n = Number(banco.get(k)?.fields.n.integerValue || 0) + 1; por(k, {n: {integerValue: String(n)}}); por('professor/' + T + '/excluidos/' + id, {studentId: s(id)}); if (uid) por('exclusoes/' + uid, {uid: s(uid), studentId: s(id), etapa: s('iniciada'), geracao: s('g')}); }};
  return c;
}

// IndexedDB mínimo, com cópia dos valores (como o de verdade) e respostas assíncronas. "vida": janela morta não recebe mais nada.
function bancoLocal(dados, aoLer, instante, vida) {
  const depois = f => queueMicrotask(() => { if (!vida.morta) f(); });
  return {
    deleteDatabase(nome) { const q = {}; depois(() => { dados.delete(nome); q.onsuccess?.(); }); return q; },
    open(nome) { const q = {}; depois(() => { const novo = !dados.has(nome); if (novo) dados.set(nome, new Map()); const L = dados.get(nome);
      q.result = {objectStoreNames: {contains: n => L.has(n)}, createObjectStore: n => L.set(n, new Map()), transaction(n) { const tx = {}; let pend = 0, fim = false; const talvez = () => { if (!pend && !fim) { fim = true; tx.oncomplete?.(); } };
        tx.objectStore = () => { const M = L.get(n), op = (q, f) => { const r = {}; pend++; depois(() => { instante(q); if (vida.morta) return; r.result = f(); instante(q + ' feito'); if (vida.morta) return; r.onsuccess?.(); pend--; depois(talvez); }); return r; }; return {get: k => { aoLer(k); return op('ler ' + k, () => M.has(k) ? structuredClone(M.get(k)) : undefined); }, put: (v, k) => { const x = structuredClone(v); return op('gravar ' + k, () => { M.set(k, x); }); }, delete: k => op('apagar ' + k, () => { M.delete(k); })}; }; return tx; }};
      if (novo) q.onupgradeneeded?.(); q.onsuccess?.(); }); return q; }};
}
const vazio = () => ({students: [], lessons: [], occurrenceStatus: {}, payments: [], workoutPlans: [], workoutExecutions: [], lessonTimers: {}, workoutDrafts: {}, workoutRest: null});
// Elemento de tela que aceita tudo: só para o ap-presencial-conta montar a entrada dele.
const elemento = () => { const e = {dataset: {}, style: {}, classList: {add() {}, remove() {}, contains: () => false}, querySelectorAll: () => [], querySelector: () => elemento()}; for (const n of ['setAttribute', 'toggleAttribute', 'append', 'appendChild', 'addEventListener']) e[n] = () => {}; e.parentNode = e; return e; };
const relogioDe = r => class extends Date { constructor(...a) { super(...(a.length ? a : [r.agora])); } static now() { return r.agora; } };

function aparelho(c, pacote, irmao, op = {}) {
  const guardado = irmao?.guardado || new Map(), bancos = irmao?.bancos || new Map(), x = {rede: true};
  const abas = () => { const L = bancos.get('tiago-lima-avaliacoes-v1'); if (!L) bancos.set('tiago-lima-avaliacoes-v1', new Map([['records', new Map()]])); return bancos.get('tiago-lima-avaliacoes-v1').get('records'); };
  x.abrir = () => {
    x.fechar?.(); const vida = x.vida = {morta: false}, morreu = new Promise(r => { vida.morrer = r; });
    const instante = q => { if (!vida.morta) x.instante?.(q); }, idb = bancoLocal(bancos, k => { const f = x.aoLer; if (f && k === 'workspace') { x.aoLer = null; f(); } }, instante, vida);
    // op.automatico: como no navegador, com o relógio inteiro (não só os 0,9 s), a classe Storage e o aplicativo saindo da tela e voltando.
    class Storage { getItem(k) { return guardado.get(k) ?? null; } setItem(k, v) { guardado.set(k, String(v)); } removeItem(k) { guardado.delete(k); } }
    const localStorage = op.automatico ? new Storage() : {getItem: k => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: k => guardado.delete(k)}, marcados = x.marcados = new Map();
    const ouvintes = {}, avisos = [], aviso = {dataset: {}, querySelector: q => q === 'p' ? p : botao, querySelectorAll: () => [botao]}, p = {textContent: ''}, botao = {}, timers = new Map(); let nT = 0;
    const doc = {hidden: false, readyState: 'complete', getElementById: id => id === 'apTeacherSync' ? aviso : null, querySelector: q => x.tela === 'edicao' && q.startsWith('.dialog.open') ? {} : null, querySelectorAll: () => [], addEventListener: (n, f) => (ouvintes['documento ' + n] ||= []).push(f), body: {appendChild() {}, append() {}}, createElement: elemento, documentElement: elemento()};
    const pai = {APaccounts: {isTeacher: () => true, teacherUid: () => T, getPublicationToken: async () => TOKEN}, document: {getElementById: id => id === 'apPreviewAssess' && x.tela === 'avaliacoes' ? {hasAttribute: () => true} : null, querySelector: () => null}, addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, ...(x.android ? {Android: {}} : {})};
    const state = clone(JSON.parse(localStorage.getItem(DB_KEY) || JSON.stringify(vazio()))), sT = (f, ms, ...a) => { const id = ++nT; if (ms === 900) timers.set(id, f); if (op.automatico) marcados.set(id, {quando: op.relogio.agora + (ms || 0), f: () => f(...a)}); return id; };
    const save = () => { localStorage.setItem(DB_KEY, JSON.stringify(state)); return true; };
    const cripto = {randomUUID: () => crypto.randomUUID(), getRandomValues: a => crypto.getRandomValues(a), subtle: {digest: async (...a) => { instante('impressão'); const r = await crypto.subtle.digest(...a); if (vida.morta) return new Promise(() => {}); instante('impressão feita'); return r; }}};
    const w = {parent: pai, crypto: cripto, location: {origin: 'https://x.local'}, localStorage, indexedDB: idb, navigator: {}, document: doc, AbortSignal: undefined, state, save, DB_KEY, blankState: vazio, normalizeState: a => ({...vazio(), ...a}), commitWorkoutChange: () => true, renderAll() {}, getComputedStyle: () => ({display: 'block'}),
      fetch: async (u, i) => {
        const nunca = new Promise(() => {}), metodo = i?.method || 'GET', q = metodo + ' ' + new URL(u).pathname.split('/documents/')[1], fila = [].concat(x.durante || []), agora = fila.filter(d => d.metodo === metodo && q.endsWith(d.fim));
        const agir = async depois => { for (const d of agora) if (!!d.depois === depois) { const e = d.f(); if (e?.then) await e; } };
        if (vida.morta) return nunca; if (!x.rede) throw Error('Failed to fetch');
        if (agora.length) { const resto = fila.filter(d => !agora.includes(d)); x.durante = resto.length ? resto : null; await agir(false); } instante(q); if (vida.morta) return nunca;
        const r = await c.rede(u, i); if (r.ok && metodo === 'PATCH' && q.endsWith('/agenda/atual')) x.aceita = JSON.parse(i.body).fields.revision.stringValue;
        instante(q + ' respondido'); if (agora.length) await agir(true); return vida.morta ? nunca : r; },
      addEventListener: (n, f) => (ouvintes[n] ||= []).push(f), dispatchEvent() {}, StorageEvent: class { constructor(t) { this.type = t; } }, setTimeout: sT, clearTimeout: id => { timers.delete(id); marcados.delete(id); }, ...(op.automatico ? {Storage} : {}), setInterval: () => 0, clearInterval() {}, console: {error() {}, warn() {}}};
    if (op.relogio) w.Date = relogioDe(op.relogio);
    const blocos = ['ap-exclusao-aluno', 'ap-servidor-firebase', 'ap-teacher-sync-core'];
    if (op.presencial) { // página própria: não há janela de fora; o login chega pelo SDK (aqui, simulado)
      const sdk = {getAuth: () => ({}), onAuthStateChanged: (_, f) => { f({uid: T, getIdToken: async () => TOKEN}); }};
      Object.assign(w, {parent: w, __AP_PRESENCIAL_SITE: {conta: true}, AbortSignal: {timeout: () => undefined}, removeEventListener() {}, APloadFirebase: async () => [{getApps: () => [], initializeApp: () => ({})}, sdk], dispatchEvent: e => { for (const f of ouvintes[e.type] || []) f(e); return true; }}); blocos.push('ap-presencial-conta');
    }
    w.window = w.globalThis = w; for (const id of blocos) rodarBloco(pacote, id, w);
    const ponte = w.fetch, sai = () => { naConta--; }; let naConta = 0; w.fetch = (u, i) => { const r = ponte(u, i); if (String(u).includes('/api/teacher-agenda')) { naConta++; r.then(sai, sai); } return r; };
    // A sincronização da janela que morreu nunca responde: quem espera por ela segue em frente.
    // No app presencial a consulta do ponteiro da conta corre por fora e pode chamar a sincronização: espera ele sossegar.
    const volta = () => new Promise(r => setImmediate(r)), sossegar = async () => { do await volta(); while (!vida.morta && w.APTeacherSync.status().busy); };
    Object.assign(x, {state, save, w, aviso, texto: () => p.textContent, esperaConta: () => naConta > 0, sossegar, sync: () => Promise.race([op.presencial ? w.APTeacherSync.sync().then(sossegar) : w.APTeacherSync.sync(), morreu]), fechar: () => { if (vida.morta) return; for (const f of ouvintes.pagehide || []) f(); timers.clear(); marcados.clear(); }, timers, doc, pai, naTela: sim => { doc.hidden = !sim; for (const f of ouvintes['documento visibilitychange'] || []) f(); }, ouvir: n => { for (const f of ouvintes[n] || []) f({}); }, conflitos: () => w.APTeacherSync.status().conflicts, escolher: async modo => { const f = w.__eu.conflito(); if (f) await w.__eu.I({revision: f.revision, local: f.local, mode: modo}); },
      // O Android encerra o aplicativo sem avisar a página: nada mais roda nesta janela. A trava de 3 min que ela segurava vence.
      matar: () => { vida.morta = true; timers.clear(); marcados.clear(); bancos.get(SYNC)?.get('sync')?.delete('lease'); vida.morrer(); }});
    return x;
  };
  x.guardado = guardado; x.bancos = bancos; x.agenda = () => JSON.parse(guardado.get(DB_KEY)); x.aval = () => clone(abas().get('workspace') || {clients: []}); x.porAval = v => abas().set('workspace', clone(v)); x.base = () => bancos.get(SYNC)?.get('sync')?.get('base');
  return x;
}
// Sorteio com semente fixa.
function sorteio(semente) { let n = semente; const r = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }; r.um = l => l[Math.floor(r() * l.length)]; r.n = k => Math.floor(r() * k); return r; }
module.exports = {conta, aparelho, vazio, sorteio, clone, s, DB_KEY};
