'use strict';

// Gera o pacote 1.12.323 / 429 (sem assinatura) a partir da referência 1.12.322 / 428.
//
// Pedido (Tiago, chat, 30/11/2026): quando a mensalidade de um aluno vence e ele é arquivado por inadimplência, o
// app dele deve mostrar uma tela de bloqueio com a chave Pix (pra copiar) e um botão de WhatsApp pra avisar o
// pagamento, na cor que o próprio aluno escolheu no app; o desbloqueio é sempre manual (sem reativação automática
// ao registrar pagamento); e uma seção nova "Pagamento pendente" em Alunos pra ver e desbloquear.
//
// O que já existia e não precisou mudar (confirmado por leitura direta do código, não suposição):
//  - A tela de bloqueio genérica ("Fale com seu professor...") já existia e já bloqueava qualquer aluno arquivado
//    (area.enabled calculado de student.archived). Não mexe em firebase/firestore.rules nem no site do iPhone/web.
//  - A chave Pix do professor (const PIX_KEY, fixa em professor.html) e o cálculo de valor/vencimento
//    (APBilling.make, componente compartilhado "ap-billing-model") já existiam, usados pela tela de autoatendimento
//    "Pagar agora". Não cria nenhuma configuração nova de Pix/WhatsApp.
//  - Desbloquear (toggleStudentArchive, botão "Reativar aluno" de Arquivados) já existia e já era manual.
//
// O que é novo, em 3 blocos (ver equipe/canonico/alteracoes-autorizadas/1.12.323.json para o detalhe de cada um):
//  1. index.html, bloco "ap-student-model": makeArea() ganha area.paymentBlocked (true só quando archived por
//     mensalidade e o financeiro do aluno está ativo).
//  2. index.html, bloco "ap-student-access": a tela de bloqueio ganha uma segunda aparência (Pix + WhatsApp, cor do
//     aluno) quando area.paymentBlocked; sem mudar a tela genérica nos outros casos.
//  3. professor.html, fora dos blocos: o mesmo campo paymentBlocked em makeArea() (cópia local dessa função); nova
//     categoria "Pagamento pendente" na lista de Alunos (mesmo cartão e botão "Reativar aluno" de sempre, só filtro
//     novo); botão novo em Alunos → Gestão pra abrir essa lista.
//
// Uso: node tools/gerar-pagamento-pendente-1.12.323.cjs [pacote-1.12.322.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.323';
const SEQUENCE = 429;
const TITLE = 'Pagamento pendente: tela de bloqueio com Pix';
const SUMMARY = 'Quando a mensalidade atrasa e o aluno é arquivado por isso, a tela de bloqueio dele agora mostra a chave Pix e um link de WhatsApp pra avisar o pagamento, na cor do próprio app dele.';
const NOTES = 'Alunos arquivados por mensalidade em atraso (payment-overdue/payment-auto) agora veem, no lugar do aviso genérico de suspensão, uma tela com o valor, o vencimento, a chave Pix do professor (com botão de copiar) e um link que abre o WhatsApp já com uma mensagem pronta avisando o pagamento. A cor da tela segue a cor que o próprio aluno escolheu no app.\n\n'
  + 'O desbloqueio continua sempre manual: avisar pelo WhatsApp não libera o acesso sozinho. O professor reativa pelo mesmo botão "Reativar aluno" de sempre, agora também disponível numa seção nova em Alunos → Gestão → "Pagamento pendente", que lista só quem está arquivado por esse motivo.\n\n'
  + 'Não muda nada em login, Firebase, dados de alunos, regras de segurança nem no site do iPhone/web: a tela de bloqueio e o mecanismo de arquivamento já existiam; só a aparência para esse motivo específico de arquivamento é nova.\n\n'
  + 'Inclui tudo do 1.12.322 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200, 'resumo: ' + SUMMARY.length);
assert.ok(NOTES.length <= 4000, 'notas: ' + NOTES.length);

function substituirUnico(texto, de, para, descricao) {
  const ocorrencias = texto.split(de).length - 1;
  if (ocorrencias !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${ocorrencias}`);
  return texto.split(de).join(para);
}

function corrigirIndexHtml(html) {
  html = substituirUnico(
    html,
    'c.billing=APBilling.make(e,t,d.pixKey||""),a(c,l||null),c},assertArea:a,',
    'c.billing=APBilling.make(e,t,d.pixKey||""),c.paymentBlocked=!0!==c.enabled&&!0===t.archived&&["payment-overdue","payment-auto"].includes(t.archiveReason)&&!0===c.billing.enabled,a(c,l||null),c},assertArea:a,',
    'makeArea (index.html, ap-student-model)'
  );
  html = substituirUnico(
    html,
    'function n(){return"student"===e()?.role&&!1===e()?.area?.enabled}function i(){const t=n();let i=document.getElementById("apStudentAccessBlocked");if(t&&!i&&(i=document.createElement("section"),i.id="apStudentAccessBlocked",i.setAttribute("role","dialog"),i.setAttribute("aria-modal","true"),i.setAttribute("aria-labelledby","apStudentAccessTitle"),i.style.cssText="position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:#09080e;color:#f5f0fa;overflow:auto;font-family:Arial,sans-serif",i.innerHTML=\'<div style="width:100%;max-width:380px"><h1 id="apStudentAccessTitle" tabindex="-1" style="font-size:26px;line-height:1.2;margin:0 0 16px;outline:none">Acesso aos treinos suspenso</h1><p style="font-size:16px;line-height:1.6;color:#c3b9ce;margin:0 0 24px">Fale com seu professor para reativar o acesso. Seus registros de treino foram preservados.</p><button type="button" data-access-action="updates" style="display:block;width:100%;min-height:48px;margin:0 0 12px;border:1px solid #6e557f;border-radius:12px;background:#21172a;color:#f5f0fa;font-size:16px">Atualizações do aplicativo</button><button type="button" data-access-action="logout" style="display:block;width:100%;min-height:48px;border:1px solid #6e557f;border-radius:12px;background:transparent;color:#f5f0fa;font-size:16px">Sair da conta</button></div>\',i.querySelector(\'[data-access-action="updates"]\').onclick=()=>window.APaccounts.openUpdates(),i.querySelector(\'[data-access-action="logout"]\').onclick=()=>window.APaccounts.logout(),document.body.appendChild(i)),i&&(i.hidden=!t),i&&(i.style.display=t?"flex":"none"),t&&!o){window.clearWorkoutInlineVideo?.();try{window.Android?.cancelWorkoutRest?.()}catch(e){}window.APstudentUI?.reset(),route("workouts"),i.querySelector("h1").focus({preventScroll:!0})}else!t&&o&&"student"===e()?.role&&route("home");o=t}',
    `function n(){return"student"===e()?.role&&!1===e()?.area?.enabled}
// 1.12.323: quando o bloqueio é por mensalidade em atraso, mostra o Pix e o WhatsApp em vez do aviso genérico.
function moneyAP(c){return null==c?"a combinar":(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function dmyAP(d){const p=String(d||"").split("-");return 3===p.length?p[2]+"/"+p[1]+"/"+p[0]:""}
function waLinkAP(key,msg){let p=String(key||"").replace(/\\D/g,"");if((10===p.length||11===p.length)&&!p.startsWith("55"))p="55"+p;return p?"https://wa.me/"+p+(msg?"?text="+encodeURIComponent(msg):""):""}
function accentAP(){try{const c=("function"==typeof prefs?prefs():{})?.color;if(c&&/^#[0-9a-f]{6}$/i.test(c))return c}catch(_){}return"#138cff"}
let lastAccessKind="";
function i(){
 const t=n(),area=e()?.area,billing=area?.billing,payment=t&&!0===area?.paymentBlocked&&billing;
 let el=document.getElementById("apStudentAccessBlocked");
 if(t&&!el){el=document.createElement("section");el.id="apStudentAccessBlocked";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-labelledby","apStudentAccessTitle");el.style.cssText="position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto;font-family:Arial,sans-serif";document.body.appendChild(el)}
 if(t&&el){
  const accent=payment?accentAP():"",rgb=payment&&"function"==typeof hexRgb?hexRgb(accent):"";
  const kind=payment?"pix:"+accent+":"+billing.pixKey+":"+billing.amountCents+":"+billing.dueDate:"generic";
  if(kind!==lastAccessKind){
   lastAccessKind=kind;
   if(payment){
    el.style.cssText="position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto;font-family:Arial,sans-serif;background:#09080e;color:#f5f0fa";
    el.style.setProperty("--accent",accent);el.style.setProperty("--accent-rgb",rgb);
    const msg="Olá! Realizei o pagamento da minha mensalidade ("+moneyAP(billing.amountCents)+", vencimento "+dmyAP(billing.dueDate)+"). Vou mandar o comprovante aqui.";
    const wa=waLinkAP(billing.pixKey,msg);
    el.innerHTML='<div style="width:100%;max-width:380px"><div style="width:56px;height:56px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;background:rgba(var(--accent-rgb),.16);color:var(--accent)"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div><h1 id="apStudentAccessTitle" tabindex="-1" style="font-size:25px;line-height:1.2;margin:0 0 10px;outline:none;text-align:center;color:var(--accent)">Mensalidade pendente</h1><p style="font-size:15px;line-height:1.55;color:#c3b9ce;margin:0 0 20px;text-align:center">Seu acesso aos treinos fica suspenso até a confirmação do pagamento pelo professor.</p><div style="padding:16px;border-radius:16px;background:rgba(var(--accent-rgb),.12);border:1px solid rgba(var(--accent-rgb),.3);margin-bottom:18px"><strong style="display:block;font-size:28px;color:var(--accent);margin-bottom:6px">'+(billing.pixKey?moneyAP(billing.amountCents):"Valor a confirmar")+'</strong>'+(billing.dueDate?'<p style="margin:0 0 10px;font-size:13px;color:#cfc5d9">Vencimento em '+dmyAP(billing.dueDate)+"</p>":"")+(billing.pixKey?'<p style="margin:0 0 6px;font-size:13px;color:#cfc5d9">Chave Pix</p><p id="apAccessPixKey" style="margin:0 0 12px;font-size:16px;font-weight:650;word-break:break-all;user-select:all">'+billing.pixKey+'</p><button type="button" data-access-action="copy-pix" style="display:block;width:100%;min-height:46px;border:1.5px solid var(--accent);border-radius:11px;background:transparent;color:var(--accent);font-size:15px;font-weight:600">Copiar chave Pix</button><p id="apAccessPixStatus" role="status" style="margin:8px 0 0;font-size:13px;color:#9ad6b4;min-height:1em"></p>':'<p style="margin:0;font-size:13px;color:#cfc5d9">Chave Pix ainda não configurada. Fale com seu professor.</p>')+"</div>"+(wa?'<a href="'+wa+'" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;width:100%;min-height:48px;line-height:48px;margin:0 0 12px;border-radius:12px;background:var(--accent);color:#fff;font-size:16px;font-weight:600;text-decoration:none">Já paguei, avisar no WhatsApp</a>':"")+'<button type="button" data-access-action="updates" style="display:block;width:100%;min-height:48px;margin:0 0 12px;border:1px solid #6e557f;border-radius:12px;background:#21172a;color:#f5f0fa;font-size:16px">Atualizações do aplicativo</button><button type="button" data-access-action="logout" style="display:block;width:100%;min-height:48px;border:1px solid #6e557f;border-radius:12px;background:transparent;color:#f5f0fa;font-size:16px">Sair da conta</button></div>';
    const copyBtn=el.querySelector('[data-access-action="copy-pix"]');
    if(copyBtn)copyBtn.onclick=async()=>{const status=el.querySelector("#apAccessPixStatus");try{if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(billing.pixKey);else{const ta=document.createElement("textarea");ta.value=billing.pixKey;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();const ok=document.execCommand("copy");ta.remove();if(!ok)throw Error("copy")}if(status)status.textContent="Chave Pix copiada."}catch(_){if(status)status.textContent="Toque e segure a chave acima para copiar."}};
   }else{
    el.style.cssText="position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:#09080e;color:#f5f0fa;overflow:auto;font-family:Arial,sans-serif";
    el.innerHTML='<div style="width:100%;max-width:380px"><h1 id="apStudentAccessTitle" tabindex="-1" style="font-size:26px;line-height:1.2;margin:0 0 16px;outline:none">Acesso aos treinos suspenso</h1><p style="font-size:16px;line-height:1.6;color:#c3b9ce;margin:0 0 24px">Fale com seu professor para reativar o acesso. Seus registros de treino foram preservados.</p><button type="button" data-access-action="updates" style="display:block;width:100%;min-height:48px;margin:0 0 12px;border:1px solid #6e557f;border-radius:12px;background:#21172a;color:#f5f0fa;font-size:16px">Atualizações do aplicativo</button><button type="button" data-access-action="logout" style="display:block;width:100%;min-height:48px;border:1px solid #6e557f;border-radius:12px;background:transparent;color:#f5f0fa;font-size:16px">Sair da conta</button></div>';
   }
   el.querySelector('[data-access-action="updates"]').onclick=()=>window.APaccounts.openUpdates();
   el.querySelector('[data-access-action="logout"]').onclick=()=>window.APaccounts.logout();
  }
 }
 if(el){el.hidden=!t;el.style.display=t?"flex":"none"}
 if(t&&!o){window.clearWorkoutInlineVideo?.();try{window.Android?.cancelWorkoutRest?.()}catch(e){}window.APstudentUI?.reset(),route("workouts"),el.querySelector("h1").focus({preventScroll:!0})}else if(!t&&o&&"student"===e()?.role)route("home");
 o=t
}`,
    'tela de bloqueio (index.html, ap-student-access)'
  );
  return html;
}

function corrigirProfessorHtml(html) {
  html = substituirUnico(
    html,
    "  area.billing=APBilling.make(state,student,helpers.pixKey||'');",
    "  area.billing=APBilling.make(state,student,helpers.pixKey||'');\n" +
    "  // 1.12.323: pagamento pendente (cobrança) — tela de bloqueio com Pix só quando o motivo do arquivamento é mensalidade.\n" +
    "  area.paymentBlocked=area.enabled!==true&&student.archived===true&&['payment-overdue','payment-auto'].includes(student.archiveReason)&&area.billing.enabled===true;",
    'makeArea (professor.html)'
  );
  html = substituirUnico(
    html,
    "let studentsPendingView=false;\nlet studentsArchiveView=false;\nlet studentsToolsView=false;",
    "let studentsPendingView=false;\nlet studentsArchiveView=false;\nlet studentsPaymentPendingView=false;\nlet studentsToolsView=false;",
    'flag studentsPaymentPendingView'
  );
  html = substituirUnico(
    html,
    "  studentsToolsView=screen==='students-tools';\n  if(studentsToolsView){studentsPendingView=false;screen='students'}\n  else if(screen==='students-archived'){studentsArchiveView=true;studentsPendingView=false;screen='students'}\n  else if(['students-presencial','students-online'].includes(screen)){studentsArchiveView=false;\n    studentViewType=screen.slice('students-'.length);studentsPendingView=false;\n    try{sessionStorage.setItem('agendaStudentViewType',studentViewType)}catch(e){}\n    screen='students';\n  }else if(screen==='students-unassigned'){studentsArchiveView=false;studentsPendingView=true;screen='students'}\n  else if(screen==='students'){studentsArchiveView=false;studentsPendingView=false}",
    "  studentsToolsView=screen==='students-tools';\n  if(studentsToolsView){studentsPendingView=false;studentsPaymentPendingView=false;screen='students'}\n  else if(screen==='students-archived'){studentsArchiveView=true;studentsPendingView=false;studentsPaymentPendingView=false;screen='students'}\n  else if(screen==='students-payment-pending'){studentsArchiveView=false;studentsPendingView=false;studentsPaymentPendingView=true;screen='students'}\n  else if(['students-presencial','students-online'].includes(screen)){studentsArchiveView=false;\n    studentViewType=screen.slice('students-'.length);studentsPendingView=false;studentsPaymentPendingView=false;\n    try{sessionStorage.setItem('agendaStudentViewType',studentViewType)}catch(e){}\n    screen='students';\n  }else if(screen==='students-unassigned'){studentsArchiveView=false;studentsPendingView=true;studentsPaymentPendingView=false;screen='students'}\n  else if(screen==='students'){studentsArchiveView=false;studentsPendingView=false;studentsPaymentPendingView=false}",
    'showScreen (nova categoria students-payment-pending)'
  );
  html = substituirUnico(
    html,
    "function appPageRoute(){return currentScreen==='students'?(studentsToolsView?'students-tools':studentsArchiveView?'students-archived':studentsPendingView?'students-unassigned':'students-'+studentViewType):currentScreen}",
    "function appPageRoute(){return currentScreen==='students'?(studentsToolsView?'students-tools':studentsArchiveView?'students-archived':studentsPaymentPendingView?'students-payment-pending':studentsPendingView?'students-unassigned':'students-'+studentViewType):currentScreen}",
    'appPageRoute'
  );
  html = substituirUnico(
    html,
    "  const category=studentsArchiveView?state.students.filter(s=>s.archived===true):studentsPendingView?pending:state.students.filter(s=>s.archived!==true&&s.studentType===studentViewType),query=uiSearchText(document.getElementById('studentSearch').value);\n  const visible=category.filter(s=>!query||uiSearchText(s.name+' '+s.phone).includes(query));\n  document.getElementById('studentsTitle').textContent=studentsArchiveView?'Alunos arquivados':studentsPendingView?'Tipo a definir':'Lista de alunos';",
    "  const paymentPending=state.students.filter(s=>s.archived===true&&['payment-overdue','payment-auto'].includes(s.archiveReason));\n  const category=studentsArchiveView?state.students.filter(s=>s.archived===true):studentsPaymentPendingView?paymentPending:studentsPendingView?pending:state.students.filter(s=>s.archived!==true&&s.studentType===studentViewType),query=uiSearchText(document.getElementById('studentSearch').value);\n  const visible=category.filter(s=>!query||uiSearchText(s.name+' '+s.phone).includes(query));\n  document.getElementById('studentsTitle').textContent=studentsArchiveView?'Alunos arquivados':studentsPaymentPendingView?'Pagamento pendente':studentsPendingView?'Tipo a definir':'Lista de alunos';",
    'renderStudents (filtro paymentPending)'
  );
  html = substituirUnico(
    html,
    "  document.querySelectorAll('[data-student-category]').forEach(button=>{const active=!studentsPendingView&&button.dataset.studentCategory===(studentsToolsView?'tools':studentsArchiveView?'archived':studentViewType);button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});\n  const archivedCount=state.students.filter(s=>s.archived===true).length;document.getElementById('studentsArchivedCount').textContent=archivedCount+' '+(archivedCount===1?'aluno':'alunos');",
    "  document.querySelectorAll('[data-student-category]').forEach(button=>{const active=!studentsPendingView&&!studentsPaymentPendingView&&button.dataset.studentCategory===(studentsToolsView?'tools':studentsArchiveView?'archived':studentViewType);button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});\n  const archivedCount=state.students.filter(s=>s.archived===true).length;document.getElementById('studentsArchivedCount').textContent=archivedCount+' '+(archivedCount===1?'aluno':'alunos');\n  const paymentPendingCountEl=document.getElementById('studentsPaymentPendingCount');if(paymentPendingCountEl)paymentPendingCountEl.textContent=paymentPending.length+' '+(paymentPending.length===1?'aluno':'alunos');",
    'renderStudents (contador e destaque do botão)'
  );
  html = substituirUnico(
    html,
    "  const notice=document.getElementById('studentTypeNotice');notice.hidden=studentsArchiveView||!pending.length&&!studentsPendingView;",
    "  const notice=document.getElementById('studentTypeNotice');notice.hidden=studentsArchiveView||studentsPaymentPendingView||!pending.length&&!studentsPendingView;",
    'renderStudents (notice.hidden)'
  );
  html = substituirUnico(
    html,
    "  }).join(''):`<div class=\"empty\"><strong>${query?'Nenhum aluno encontrado.':studentsArchiveView?'Nenhum aluno arquivado.':studentsPendingView?'Todos os alunos já têm um tipo definido.':studentViewType==='online'?'Nenhum aluno online cadastrado.':'Nenhum aluno presencial cadastrado.'}</strong>${query?'Tente outro nome ou número de WhatsApp.':studentsArchiveView?'Os alunos arquivados ficam aqui com suas fichas e histór",
    "  }).join(''):`<div class=\"empty\"><strong>${query?'Nenhum aluno encontrado.':studentsArchiveView?'Nenhum aluno arquivado.':studentsPaymentPendingView?'Nenhum pagamento pendente.':studentsPendingView?'Todos os alunos já têm um tipo definido.':studentViewType==='online'?'Nenhum aluno online cadastrado.':'Nenhum aluno presencial cadastrado.'}</strong>${query?'Tente outro nome ou número de WhatsApp.':studentsPaymentPendingView?'Quando um aluno for arquivado por mensalidade em atraso, ele aparece aqui para você desbloquear depois do pagamento.':studentsArchiveView?'Os alunos arquivados ficam aqui com suas fichas e histór",
    'renderStudents (mensagens de lista vazia)'
  );
  html = substituirUnico(
    html,
    '  <button class="action-tile student-pdf-action" type="button" onclick="chooseWorkoutPdfImport()" aria-label="Importar PDF de treino para aluno">',
    '  <button class="action-tile" type="button" onclick="showScreen(\'students-payment-pending\')" aria-label="Alunos com pagamento pendente">\n' +
    '    <span class="dashboard-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>\n' +
    '    <span><strong>Pagamento pendente</strong><small id="studentsPaymentPendingCount">0 alunos</small></span>\n' +
    '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>\n' +
    '  </button>\n' +
    '  <button class="action-tile student-pdf-action" type="button" onclick="chooseWorkoutPdfImport()" aria-label="Importar PDF de treino para aluno">',
    'botão "Pagamento pendente" em Alunos → Gestão'
  );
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
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.323-Pagamento-Pendente-Para-Revisar.agenda.json'));
  const pkg = gerar(basePath);
  const json = JSON.stringify(pkg);
  fs.writeFileSync(destino, json);
  const crypto = require('node:crypto');
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'));
  console.log('bytes', json.length);
}

module.exports = { gerar, VERSION, SEQUENCE };
