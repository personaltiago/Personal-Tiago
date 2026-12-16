'use strict';
// Gera o pacote 1.12.373 (sem assinatura) a partir da referência 1.12.372/478, montada por equipe/canonico/lib.cjs como o CI.
// É o cardio do 1.12.370 (proposto sobre a 1.12.369, nunca aprovado nem publicado) refeito sobre a referência vigente, a pedido
// do Tiago (16/12/2026: "arruma pendência e pode mandar para os alunos para eu testar"), sem perder o 1.12.371 (aba Treino abre
// o treino em andamento) nem o 1.12.372 (Início com Continuar treino). Mesmas trocas e mesmos arquivos de tools/cardio-meta-370/;
// só muda a base: ap-student-finish-control já traz o trecho do 1.12.371/372 no fim, e as trocas do cardio caem no começo.
// Pedido do Tiago (16/12/2026): no cardio, o tempo que o professor coloca passa a ser a META. Ao chegar nela o aviso toca e o aluno
// pode continuar; o tempo extra é registrado (limite de 1 hora). Confirmação "Você fez mesmo X?" quando passa muito da meta.
// Opção "Tempo fixo" por exercício. Evolução do tempo do cardio e sugestão de nova meta para o professor aprovar.
// Muda: ap-cardio-core e ap-cardio-style (as duas cópias, mesmo texto), ap-cardio-student, ap-student-finish-control e
// ap-student-model e ap-progress-sync-source (index.html), ap-servidor-firebase (index e professor, mesmo texto),
// ap-cardio-teacher, ap-student-progress-model e ap-teacher-student-progress (professor.html). Nada fora dos blocos; avaliacoes e cadastro iguais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.373', SEQUENCE = 479, BASE_VERSION = '1.12.372', BASE_SEQUENCE = 478;
const TITLE = 'Cardio: o tempo vira meta e o aluno pode continuar';
const SUMMARY = 'No cardio, o aviso toca na meta e o tempo extra é registrado (até 1 hora).';
const NOTES = 'Cardio (aluno e professor): o tempo prescrito passa a ser a meta. Ao chegar nela, o aviso toca uma vez, o exercício conta como feito e o cronômetro continua; o aluno toca em Finalizar e o tempo feito fica registrado, com limite de 1 hora. Se o tempo passar muito da meta, o app pergunta "Você fez mesmo...?" e deixa salvar o tempo certo. Na ficha, o professor escolhe por exercício "Meta mínima" (padrão) ou "Tempo fixo" (para no tempo, como antes). O aluno vê a última vez e o melhor tempo; o professor vê o tempo feito nas aulas presenciais e recebe sugestão de nova meta, que só muda ao tocar em Aplicar. O tempo do cardio dos treinos feitos sozinho no app também chega ao professor: entra na sugestão e no gráfico Evolução do aluno (Tempo do cardio). Não muda descanso, alarmes nem notificações. Inclui tudo do 1.12.369.';
const DIR = path.join(__dirname, 'cardio-meta-370'); // mesmos arquivos do 1.12.370
const ler = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
// SHA-256 do conteúdo de cada bloco na referência 1.12.372 (antes). Só ap-student-finish-control difere do 1.12.369.
const ANTES = {
  'ap-cardio-core': '6f09e32302dcee3d77e8e063b414c22257cfc27581dccbe3d16c85ceead34d0c',
  'ap-cardio-style': '5bcad95521cda1293ec83d3604aef3a5c71d59d2494e5a5ff55fbeda7fbc8dff',
  'ap-cardio-student': 'e971c61026c1326065ffe19e9e0f9a3ea41cbb8cc071812fc5c23f88e46d43ef',
  'ap-student-finish-control': '752d8ec9ddcd94a2dd7778a33a04481852fb385c256a59d14592ff62f783144c',
  'ap-student-model': '805e7245e6c2c87c8be049a6bd21e53a6a9fec2cc337c8635295ec832e40ffa8',
  'ap-cardio-teacher': 'e6202dc89f7754f232e5453156d7a93d0f20ae7c27788ba67973647f66a0e68c',
  'ap-servidor-firebase': '475efd21719baa3326d79dbc167f46f140decbdab264e8b842f41e4c280f00a2',
  'ap-progress-sync-source': '40f55070ee0f519c2b9566d050483f9c9d28c75b111cf56717e3417b2c77ab34',
  'ap-student-progress-model': '0489d9345b0aeef45ad9a4a48c223d0fb8eed4ffa8c86d2e5429e4304d421b55',
  'ap-teacher-student-progress': '7e868a1eddd20c24546c6a42b897c4d601f583d089ee29b0a8dc40899c373864',
};
const RE = (tag, id) => new RegExp('(<' + tag + ' id="' + id + '"[^>]*>)([\\s\\S]*?)(</' + tag + '>)', 'g');
function bloco(html, tag, id) {
  const all = [...html.matchAll(RE(tag, id))];
  assert.equal(all.length, 1, id + ' precisa aparecer uma vez');
  return all[0][2];
}
function trocar(html, tag, id, depois) {
  const antes = bloco(html, tag, id);
  if (ANTES[id]) assert.equal(sha(antes), ANTES[id], id + ': o bloco na base não é o da referência 1.12.372');
  return html.replace(RE(tag, id), (_, a, __, c) => a + depois + c);
}
function editar(texto, id, pares) {
  for (const [velho, novo] of pares) {
    assert.equal(texto.split(velho).length, 2, id + ': trecho esperado não encontrado uma vez: ' + velho.slice(0, 80));
    texto = texto.replace(velho, () => novo);
  }
  return texto;
}
const FINISH = [
  ["function open(){\n  if(saving||!account())return;",
   "function open(){\n  if(saving||!account())return;\n  // 1.12.370: cardio que seguia depois da meta é finalizado (com a confirmação do tempo) antes de abrir a finalização.\n  if(global.APCardioStudent?.pending?.().length){global.APCardioStudent.settle().then(ok=>{if(ok)open()});return}"],
  ["   const records=exercises.map((ex,index)=>({\n    ...(APCardio.is(ex)?{category:'Cardio',unit:'seconds',seconds:APCardio.duration(ex),durationSeconds:APCardio.duration(ex)}:{}),",
   "   const cardio=Object.fromEntries(Object.entries(session.cardio||{}).map(([id,clock])=>[id,\n    clock?.status==='running'&&APCardio.matches(clock,clock.key,clock.durationSeconds)\n     ?{...clock,status:'paused',remainingMs:APCardio.remaining(clock,now),endAt:null}\n     :APCardio.extraState(clock)&&APCardio.matches(clock,clock.key,clock.durationSeconds)?APCardio.transition(clock,'finish',clock.key,clock.durationSeconds,now)||clock:clock\n   ]));\n   // 1.12.370: seconds = tempo feito; durationSeconds/goalSeconds = meta; performedSeconds só quando o cronômetro chegou ao fim.\n   const cardioRecord=ex=>{const goal=APCardio.duration(ex),clock=cardio[ex.id],real=clock?.status==='completed'&&APCardio.matches(clock,clock.key,goal)?APCardio.performed(clock):0;return {category:'Cardio',unit:'seconds',seconds:real||goal,durationSeconds:goal,goalSeconds:goal,...(real?{performedSeconds:real}:{}),...(real>goal?{extraSeconds:real-goal}:{})}};\n   const records=exercises.map((ex,index)=>({\n    ...(APCardio.is(ex)?cardioRecord(ex):{}),"],
  ["   const cardio=Object.fromEntries(Object.entries(session.cardio||{}).map(([id,clock])=>[id,\n    clock?.status==='running'&&APCardio.matches(clock,clock.key,clock.durationSeconds)\n     ?{...clock,status:'paused',remainingMs:APCardio.remaining(clock,now),endAt:null}:clock\n   ]));\n",
   ""],
  ["   const facts=Math.round(record.durationMs/60000)+' minutos · '+(partial?completed+' de '+exercises.length+' exercícios concluídos':exercises.length+' exercícios');",
   "   const cardio=exercises.filter(ex=>ex.category==='Cardio'&&Number.isInteger(ex.performedSeconds)&&ex.performedSeconds>0).map(ex=>ex.name+' '+APCardio.spoken(ex.performedSeconds)+(Number.isInteger(ex.goalSeconds)&&ex.performedSeconds>ex.goalSeconds?' (meta '+APCardio.spoken(ex.goalSeconds)+')':''));\n   const facts=Math.round(record.durationMs/60000)+' minutos · '+(partial?completed+' de '+exercises.length+' exercícios concluídos':exercises.length+' exercícios')+(cardio.length?' · '+cardio.join(' · '):'');"],
];
const MODEL = [
  ['...(r.category?{category:r.category,durationSeconds:r.durationSeconds}:{})',
   '...(r.category?{category:r.category,durationSeconds:r.durationSeconds,...("fixed"===r.cardioMode?{cardioMode:"fixed"}:{})}:{})'],
];
// Firebase (autorizado pelo Tiago em 16/12/2026: "Pode fazer tô autorizando"): os filtros que guardam o treino enviado pelo
// aluno passam a manter, só no exercício de cardio, o tempo feito e a meta (segundos inteiros de 1 a 86400). Nada mais muda.
const CARDIO_TIME = "const cardioTime=ex=>Number.isInteger(ex.performedSeconds)&&ex.performedSeconds>0&&ex.performedSeconds<=86400&&Number.isInteger(ex.goalSeconds)&&ex.goalSeconds>0&&ex.goalSeconds<=86400?{performedSeconds:ex.performedSeconds,goalSeconds:ex.goalSeconds}:{};";
const SERVIDOR = [
  ['function normalizedWorkout(record){\n const text=', 'function normalizedWorkout(record){\n ' + CARDIO_TIME + '\n const text='],
  ['done:ex.done.slice()});\n }\n if(partial&&', 'done:ex.done.slice(),...cardioTime(ex)});\n }\n if(partial&&'],
];
const SYNC = [
  ['function normalize(record){\n  const partial', 'function normalize(record){\n  ' + CARDIO_TIME + '\n  const partial'],
  ['done:ex.done.slice()});\n  }\n  if(partial&&', 'done:ex.done.slice(),...cardioTime(ex)});\n  }\n  if(partial&&'],
  // Gráfico "Evolução do aluno" do professor: dado novo "time" = minutos feitos no cardio (uma casa decimal).
  ["   }else if(ex.done[series]===true)value=ex.loads[series]??null;",
   "   }else if(metric==='time'){if(Number.isInteger(ex.performedSeconds))value=Math.round(ex.performedSeconds/6)/10}\n   else if(ex.done[series]===true)value=ex.loads[series]??null;"],
];
// Evolução do aluno (professor): no exercício de cardio com tempo registrado, o gráfico mostra "Tempo do cardio" (min) no lugar de
// Cargas/Repetições; nos outros exercícios nada muda.
const PROGRESS = [
  ['const x=e.points(g,i,l),E=x[0],w=x.at(-1),S="load"===i?"kg":"rep",k="load"===i?"Carga · série "+(l+1):"Repetições prescritas concluídas"',
   'const T=!!g?.entries.some(e=>Number.isInteger(e.exercise.performedSeconds)),I=T?"time":"time"===i?"load":i,x=e.points(g,I,l),E=x[0],w=x.at(-1),S="load"===I?"kg":"time"===I?"min":"rep",k="load"===I?"Carga · série "+(l+1):"time"===I?"Tempo feito no cardio":"Repetições prescritas concluídas"'],
  ['<div class="ap-student-evolution-metrics" role="group" aria-label="Dado do gráfico"><button class="btn \'+("load"===i?"primary":"")+\'" data-progress-metric="load" aria-pressed="\'+("load"===i)+\'">Cargas</button><button class="btn \'+("reps"===i?"primary":"")+\'" data-progress-metric="reps" aria-pressed="\'+("reps"===i)+\'">Repetições da ficha</button></div>\'',
   '<div class="ap-student-evolution-metrics" role="group" aria-label="Dado do gráfico">\'+(T?\'<button class="btn primary" data-progress-metric="time" aria-pressed="true">Tempo do cardio</button>\':\'<button class="btn \'+("load"===I?"primary":"")+\'" data-progress-metric="load" aria-pressed="\'+("load"===I)+\'">Cargas</button><button class="btn \'+("reps"===I?"primary":"")+\'" data-progress-metric="reps" aria-pressed="\'+("reps"===I)+\'">Repetições da ficha</button>\')+\'</div>\''],
  ['("load"===i&&g?', '("load"===I&&g?'],
  ['("reps"===i?". Quantidade prevista nas séries marcadas como concluídas.":', '("time"===I?". Minutos feitos pelo aluno nos treinos do app, contando o tempo além da meta.":"reps"===I?". Quantidade prevista nas séries marcadas como concluídas.":'],
  ['n.querySelector(\'[data-progress-metric="\'+i+\'"]\').focus({preventScroll:!0})', 'n.querySelector(\'[data-progress-metric="\'+i+\'"]\')?.focus({preventScroll:!0})'],
];
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files }, core = ler('ap-cardio-core.js'), style = ler('ap-cardio-style.css');
  for (const pagina of ['index.html', 'professor.html']) {
    files[pagina] = trocar(files[pagina], 'script', 'ap-cardio-core', core);
    files[pagina] = trocar(files[pagina], 'style', 'ap-cardio-style', style);
    const servidor = editar(bloco(files[pagina], 'script', 'ap-servidor-firebase'), 'ap-servidor-firebase', SERVIDOR);
    // tools/servidor-firebase/ponte.js é a fonte deste bloco e recebe a mesma troca: os dois precisam ficar iguais.
    assert.equal(servidor, fs.readFileSync(path.join(__dirname, 'servidor-firebase', 'ponte.js'), 'utf8'), 'ponte.js diferente do bloco ap-servidor-firebase gerado');
    files[pagina] = trocar(files[pagina], 'script', 'ap-servidor-firebase', servidor);
  }
  let i = files['index.html'];
  i = trocar(i, 'script', 'ap-cardio-student', ler('ap-cardio-student.js'));
  i = trocar(i, 'script', 'ap-student-finish-control', editar(bloco(i, 'script', 'ap-student-finish-control'), 'ap-student-finish-control', FINISH));
  i = trocar(i, 'script', 'ap-progress-sync-source', editar(bloco(i, 'script', 'ap-progress-sync-source'), 'ap-progress-sync-source', SYNC));
  i = trocar(i, 'script', 'ap-student-model', editar(bloco(i, 'script', 'ap-student-model'), 'ap-student-model', MODEL));
  files['index.html'] = i;
  files['professor.html'] = trocar(files['professor.html'], 'script', 'ap-cardio-teacher', ler('ap-cardio-teacher.js'));
  // Cópia do professor do mesmo modelo (é o começo de ap-progress-sync-source): recebe as mesmas trocas.
  files['professor.html'] = trocar(files['professor.html'], 'script', 'ap-student-progress-model', editar(bloco(files['professor.html'], 'script', 'ap-student-progress-model'), 'ap-student-progress-model', SYNC));
  assert.ok(bloco(files['index.html'], 'script', 'ap-progress-sync-source').startsWith(bloco(files['professor.html'], 'script', 'ap-student-progress-model').trimEnd()), 'as duas cópias do modelo divergiram');
  files['professor.html'] = trocar(files['professor.html'], 'script', 'ap-teacher-student-progress', editar(bloco(files['professor.html'], 'script', 'ap-teacher-student-progress'), 'ap-teacher-student-progress', PROGRESS));
  for (const f of ['avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() {
  const manifesto = JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  return lib.referenciaEfetiva(manifesto);
}
if (require.main === module) {
  const destino = path.join(lib.RAIZ, 'AgendaPersonal-1.12.373-Cardio-Meta-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, editar, ANTES, sha, SERVIDOR };
