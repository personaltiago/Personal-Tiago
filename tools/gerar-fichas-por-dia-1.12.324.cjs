'use strict';

// Gera o pacote 1.12.324 / 430 (sem assinatura) a partir da referência 1.12.323 / 429.
//
// Pedido (Tiago, chat, 30/11/2026 23:22): "Pode excluir então esse negócio de ABC, deixar só dia da semana e deixar
// tudo certo para seguir a ordem dos dias para o treino." Contexto: no app do aluno, o cartão da tela inicial deve
// mostrar o treino do dia (o de quarta na quarta), pronto para iniciar; se o aluno faltou, ele escolhe outro em
// "Meus treinos".
//
// O que já existia (lido no código, não suposto): fichas com "Organização dos treinos" = "Dia da semana" já
// guardavam o dia de cada treino, e o app do aluno já mostrava "Treino de hoje" com esse treino. O que o Tiago viu
// ("Sua ficha de treino" com o 1º treino) é o modo "Sequência A / B / C", em que o dia é ignorado.
//
// O que muda:
//  professor.html (fora dos blocos)
//   1. A opção "Sequência A / B / C" sai da ficha; o campo "Organização" fica oculto (só existe "Dia da semana").
//   2. Ao carregar os dados, toda ficha passa a "Dia da semana"; treino sem dia válido recebe o dia pela ordem
//      (1º segunda, 2º terça ... 6º sábado, 7º domingo; do 8º em diante fica sem dia). Dia já escolhido não muda.
//      Nenhum treino, exercício ou execução é apagado.
//   3. O seletor de dia aparece sempre ao editar um treino; o rótulo do treino usa o mesmo dia pela ordem.
//   4. A cópia da função que monta a lista de treinos do aluno (prévia do professor) usa o mesmo dia pela ordem.
//  index.html
//   5. ap-student-model: a lista de treinos do aluno usa o dia guardado ou, sem ele, o dia pela ordem — mesmo que a
//      ficha ainda chegue do servidor marcada como sequência (cópia antiga da conta).
//   6. ap-student-ui: o cartão da tela inicial mostra o treino de hoje; em dia sem treino, o próximo
//      ("Próximo treino · Segunda"), e "Iniciar treino" abre esse mesmo treino. "Meus treinos" abre em
//      "Seg–Sex" por padrão (a lista "Treinos A–E" continua disponível para escolher qualquer treino).
//   7. fora dos blocos: "Meus treinos" abre em "Seg–Sex" por padrão (respeita se o aluno escolheu a outra lista).
//
// Uso: node tools/gerar-fichas-por-dia-1.12.324.cjs [pacote-1.12.323.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.324';
const SEQUENCE = 430;
const TITLE = 'Treinos por dia da semana';
const SUMMARY = 'Fichas agora são sempre por dia da semana. O app do aluno abre no treino do dia (ou no próximo), pronto para iniciar; ele ainda pode escolher outro em Meus treinos.';
const NOTES = 'A opção "Sequência A / B / C" saiu das fichas: toda ficha é organizada por dia da semana. '
  + 'Fichas antigas em sequência passam a usar os dias na ordem dos treinos (1º segunda, 2º terça, 3º quarta, e assim por diante); o professor pode mudar o dia de qualquer treino ao editá-lo. Dias já escolhidos não mudam e nenhum treino é apagado.\n\n'
  + 'No app do aluno, o cartão da tela inicial mostra o treino de hoje, pronto para iniciar. Em dia sem treino, mostra o próximo (por exemplo, "Próximo treino · Segunda"). Se o aluno faltou e quer outro treino, escolhe em Meus treinos, que agora abre na visão de segunda a sexta.\n\n'
  + 'Não muda login, Firebase, financeiro, descanso, cronômetros nem notificações. Inclui tudo do 1.12.323 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200, 'resumo: ' + SUMMARY.length);
assert.ok(NOTES.length <= 4000, 'notas: ' + NOTES.length);

function substituirUnico(texto, de, para, descricao) {
  const ocorrencias = texto.split(de).length - 1;
  if (ocorrencias !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${ocorrencias}`);
  return texto.split(de).join(para);
}

// Dia pela ordem: 1º treino segunda (1) ... 6º sábado (6), 7º domingo (0); do 8º em diante, sem dia.
const ORDEM_MIN = '[1,2,3,4,5,6,0]';

function corrigirProfessorHtml(html) {
  html = substituirUnico(html,
    '<label class="field full"><span>Organização dos treinos</span><select id="workoutPlanOrganization"><option value="week">Dia da semana</option><option value="sequence">Sequência A / B / C</option></select></label>',
    '<label class="field full" hidden><span>Organização dos treinos</span><select id="workoutPlanOrganization"><option value="week">Dia da semana</option></select></label>',
    'seletor de organização da ficha');
  html = substituirUnico(html,
    'function load(){try{return normalizeState(',
    'function apWeekdayOrder(value,index){const w=Number(value);if(value!==null&&value!==undefined&&value!==\'\'&&Number.isInteger(w)&&w>=0&&w<=6)return w;return Number.isInteger(index)&&index>=0&&index<7?' + ORDEM_MIN + '[index]:null}\nfunction load(){try{return normalizeState(',
    'função de dia pela ordem (antes de load)');
  html = substituirUnico(html,
    "organization:p.organization==='sequence'?'sequence':'week',archived:p.archived===true,days:(Array.isArray(p.days)?p.days:[]).filter(day=>day&&typeof day==='object').map(day=>({...day,id:String(day.id||id()),name:String(day.name||'Treino'),",
    "organization:'week',archived:p.archived===true,days:(Array.isArray(p.days)?p.days:[]).filter(day=>day&&typeof day==='object').map((day,apDayIndex)=>({...day,id:String(day.id||id()),name:String(day.name||'Treino'),weekday:apWeekdayOrder(day.weekday,apDayIndex),",
    'normalização das fichas');
  html = substituirUnico(html,
    "function workoutDayLabel(plan,day){return plan.organization==='week'&&Number.isInteger(Number(day.weekday))&&Number(day.weekday)>=0&&Number(day.weekday)<=6?longDays[Number(day.weekday)].replace(/^./,c=>c.toUpperCase()):'Treino em sequência'}",
    "function workoutDayLabel(plan,day){const w=apWeekdayOrder(day?.weekday,(plan?.days||[]).indexOf(day));return w===null?'Sem dia definido':longDays[w].replace(/^./,c=>c.toUpperCase())}",
    'rótulo do dia do treino');
  html = substituirUnico(html,
    "document.getElementById('workoutDayWeekday').value=String(day?.weekday??((p.days.length+1)%7));document.getElementById('workoutWeekdayField').hidden=p.organization==='sequence';",
    "document.getElementById('workoutDayWeekday').value=String(day?(apWeekdayOrder(day.weekday,p.days.indexOf(day))??1):((p.days.length+1)%7));document.getElementById('workoutWeekdayField').hidden=false;",
    'editor do treino (seletor de dia sempre visível)');
  html = substituirUnico(html,
    'const output=[];for(const p of area.plans)for(const d of p.days){',
    'const output=[];for(const p of area.plans)for(const [apDayIndex,d] of p.days.entries()){',
    'lista de treinos do aluno (prévia do professor): índice do treino');
  html = substituirUnico(html,
    "weekday:p.organization==='week'?d.weekday:null,",
    'weekday:Number.isInteger(d.weekday)&&d.weekday>=0&&d.weekday<=6?d.weekday:apDayIndex<7?' + ORDEM_MIN + '[apDayIndex]:null,',
    'lista de treinos do aluno (prévia do professor): dia');
  return html;
}

function corrigirIndexHtml(html) {
  html = substituirUnico(html,
    'for(const n of e.plans)for(const e of n.days){const o=e.exercises.map(',
    'for(const n of e.plans)for(const[apDayIndex,e]of n.days.entries()){const o=e.exercises.map(',
    'ap-student-model: índice do treino');
  html = substituirUnico(html,
    'weekday:"week"===n.organization?e.weekday:null,',
    'weekday:Number.isInteger(e.weekday)&&e.weekday>=0&&e.weekday<=6?e.weekday:apDayIndex<7?' + ORDEM_MIN + '[apDayIndex]:null,',
    'ap-student-model: dia');
  html = substituirUnico(html,
    'n=findNextScheduledWorkout(new Date),a=o||t[0],',
    'n=findNextScheduledWorkout(new Date),a=o||n?.workout||t[0],',
    'ap-student-ui: treino do cartão inicial');
  html = substituirUnico(html,
    'el("homeTodayTitle").textContent=o?"Treino de hoje":a?"Sua ficha de treino":"Aguardando seu professor"',
    'el("homeTodayTitle").textContent=o?"Treino de hoje":n?"Próximo treino · "+["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][n.day]:a?"Sua ficha de treino":"Aguardando seu professor"',
    'ap-student-ui: título do cartão inicial');
  html = substituirUnico(html,
    'findNextScheduledWorkout(new Date)?.workout:workoutForDay((new Date).getDay())||r()[0];',
    'findNextScheduledWorkout(new Date)?.workout:workoutForDay((new Date).getDay())||findNextScheduledWorkout(new Date)?.workout||r()[0];',
    'ap-student-ui: botão Iniciar treino');
  html = substituirUnico(html,
    'wsMode=["days","letters"].includes(c)?c:t().area?.plans.some(e=>"week"===e.organization)?"days":"letters",',
    'wsMode="letters"===c?"letters":"days",',
    'ap-student-ui: visão padrão de Meus treinos');
  html = substituirUnico(html,
    'wsMode=saved==="days"?"days":"letters";',
    'wsMode=saved==="letters"?"letters":"days";',
    'openWorkouts: visão padrão de Meus treinos');
  return html;
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return {
    ...base,
    version: VERSION,
    sequence: SEQUENCE,
    notes: NOTES,
    update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: {
      ...base.files,
      'index.html': corrigirIndexHtml(base.files['index.html']),
      'professor.html': corrigirProfessorHtml(base.files['professor.html']),
    },
  };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.324-Treinos-Por-Dia-Para-Revisar.agenda.json'));
  const pkg = gerar(basePath);
  const json = JSON.stringify(pkg);
  fs.writeFileSync(destino, json);
  const crypto = require('node:crypto');
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'));
  console.log('bytes', json.length);
}

module.exports = { gerar, VERSION, SEQUENCE };
