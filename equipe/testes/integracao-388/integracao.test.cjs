'use strict';
// Integração do pacote consolidado 1.12.388 (PRs #323, #328, #329, #330, #327). Só leitura; sem rede; sem dados reais.
//   node --test equipe/testes/integracao-388/integracao.test.cjs [pacote]
// Prova, bloco a bloco contra a referência do manifesto, que: (1) só mudou o que os cinco PRs declaram; (2) cada bloco de um único
// PR é idêntico ao do pacote daquele PR; (3) os blocos comuns não dependem da ordem de aplicação; (4) descanso, alarmes, sons,
// mascotes, Financeiro, login, temas e relógio ficaram byte a byte iguais; (5) componentes compartilhados seguem iguais nas duas páginas.
const {test} = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.resolve(__dirname, '../../..'); const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const G = require(path.join(RAIZ, 'tools/gerar-388.cjs')), g383 = require(path.join(RAIZ, 'tools/gerar-383.cjs')), g384 = require(path.join(RAIZ, 'tools/gerar-384.cjs'));
const g386 = require(path.join(RAIZ, 'tools/gerar-386.cjs')), g387 = require(path.join(RAIZ, 'tools/gerar-387.cjs')), series = require(path.join(RAIZ, 'tools/series-tempo/aplicar.cjs'));
const arq = process.argv.slice(2).find(a => a.endsWith('.agenda.json')) || path.join(RAIZ, G.ARQUIVO);
const P = JSON.parse(fs.readFileSync(arq, 'utf8')), M = JSON.parse(fs.readFileSync(path.join(RAIZ, 'equipe/canonico/manifesto.json'), 'utf8')), REF = L.referenciaEfetiva(M);
const blocos = (pkg, pg) => L.blocos(pkg.files[pg]);
const texto = (pkg, pg, id) => { const b = blocos(pkg, pg).get(id); assert.ok(b, 'bloco ausente: ' + pg + ' ' + id); return pkg.files[pg].slice(b.inicio, b.fim); };
function mudancas(a, b) { const r = []; for (const pg of Object.keys(a.files)) { const x = blocos(a, pg), y = blocos(b, pg); for (const id of new Set([...x.keys(), ...y.keys()])) { const h1 = x.get(id)?.hash || null, h2 = y.get(id)?.hash || null; if (h1 !== h2) r.push(pg + ' ' + id); } } return r.sort(); }
const clone = o => JSON.parse(JSON.stringify(o));
// Pacotes individuais, gerados pelos geradores dos PRs sobre a mesma referência (#329 e #330 sobre o #323, como nos PRs).
const p383 = g383.gerar(REF), p384 = g384.gerar(REF, REF.version, REF.sequence), p386 = g386.gerar(p383), p387 = g387.gerar(p383);
const p327 = (() => { const a = clone(REF); series(a); return a; })();
const DONO = {}; for (const [pr, pk] of [['#323', p383], ['#328', p384], ['#329', p386], ['#330', p387], ['#327', p327]]) for (const m of mudancas(REF, pk)) (DONO[m] = DONO[m] || []).push(pr);
// #329 e #330 são gerados sobre o #323: o bloco da sincronização aparece também neles; o dono real do trecho do #323 é o #323.
// Refinamento final (tools/refinamento-388, pedido do Tiago em 18/12): os blocos que ele muda são declarados e vêm de aplicá-lo
// sobre a soma pura dos PRs + guardas. REFINO = só esses blocos, e nenhum deles é do descanso, alarmes ou Financeiro (testes 6 e 8).
const SOMA = (() => { let p = REF; for (const pr of G.ORDEM) p = G.PASSOS[pr](p); return G.guardar(p); })();
const REFINO = mudancas(SOMA, {...SOMA, files: G.refino.aplicar(SOMA.files)});
for (const m of REFINO) (DONO[m] = DONO[m] || []).includes('refino') || DONO[m].push('refino');
// Correção da origem dos tempos realizados (tools/tempos-realizados-388, ordem do Tiago de 18/12, PR #331): aplicada depois do
// refinamento. SEM_TEMPOS = o pacote anterior (c3661e2f), refeito byte a byte; TEMPOS = os 4 blocos que ela muda.
const SEM_TEMPOS = G.gerar(REF, G.ORDEM, {semTempos: true});
const TEMPOS = mudancas(SEM_TEMPOS, {...SEM_TEMPOS, files: G.tempos.aplicar(SEM_TEMPOS.files)});
for (const m of TEMPOS) (DONO[m] = DONO[m] || []).includes('tempos') || DONO[m].push('tempos');

test('versão e sequência únicas, acima da referência, sem assinatura', () => {
  assert.equal(P.version, '1.12.388'); assert.equal(P.sequence, 494); assert.equal(P.sequence, Number(P.version.split('.')[2]) + 106);
  assert.ok(P.sequence > REF.sequence && M.referencia.proxima_sequencia_livre <= P.sequence); assert.equal(P.agendaSignature, undefined);
  const status = JSON.parse(fs.readFileSync(path.join(RAIZ, 'equipe/canonico/status-pacotes.json'), 'utf8'));
  for (const v of ['1.12.383', '1.12.384', '1.12.385', '1.12.386', '1.12.387']) assert.notEqual(v, P.version, v + ' já está com um PR individual');
  assert.ok(!fs.readdirSync(RAIZ).some(f => f.endsWith('.agenda.json') && f.includes('1.12.388') && f !== path.basename(arq)), 'outro arquivo 1.12.388 na raiz');
  assert.ok(!Object.keys(status.pacotes).some(v => v === '1.12.388') || /consolidad/i.test(JSON.stringify(status.pacotes['1.12.388'])));
});
test('só mudou o que os cinco PRs, o refinamento e a correção dos tempos declaram (nenhum bloco a mais, nenhum a menos)', () => {
  assert.deepEqual(mudancas(REF, P), Object.keys(DONO).sort());
  assert.deepEqual(REFINO, ['index.html #fora-dos-blocos', 'index.html ap-progress-sync-source', 'professor.html #fora-dos-blocos'], 'o refinamento só pode mexer nesses três trechos');
  assert.deepEqual(TEMPOS, ['index.html ap-progress-sync-source', 'index.html ap-servidor-firebase', 'index.html ap-student-ui', 'professor.html ap-servidor-firebase'], 'a correção dos tempos só pode mexer nesses quatro blocos');
  assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(SEM_TEMPOS)).digest('hex'), 'c3661e2ff0a2c6c9dcd32c8b4922c9daa30bfd4ed1968d1fb90b619d5ffa8b67', 'sem a correção dos tempos o gerador refaz o pacote anterior byte a byte');
  assert.deepEqual(P.files, G.tempos.aplicar(SEM_TEMPOS.files), 'o pacote é exatamente o anterior + a correção dos tempos');
});
test('cada bloco alterado por um único PR é idêntico ao do pacote daquele PR', () => {
  const individuais = {'#323': p383, '#328': p384, '#329': p386, '#330': p387, '#327': p327};
  let n = 0;
  for (const [m, donos] of Object.entries(DONO)) {
    // Bloco também mudado pela correção dos tempos: confere a versão anterior a ela (SEM_TEMPOS); a correção em si é provada nos testes 2 e 12.
    const alvo = donos.includes('tempos') ? SEM_TEMPOS : P;
    const reais = donos.filter(d => d !== 'tempos' && !(m === 'professor.html ap-teacher-sync-core' && d !== '#323') ); if (m === 'professor.html ap-teacher-sync-core' || m === 'professor.html #fora-dos-blocos' || reais.length !== 1 || reais[0] === 'refino') continue;
    const [pg, id] = m.split(' '); assert.equal(blocos(alvo, pg).get(id)?.hash, blocos(individuais[reais[0]], pg).get(id)?.hash, m + ' difere do ' + reais[0]); n++;
  }
  assert.ok(n >= 16, 'blocos conferidos: ' + n); // 17 antes do refinamento; ap-progress-sync-source agora é do #327 + refinamento (+ tempos)
});
test('blocos comuns (sincronização e script principal do professor) não dependem da ordem dos PRs: 24 ordens, o mesmo pacote', () => {
  const outros = ['#328', '#329', '#330', '#327'], perm = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
  const alvo = JSON.stringify(P.files); let n = 0;
  for (const ordem of perm(outros)) { assert.equal(JSON.stringify(G.gerar(REF, ['#323', ...ordem]).files), alvo, 'ordem ' + ordem.join(' ')); n++; }
  assert.equal(n, 24);
});
test('a sincronização reúne as três correções sem perder nenhuma: preparação do #323, marcas do #329 e trava do #330', () => {
  const s = texto(P, 'professor.html', 'ap-teacher-sync-core');
  for (const trecho of ['function apRestComum(', 'function apRestPreparar(', 'S("Preparando a reunião dos dados restaurados…");return void apRestPreparar()',
    'function apMarcasSnap(', 'f=e=>n(e?.agenda)?apMarcasSnap({...e,agenda:i(e.agenda,...d)},...d):e', 'cleanFeedback:i,marcas:apUne})',
    'function apTravaNativa(', 'async function N(e){if(e){const w=await apTravaNativa();'])
    assert.ok(s.includes(trecho), 'falta: ' + trecho);
  assert.ok(!s.includes('async function N(e){return new Promise('), 'a trava antiga (só lease) continua no lugar da nova');
  assert.equal((s.match(/async function N\(/g) || []).length, 1); assert.equal((s.match(/function apRestPreparar\(/g) || []).length, 1);
  // a preparação do #323 usa a trava nova (N), então também ganha a trava do navegador
  const prep = s.slice(s.indexOf('function apRestPreparar('), s.indexOf('function j(){'));
  assert.ok(/await N\(!0\)/.test(prep) && /await N\(!1\)/.test(prep));
  new vm.Script(s, {filename: 'ap-teacher-sync-core'});
});
test('áreas protegidas byte a byte iguais à referência: descanso, alarmes, sons, mascotes, Financeiro, Pix, login, temas, relógio', () => {
  const re = /rest|descanso|alarm|audio|sound|som|mascot|pet|financ|billing|pix|receipt|login|account|auth|theme|tema|design|appearance|palette|timer|cronometro|relogio|watch|notif/i;
  const declarados = new Set(['professor.html ap-teacher-sync-core', 'professor.html ap-workout-corrections']); // mudanças declaradas (#323/#329/#330 e #327)
  let n = 0;
  for (const pg of Object.keys(REF.files)) for (const [id, b] of blocos(REF, pg)) { if (!re.test(id) || declarados.has(pg + ' ' + id)) continue; assert.equal(blocos(P, pg).get(id)?.hash, b.hash, pg + ' ' + id + ' mudou'); n++; }
  assert.ok(n >= 90, 'blocos protegidos conferidos: ' + n); console.log('# blocos protegidos conferidos: ' + n);
});
test('o #327 em ap-workout-corrections não mexe no descanso: o início do descanso continua sendo o mesmo código', () => {
  const a = texto(REF, 'professor.html', 'ap-workout-corrections'), b = texto(P, 'professor.html', 'ap-workout-corrections');
  const descanso = t => t.split(/[;{}]/).filter(s => /workoutRest|startWorkoutRest|NativeWorkoutRest|restSeconds/.test(s)).sort();
  assert.ok(descanso(a).length > 0, 'o teste não achou trechos de descanso'); assert.deepEqual(descanso(b), descanso(a), 'trechos de descanso diferentes');
});
test('script principal do professor: todo trecho do Financeiro, mensalidade, Pix e descanso continua igual ao da referência', () => {
  const fora = pkg => { const h = pkg.files['professor.html'], m = blocos(pkg, 'professor.html'); let r = '', i = 0; const faixas = [...m.values()].map(b => [b.inicio, b.fim]).sort((a, b) => a[0] - b[0]); for (const [a, b] of faixas) { if (a > i) r += h.slice(i, a); i = Math.max(i, b); } return (r + h.slice(i)).replace(/<(script|style)\b[^>]*><\/\1>/g, ''); }; // tags vazias dos blocos: só posição
  const trechos = t => t.split(/[;{}\n]/).filter(s => /payments|financ|Billing|monthlyValue|receipt|Pix|workoutRest|NativeWorkoutRest|alarm|Alarm/.test(s)).sort();
  const a = trechos(fora(REF)), b = trechos(fora(P));
  assert.ok(a.length > 200, 'poucos trechos: ' + a.length); assert.deepEqual(b, a);
});
test('componentes compartilhados continuam iguais nas duas páginas (aluno e professor)', () => {
  const a = blocos(REF, 'index.html'), b = blocos(REF, 'professor.html'), x = blocos(P, 'index.html'), y = blocos(P, 'professor.html'); let n = 0;
  for (const [id, blk] of a) if (b.get(id)?.hash === blk.hash) { assert.equal(x.get(id)?.hash, y.get(id)?.hash, id + ' ficou diferente entre aluno e professor'); n++; }
  assert.ok(n > 0);
});
test('todo bloco de script alterado compila', () => {
  let n = 0;
  for (const m of Object.keys(DONO)) { const [pg, id] = m.split(' '); if (id === '#fora-dos-blocos') continue; const html = P.files[pg], i = html.indexOf('id="' + id + '"'); const tag = html.lastIndexOf('<', i);
    if (!html.startsWith('<script', tag)) continue; const src = texto(P, pg, id); assert.ok(src.length > 100, m); new vm.Script(src, {filename: m}); n++; }
  assert.ok(n >= 12, 'scripts compilados: ' + n);
});
test('o site dos alunos (index.html) só recebe o cronômetro do #327, os nomes de duração do refinamento e a correção dos tempos; o cadastro não muda', () => {
  assert.equal(P.files['cadastro.html'], REF.files['cadastro.html']);
  for (const m of mudancas(REF, P).filter(m => m.startsWith('index.html'))) assert.ok(DONO[m].every(d => d === '#327' || d === 'refino' || d === 'tempos'), m + ': ' + DONO[m]);
  // No aluno o refinamento só troca 4 rótulos de duração (nenhum trecho de código além do texto).
  for (const [, de, para] of G.refino.ALUNO) assert.equal(de.replace(/Tempo de treino: |Tempo: |Tempo registrado/, 'X'), para.replace(/Duração do treino: |Duração dos treinos/, 'X'));
});
test('ajustes de integração: 4 guardas do #327, o refinamento final e a correção dos tempos são a única diferença para a soma pura dos PRs', () => {
  // Desfaz primeiro a correção dos tempos: o teste 2 já provou que P = SEM_TEMPOS + tempos.aplicar, byte a byte.
  const h = SEM_TEMPOS.files['professor.html'];
  assert.equal(G.GUARDAS.length, 4);
  for (const [sem, com] of G.GUARDAS) { assert.ok(!h.includes(sem), 'chamada sem guarda: ' + sem); assert.equal(h.split(com).length, 2, 'guarda ausente: ' + com); }
  // A soma pura (sem o ajuste) só difere nesses 4 trechos: desfazendo a guarda, volta byte a byte à soma pura dos PRs.
  // Desfazendo o refinamento final (tools/refinamento-388) e as 4 guardas, volta byte a byte à soma pura dos cinco PRs.
  let puro = REF; for (const pr of G.ORDEM) puro = G.PASSOS[pr](puro);
  const desfaz = (html, lista) => { for (const [, de, para] of lista.slice().reverse()) { assert.equal(html.split(para).length, 2, 'refinamento ausente: ' + para.slice(0, 80)); html = html.replace(para, () => de); } return html; };
  let desfeito = desfaz(h, G.refino.PROFESSOR); for (const [sem, com] of G.GUARDAS) desfeito = desfeito.replace(com, () => sem);
  assert.equal(desfeito, puro.files['professor.html']);
  assert.equal(desfaz(SEM_TEMPOS.files['index.html'], G.refino.ALUNO), puro.files['index.html']);
  for (const pg of ['avaliacoes.html', 'cadastro.html']) assert.equal(P.files[pg], puro.files[pg]);
  // No script principal fora dos blocos (os blocos ap-* da página do professor rodam sempre junto de ap-workout-timed-series) não sobra uso de APTimedSeries sem window.APTimedSeries antes na mesma expressão,
  // a não ser os dois já protegidos pelo próprio #327 (timeOnly só roda se timedRow deu verdadeiro; toggle só com botão).
  const b = L.blocos(h), fora = [...b.entries()].filter(([id, x]) => id !== L.FORA && Number.isInteger(x.inicio)).map(([, x]) => x).sort((x, y) => x.inicio - y.inicio);
  let resto = '', de = 0; for (const x of fora) { resto += h.slice(de, x.inicio); de = x.fim; } resto += h.slice(de);
  const soltos = [...resto.matchAll(/(?<![.\w?])APTimedSeries\.(\w+)/g)].map(m => resto.slice(Math.max(0, m.index - 60), m.index + 30))
    .filter(s => !/window\.APTimedSeries(\?\.|\?)[^;]*$/.test(s.slice(0, 60)) && !/timedRow\(r\)&&/.test(s) && !/\(r\.targetLoad\?\?ex\.load\)&&$/.test(s.slice(0, 60)) && !/\.toggle\(b\)/.test(s));
  assert.deepEqual(soltos, []);
});
