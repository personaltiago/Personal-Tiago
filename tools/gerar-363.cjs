'use strict';
// Gera o pacote 1.12.363 (sem assinatura) a partir do 1.12.362 (referência assinada, PR #212).
// Pedido do Tiago (09/12/2026 06:41–07:02, "Pode"): Arquivado é só para pausa (férias), à mão. Mensalidade vencida (do dia seguinte
// ao vencimento, ou atraso marcado) põe o aluno, presencial ou online, em "Pagamento pendente" sozinho, sem arquivar; as aulas dele
// ficam em pausa (não despertam e o horário fica livre na agenda); ao abrir o app aparece um aviso (uma vez por dia). Registrar o
// pagamento avança o vencimento e tudo volta. Só professor.html: 8 trocas exatas fora dos blocos e um bloco novo (aviso + estilo).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.363', SEQUENCE = 469, BASE_VERSION = '1.12.362', BASE_SEQUENCE = 468;
const BASE_SHA = 'b7ec0316eee7fe9cdbcd29b4a68b88b0399718b90735cf72defcbc35e4a67837';
const TITLE = 'Pagamento pendente automático';
const SUMMARY = 'Mensalidade vencida leva o aluno para Pagamento pendente, pausa as aulas e avisa ao abrir o app.';
const NOTES = 'Professor, Alunos e Agenda: no dia seguinte ao vencimento sem pagamento registrado (ou quando o atraso é marcado), o aluno, presencial ou online, sai da lista Presencial/Online e aparece em Gestão → Pagamento pendente, sem ser arquivado. As aulas dele a partir desse dia ficam em pausa: não despertam, somem da agenda e o horário fica livre (aulas realizadas continuam no histórico). Ao abrir o app aparece, uma vez por dia, o aviso "Mensalidade vencida" com Cobrar e Ver no Financeiro. Ao registrar o pagamento, o vencimento avança e o aluno e as aulas voltam sozinhos. Arquivar continua sendo só à mão (pausa, férias). Não muda o bloqueio do treino no app do aluno, a cobrança, o descanso, o cronômetro, as notificações de cobrança, o Firebase nem os dados. Inclui tudo do 1.12.362.';

const ler = f => fs.readFileSync(path.join(__dirname, 'pagamento-pendente-363', f), 'utf8');
const CSS = ler('aviso.css').trim(), JS = ler('aviso.js');
assert.ok(!/<\/(script|style)/i.test(CSS + JS));
const BLOCO = '<style id="ap-pagamento-pendente-css">' + CSS + '</style>\n<script id="ap-pagamento-pendente">' + JS + '</script>\n';

const AJUDA = `// 1.12.363 (Tiago, 09/12/2026): mensalidade vencida (do dia seguinte ao vencimento, ou atraso marcado) põe o aluno em "Pagamento
// pendente" e as aulas dele em pausa (sem despertador, horário livre), sem arquivar. Registrar o pagamento avança o vencimento e tudo volta.
function paymentPaused(s){return !!s&&s.archived!==true&&financeStatus(s).kind==='overdue'}
function paymentPauseFrom(s){const d=parseDate(s.dueDate);d.setDate(d.getDate()+1);const next=iso(d),today=iso(new Date());return next<today?next:today}
function lessonOwnerPaused(lesson){const s=lesson&&lesson.studentId?studentById(lesson.studentId):null;return paymentPaused(s)}
// Só no que vai para o despertador do Android (o estado salvo não muda): as ocorrências depois do vencimento vão como "cancelada",
// então a aula do dia seguinte não toca mesmo que o app não seja aberto. Pagou: o vencimento avança e a próxima sincronização libera.
function paymentPauseStatuses(lessons){
  const out={...(state.occurrenceStatus||{})},start=parseDate(iso(new Date())),limit=new Date(start);limit.setDate(limit.getDate()+62);
  for(const lesson of lessons){
    const s=lesson&&lesson.studentId?studentById(lesson.studentId):null;
    if(!s||s.archived===true||!s.financeEnabled||!s.dueDate)continue;
    let from;if(paymentPaused(s))from=parseDate(paymentPauseFrom(s));else{from=parseDate(s.dueDate);from.setDate(from.getDate()+1)}
    if(from<start)from=new Date(start);
    for(const d=new Date(from);d<=limit;d.setDate(d.getDate()+1)){
      const ds=iso(d);if(!isOccurrence(lesson,ds))continue;const k=occurrenceKey(lesson.id,ds);
      if(out[k]!=='realizada'&&out[k]!=='cancelada')out[k]='cancelada';
    }
  }
  return out;
}
`;

const TROCAS = [
  ['function lessonOwnerArchived(lesson){', AJUDA + 'function lessonOwnerArchived(lesson){'],
  ["function archivedLessonHidden(lesson,date){return lessonOwnerArchived(lesson)&&statusOf(lesson,date)!=='realizada'}",
   "function archivedLessonHidden(lesson,date){if(statusOf(lesson,date)==='realizada')return false;if(lessonOwnerArchived(lesson))return true;const s=lesson&&lesson.studentId?studentById(lesson.studentId):null;return paymentPaused(s)&&date>=paymentPauseFrom(s)}"],
  ['if(existing.id===excludeLessonId||lessonOwnerArchived(existing))continue;',
   'if(existing.id===excludeLessonId||lessonOwnerArchived(existing)||lessonOwnerPaused(existing))continue;'],
  ['const payload={schema:4,lessons,occurrenceStatus:state.occurrenceStatus||{},students,workoutStudents};',
   'const payload={schema:4,lessons,occurrenceStatus:paymentPauseStatuses(lessons),students,workoutStudents};'],
  ["const paymentPending=state.students.filter(s=>s.archived===true&&['payment-overdue','payment-auto'].includes(s.archiveReason));",
   "const paymentPending=state.students.filter(s=>(s.archived===true&&['payment-overdue','payment-auto'].includes(s.archiveReason))||paymentPaused(s));"],
  ['state.students.filter(s=>s.archived!==true&&s.studentType===studentViewType)',
   'state.students.filter(s=>s.archived!==true&&s.studentType===studentViewType&&!paymentPaused(s))'],
  ['const count=state.students.filter(s=>s.archived!==true&&s.studentType===type).length;',
   'const count=state.students.filter(s=>s.archived!==true&&s.studentType===type&&!paymentPaused(s)).length;'],
  ['Quando um aluno for arquivado por mensalidade em atraso, ele aparece aqui para você desbloquear depois do pagamento.',
   'Quem passar do vencimento sem pagamento aparece aqui sozinho, com as aulas em pausa. Ao registrar o pagamento, ele volta para a lista.'],
];
const ANCORA = '<script id="ap-finance-auto-archive">';

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.362');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  let html = files['professor.html'];
  assert.ok(!html.includes('id="ap-pagamento-pendente"'), 'o bloco novo já existe');
  for (const [antes, depois] of TROCAS) {
    assert.equal(html.split(antes).length, 2, 'trecho não encontrado uma vez: ' + antes.slice(0, 80));
    html = html.replace(antes, () => depois);
  }
  assert.equal(html.split(ANCORA).length, 2);
  // O bloco novo entra logo antes do arquivamento automático (desligado desde o 1.12.342), depois de todas as funções que usa.
  const fimAuto = html.indexOf('</script>', html.indexOf(ANCORA)) + '</script>'.length;
  html = html.slice(0, fimAuto) + '\n' + BLOCO + html.slice(fimAuto);
  files['professor.html'] = html;
  for (const f of ['index.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.362-Arredondamento-Guia-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.363-Pagamento-Pendente-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json, { flag: 'wx' });
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
