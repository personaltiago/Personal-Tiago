'use strict';
// Sincronização sem travar (1.12.411). Pedido do Tiago, 23/12/2026: "nós tem que resolver tudo todos os bo que tá dando".
//
// Só muda professor.html, em dois blocos:
//   ap-teacher-sync-core (núcleo da sincronização)
//     1. Tudo o que o professor grava na agenda avisa a sincronização na hora. Antes só avisava quem passava por save() ou por
//        commitWorkoutChange(), ou chamava a sincronização. Medido na 1.12.410 com os formulários reais, 16 ações esperavam a consulta de
//        30 s: aula nova, aula editada, reposição excluída, horários de atendimento (limites e modo), WhatsApp, tipo e local do aluno, Marcar
//        pago, Pix conferido, dados do comprovante apagados, marcar e retirar atraso, cadastro por link aprovado, PDF de treino apagado e
//        endereço de instalação. Cronômetro, descanso e séries em andamento são só deste aparelho e continuam sem avisar.
//        Quem salva e sai do aplicativo em menos de 1 s também: antes a mudança esperava ele voltar. E mudanças seguidas vão juntas, no
//        máximo um envio a cada 15 s, porque cada envio leva a agenda inteira.
//     2. Com um treino ou uma tela de edição aberta, o que foi salvo vai para a conta mesmo que haja algo para receber. Antes esperava o
//        treino terminar. Receber continua esperando: nada é aplicado por cima do que está aberto.
//     3. Campos que o aplicativo preenche sozinho (hora da última mudança, da baixa, do atraso, do arquivamento, do visto) não pedem
//        escolha: vale a hora mais recente. Favoritos, vagas recusadas e comprovantes de dois aparelhos são reunidos.
//     4. O mesmo vencimento quitado nos dois aparelhos, com o mesmo valor, fica com um pagamento valendo. O outro continua guardado como
//        substituído, igual ao botão "Manter este" do Financeiro.
//     5. Envio que a conta aceitou sem o aparelho ficar sabendo (a internet caiu ou o Android fechou o app): na volta o aparelho reconhece
//        a própria cópia. Antes podia pedir uma escolha contra ele mesmo, ou trazer de volta um registro apagado logo depois.
//     6. Quando a escolha é mesmo necessária, a janela diz de quem é, o que mudou e os dois valores, e um aviso conta que a sincronização
//        parou.
//   panel-reference-layout (Painel)
//     7. A etiqueta Presencial/Online das próximas aulas não é mais cortada, nos temas Metal 3D TL e Roxo Deep TL.
// Não muda: a ponte com a conta, o formato dos dados na conta, as regras da conta, backup, exclusão de aluno, travas, cronômetros, descanso,
// alarmes e notificações. index.html, avaliacoes.html e cadastro.html ficam iguais.
const assert = require('node:assert/strict');

function trocar(texto, de, para, nome) {
  assert.equal(texto.split(de).length - 1, 1, 'trecho esperado uma única vez: ' + nome);
  return texto.replace(de, () => para);
}

// ---------- 1ª parte do núcleo: a reunião das alterações ----------
const REUNIAO = [
  ['regras da reunião',
    `e.APTeacherSyncModel=Object.freeze({stable:r,`,
    `// 1.12.411. O que nunca pede escolha ao professor (Tiago, 23/12/2026). Cada caso abaixo parava a sincronização do aparelho até ele escolher.
// - Hora que o próprio aplicativo grava quando algo muda: ninguém escolheu essa hora; vale a mais recente. Data digitada não entra aqui.
// - Lista que é só um conjunto (favoritos, vagas recusadas, pagamentos substituídos): junta o que cada aparelho pôs e tira o que cada um tirou.
// - Comprovantes de Pix: não têm id, mas são um por pagamento. Reunidos pelo pagamento, nenhum aparelho perde a proteção contra Pix repetido.
const AP_HORAS=new Set(["updatedAt","lastPaidAt","overdueMarkedAt","archivedAt","reactivatedAt","loadsUpdatedAt","seenAt","removedAt"]),AP_CONJUNTOS=new Set(["exerciseFavorites","declinedSlots","replaces"]);
const apHora=v=>"string"==typeof v&&/^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(\\.\\d+)?Z$/.test(v)&&Number.isFinite(Date.parse(v)),apNomes=v=>Array.isArray(v)&&v.every(x=>"string"==typeof x)&&new Set(v).size===v.length;
function apSozinho(b,l,c,k){
if(AP_HORAS.has(k)&&apHora(l)&&apHora(c))return Date.parse(l)>Date.parse(c)?l:c;
if(AP_CONJUNTOS.has(k)&&apNomes(l)&&apNomes(c)&&(b===t||apNomes(b)))return[...new Set([...c,...l])].filter(v=>l.includes(v)&&c.includes(v)||b===t||!b.includes(v));
return t}
function apLivro(b,l,c,reunir){
if(!Array.isArray(l)||!Array.isArray(c))return t;
const porPagamento=v=>v===t?t:Array.isArray(v)&&v.every(x=>n(x)&&"string"==typeof x.paymentId&&x.paymentId&&!s.has(x.paymentId))&&new Set(v.map(x=>x.paymentId)).size===v.length?Object.fromEntries(v.map(x=>[x.paymentId,x])):null,B=porPagamento(b),L=porPagamento(l),C=porPagamento(c);
if(!B||!L||!C)return t;
const r=reunir(B,L,C);return[...new Set([...Object.keys(C),...Object.keys(L)])].filter(k=>Object.hasOwn(r,k)).map(k=>r[k])}
e.APTeacherSyncModel=Object.freeze({stable:r,`],
  ['comprovantes reunidos pelo pagamento',
    `return n}if(p(r)&&p(c)&&(p(s)||s===t)){`,
    `return n}if("financeReceiptLedger"===i.at(-1)){const x=apLivro(s,r,c,(b,l,c)=>e(b,l,c,i));if(x!==t)return x}if(p(r)&&p(c)&&(p(s)||s===t)){`],
  ['conflito só quando a escolha é do professor',
    `return m(0,r,c,i)}(void 0===e?t:e,s,r,[]),conflicts:u}}`,
    `const x=apSozinho(s,r,c,i.at(-1));return x===t?m(0,r,c,i):x}(void 0===e?t:e,s,r,[]),conflicts:u}}`]
];

// ---------- O mesmo vencimento pago nos dois aparelhos ----------
// Mexe nos pagamentos (Financeiro): lista separada para poder sair sozinha do pacote, tirando PAGAMENTO de BLOCOS.
const PAGAMENTO = [
  ['pagamento repetido: regra',
    `e.APTeacherSyncModel=Object.freeze({stable:r,`,
    `// 1.12.411. O mesmo vencimento quitado nos dois aparelhos: cada um criou um pagamento e o mês contava em dobro no Financeiro. Se os dois são
// novos (um de cada aparelho), do mesmo aluno, do mesmo vencimento e do mesmo valor, vale um: o que tem comprovante; sem comprovante, o registro
// mais recente, que é o da última baixa do aluno. O outro não é apagado: fica no histórico como substituído, como no botão "Manter este" do
// Financeiro. Valores diferentes ou dois Pix diferentes não são decididos aqui: continuam no aviso "Vencimentos com pagamento repetido".
function apRepetidos(d,b,l,c){
const P=d?.agenda?.payments;if(!Array.isArray(P)||!l||!c)return d;
const ids=x=>new Set((Array.isArray(x?.agenda?.payments)?x.agenda.payments:[]).map(p=>p?.id)),B=ids(b),L=ids(l),C=ids(c),fora=new Set(P.flatMap(p=>Array.isArray(p?.replaces)?p.replaces:[])),G=new Map;
for(const p of P)if(n(p)&&"string"==typeof p.id&&p.studentId&&/^\\d{4}-\\d\\d-\\d\\d$/.test(p.dueDate||"")&&!1!==p.settlesMonthlyFee&&!B.has(p.id)&&!fora.has(p.id)){const k=p.studentId+"|"+p.dueDate;G.has(k)||G.set(k,[]),G.get(k).push(p)}
const valor=p=>e.APBilling?.cents?.(p.amount)??String(p.amount??"").trim(),pix=p=>String(p.receipt?.transactionId||"").trim().toUpperCase(),novo=new Map;
for(const g of G.values()){
if(2!==g.length||!g.some(p=>L.has(p.id)&&!C.has(p.id))||!g.some(p=>C.has(p.id)&&!L.has(p.id))||valor(g[0])!==valor(g[1])||g[0].receipt&&g[1].receipt&&(!pix(g[0])||pix(g[0])!==pix(g[1])))continue;
const[vale,outro]=[...g].sort((x,y)=>!!y.receipt-!!x.receipt||String(y.paidAt||"").localeCompare(String(x.paidAt||""))||(x.id<y.id?-1:1));
novo.set(vale.id,{...vale,replaces:[...new Set([...Array.isArray(vale.replaces)?vale.replaces:[],outro.id])]})}
return novo.size?{...d,agenda:{...d.agenda,payments:P.map(p=>novo.get(p?.id)||p)}}:d}
e.APTeacherSyncModel=Object.freeze({stable:r,`],
  ['pagamento repetido: depois da reunião',
    `return{data:function e(s,r,c,i){if(a(r,c))return o(r);`,
    `return{data:apRepetidos(function e(s,r,c,i){if(a(r,c))return o(r);`],
  ['pagamento repetido: depois da reunião (2)',
    `:x}(void 0===e?t:e,s,r,[]),conflicts:u}}`,
    `:x}(void 0===e?t:e,s,r,[]),e,s,r),conflicts:u}}`]
];

// ---------- 3ª parte do núcleo: a sincronização na página do professor ----------
const NUCLEO = [
  ['funções novas do núcleo',
    `async function P(e){return new Promise((a,t)=>{const o=s.transaction("sync","readwrite"),n=o.objectStore("sync");n.put(e,"base"),n.delete("journal"),o.oncomplete`,
    `// 1.12.411. Tudo o que o professor grava na agenda vai para a conta na hora (Tiago, 23/12/2026). Muitas telas gravam direto no aparelho, sem
// passar por save(), e só chegavam à conta na consulta de 30 s. Aqui a própria gravação avisa, seja de que tela for.
// - Cronômetro da aula, descanso e séries em andamento são só deste aparelho: a gravação deles não avisa (nenhum pedido à conta por série).
// - O que a própria sincronização grava usa apEscrever e não avisa.
const apSoDaqui=["workoutRest","lessonTimers","workoutDrafts"],apGravar="function"==typeof Storage&&localStorage instanceof Storage?Storage.prototype.setItem:null;
let apVisto=null,apMarcado=!1;
const apRetrato=()=>({campos:new Map(Object.keys(state).map(e=>[e,state[e]])),daqui:JSON.stringify(apSoDaqui.map(e=>state[e]??null))}),apAnotar=()=>{apGravar&&(apVisto=apRetrato())},apEscrever=e=>{apGravar?apGravar.call(localStorage,DB_KEY,e):localStorage.setItem(DB_KEY,e)};
function apGravou(n){apMarcado=!1;const e=apVisto,a=apVisto=apRetrato(),t=[...new Set([...e.campos.keys(),...a.campos.keys()])].some(t=>!apSoDaqui.includes(t)&&e.campos.get(t)!==a.campos.get(t));
// Só não avisa quando a única mudança é no que fica neste aparelho. Se nenhum campo foi trocado e nada mudou nele, a tela mudou o registro
// no lugar (ou ainda vai trocar o campo): avisa também. Avisar à toa custa uma consulta curta; não avisar custaria 30 s de espera.
(t||e.daqui===a.daqui)&&apMudou(n)}
// O que foi salvo com o aplicativo na tela vai para a conta mesmo que ele saia da tela em seguida. Antes, o envio marcado para dali a 0,9 s
// encontrava a tela apagada e ficava para quando o professor voltasse. Sem internet nessa hora, vai quando ela voltar. Se o Android encerrar o
// aplicativo antes, vai na próxima abertura, como antes.
// Mudanças seguidas vão juntas: a primeira sai na hora e as outras completam 15 s desde o último envio, ou a saída do aplicativo. Não esperam:
// a consulta de 30 s, "Sincronizar agora" e o que chegou de outro aparelho.
let apFalta=!1,apAuto=!1,apUltimo=0;
const apMudou=(e=document.hidden)=>{e||(apFalta=!0),R()};
function apRelogio(){apAuto=!0,I(),apAuto=!1}
function apJuntar(){const e=apUltimo+15e3-Date.now();return e>0&&e<=15e3&&!document.hidden&&(apFalta=!0,clearTimeout(u),u=setTimeout(apRelogio,e),!0)}
function apVigiar(){if(!apGravar)return;apAnotar();Storage.prototype.setItem=function(e){const a=apGravar.apply(this,arguments);try{e===DB_KEY&&this===localStorage&&!apMarcado&&(apMarcado=!0,setTimeout(apGravou,0,document.hidden))}catch(e){}return a}}
// 1.12.411. Envio aceito pela conta sem o aparelho ficar sabendo: a internet caiu na resposta ou o Android fechou o aplicativo antes de guardar
// a base. Sem saber, o aparelho comparava a conta com uma base velha: um campo mudado de novo pedia escolha contra ele mesmo, e um registro
// apagado depois do envio voltava. Antes de enviar, guarda ("envio") o que este aparelho tinha e a impressão digital do que mandou. Na consulta
// seguinte, se a conta é exatamente o que ele mandou, a base passa a ser o que ele tinha ao enviar, e fica gravada antes de qualquer outro
// envio. Se não der para guardar, ou se outro aparelho já enviou por cima, segue como antes.
const apImpressao=async e=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",e))].map(e=>e.toString(16).padStart(2,"0")).join("");
async function apGuardarEnvio(e,a){try{await z(s,"sync","envio",{snapshot:e,digest:await apImpressao(a)})}catch(e){}}
async function apRetomar(e,a){try{if(!a?.snapshot?.agenda||e.revision===c?.revision||a.digest!==await apImpressao((new TextEncoder).encode(JSON.stringify(e.snapshot))))return!1;return await apGuardarBase(apBase(e.revision,a.snapshot)),!0}catch(e){return!1}}
// Base guardada com algo ainda para receber. Não passa por P(), que dá a sincronização por terminada: o app presencial (#350) deixaria de
// consultar a conta e o que falta receber só chegaria na mudança seguinte de outro aparelho.
async function apGuardarBase(e){await z(s,"sync","base",e),c=e}
// 1.12.411. A janela de escolha diz de quem é, o que mudou e os dois valores, com os nomes das telas. Antes: "Campo do cadastro" e datas técnicas.
const apCampo={name:"Nome",phone:"WhatsApp",studentType:"Tipo de aluno",location:"Local",notes:"Observações",financeEnabled:"Financeiro",monthlyValue:"Mensalidade",startDate:"Data de início",dueDate:"Vencimento",paymentReminderDays:"Lembrar antes do vencimento",paymentOverdue:"Em atraso",overdueDueDate:"Vencimento em atraso",overdueMarkedAt:"Atraso marcado em",archived:"Arquivado",archivedAt:"Arquivado em",archiveReason:"Motivo do arquivamento",archiveDueDate:"Vencimento do arquivamento",lastPaidAt:"Última baixa",photoDataUrl:"Foto",workoutSwapMonths:"Trocar o treino a cada (meses)",date:"Data",time:"Horário",duration:"Duração",type:"Tipo",lead:"Avisar antes",repeat:"Repetição",repeatDays:"Dias da semana",guestName:"Nome na aula experimental",amount:"Valor",amountCents:"Valor",paidAt:"Data do pagamento",method:"Forma de pagamento",settlesMonthlyFee:"Quita a mensalidade",description:"Descrição",goal:"Objetivo",level:"Nível",endDate:"Término",visibility:"Mostrar para o aluno",age:"Idade",sex:"Sexo",weight:"Peso",mass:"Peso",height:"Estatura",currentLevel:"Nível atual",autoArchive:"Arquivar depois do término",weekday:"Dia da semana",muscle:"Grupo muscular",category:"Categoria",sets:"Séries",reps:"Repetições",load:"Carga",rest:"Descanso",technique:"Técnica",video:"Vídeo",observations:"Observação",photos:"Fotos",objective:"Objetivo",nextDate:"Próxima avaliação",effort:"Esforço",note:"Observação",text:"Texto",ordem:"Ordem",brand:"Marca",theme:"Cores",design:"Tema",backgrounds:"Fundos",iconFinish:"Acabamento dos ícones",teacherText:"Tamanho do texto",mascot:"Mascote",petVisible:"Mascote à vista",neck:"Pescoço",shoulder:"Ombro",chest:"Tórax",armLeft:"Braço esquerdo",armRight:"Braço direito",waist:"Cintura",abdomen:"Abdômen",hip:"Quadril",thighLeft:"Coxa esquerda",thighRight:"Coxa direita",calfLeft:"Panturrilha esquerda",calfRight:"Panturrilha direita",triceps:"Dobra tricipital",subscapular:"Dobra subescapular",suprailiac:"Dobra supra-ilíaca",pectoral:"Dobra peitoral",midaxillary:"Dobra axilar média",abdominal:"Dobra abdominal",thigh:"Dobra da coxa"},
apPalavra={presencial:"Presencial",online:"Online",none:"Não repetir",weekly:"Semanal",pix:"Pix",always:"Sempre",period:"Durante o período da ficha",hidden:"Não mostrar",feminino:"Feminino",masculino:"Masculino",agendada:"Agendada",confirmada:"Confirmada",realizada:"Realizada",cancelada:"Cancelada",reposicao:"Reposição",manual:"Pelo professor","payment-overdue":"Mensalidade em atraso"},apSemana=["domingo","segunda","terça","quarta","quinta","sexta","sábado"],
apDia=e=>/^\\d{4}-\\d\\d-\\d\\d$/.test(e)?e.slice(8)+"/"+e.slice(5,7)+"/"+e.slice(0,4):String(e??""),apReais=e=>(e/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function apMostrar(e,a,t){if(t)return"Removido";if(null==a||""===a)return"Não informado";if("boolean"==typeof a)return a?"Sim":"Não";
if(Array.isArray(a))return a.length?"repeatDays"===e?a.map(e=>apSemana[e]||e).join(", "):a.every(e=>"object"!=typeof e)?a.join(", ").slice(0,140):a.length+(1===a.length?" item":" itens"):"Nenhum";
if("object"==typeof a)return a.name||"Alterado";
if("weekday"===e&&apSemana[a])return apSemana[a];if("amountCents"===e&&Number.isFinite(a))return apReais(a);if("duration"===e)return a+" min";if("lead"===e)return 0==a?"No horário":a+" min antes";if("paymentReminderDays"===e)return 0==a?"Somente no dia":a+(1==a?" dia antes":" dias antes");
const o=String(a);if(o.startsWith("data:"))return"Imagem ou arquivo diferente";if(/^\\d{4}-\\d\\d-\\d\\dT/.test(o)&&Number.isFinite(Date.parse(o)))return new Date(o).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
if(("amount"===e||"monthlyValue"===e)&&/^[\\d.,]+$/.test(o))return"R$ "+o;return(Object.hasOwn(apPalavra,o)?apPalavra[o]:apDia(o)).slice(0,140)}
// De quem é a mudança: procura o registro nas cópias (deste aparelho, da conta e da última sincronização).
function apDescrever(e,a){const t=e.path,o=e=>{for(const t of a){let a=t;for(const t of e)if(a=Array.isArray(a)?a.find(e=>e&&(e.id===t||e.paymentId===t)):a&&"object"==typeof a&&Object.hasOwn(a,t)?a[t]:null,null==a)break;if(null!=a)return a}return null},n=e=>o(["agenda","students",e])?.name||"aluno",[r,s,i]=t,c=void 0===i?null:o(t.slice(0,3)),l=(...e)=>e.filter(Boolean).join(" · "),d=t.at(-1);
const u=()=>{if("appearance"===r)return"Visual do aplicativo";if("assessments"===r){const e=o(t.slice(0,3)),a="assessments"===t[3]&&t[4]?o(t.slice(0,5)):null;return l("Avaliação de "+(e?.name||"aluno"),a&&apDia(a.date||a.data?.date))}
switch(s){case"students":return"Cadastro de "+(c?.name||"aluno");case"lessons":return l("Aula de "+(c?.guestName||n(c?.studentId)),apDia(c?.date),"time"===d?"":c?.time);
case"occurrenceStatus":case"dismissedMakeups":{const[e,a]=String(i).split("|"),t=o(["agenda","lessons",e]);return l("Aula de "+(t?.guestName||n(t?.studentId)),apDia(a),t?.time)}
case"payments":return l("Pagamento de "+(c?.studentName||n(c?.studentId)),c?.dueDate&&"vencimento "+apDia(c.dueDate));case"financeReceiptLedger":{const e=o(["agenda","payments",i]);return"Comprovante de "+(e?.studentName||n(e?.studentId))}
case"financeExpenses":return l("Despesa",c?.description);case"workoutPlans":return l(n(c?.studentId),c?.name||"Ficha","days"===t[3]&&t[4]&&o(t.slice(0,5))?.name,"exercises"===t[5]&&t[6]&&o(t.slice(0,7))?.name);
case"workoutExecutions":return l("Treino de "+n(c?.studentId),apDia(c?.date));case"workoutFeedbackRequests":return l("Feedback de "+n(c?.studentId),c?.dayName);case"waitlist":return l("Lista de espera",c?.name);
case"exerciseCatalog":case"exerciseCatalogOverrides":return l("Catálogo de exercícios",c?.name);case"weeklyAvailability":case"availabilityMode":return"Horários de atendimento"}return"Configuração do aplicativo"};
const p="ordem"===d,m=e=>p&&Array.isArray(e)?e.map(e=>o([...t.slice(0,-1),e])?.name).filter(Boolean).join(", ").slice(0,140)||"Ordem diferente":null;
return{onde:u(),campo:"occurrenceStatus"===s?"Situação da aula":t.includes("exercises")&&"notes"===d?"Como fazer":Object.hasOwn(apCampo,d)?apCampo[d]:3===t.length&&c&&"object"==typeof c?"Registro inteiro":"Outro dado",daqui:m(e.local)??apMostrar(d,e.local,e.localRemoved),conta:m(e.remote)??apMostrar(d,e.remote,e.remoteRemoved)}}
const apDescreverTodos=(e,a)=>e.map((e,t)=>{if(t>7)return e;try{return{...e,...apDescrever(e,a)}}catch(a){return e}});
// Avisa uma vez por escolha pendente, quando não há treino nem janela aberta: sem isso o professor só descobria abrindo Mais > Sincronizar.
// O app presencial (#350) não tem a tela Mais e já mostra o aviso dele ("Toque para escolher").
let apAvisado="";
function apAvisarEscolha(){const e=JSON.stringify(f.fields.map(e=>e.path));if(e!==apAvisado&&j()&&!window.APPresencialConta)try{toast("A sincronização parou: dois aparelhos mudaram a mesma informação. Abra Mais, toque em Sincronizar e escolha qual vale.",9e3),apAvisado=e}catch(e){}}
async function P(e){return new Promise((a,t)=>{const o=s.transaction("sync","readwrite"),n=o.objectStore("sync");n.put(e,"base"),n.delete("journal"),n.delete("envio"),o.oncomplete`],
  ['backup restaurado esquece o envio anterior',
    `throw Error("Outra janela está sincronizando a agenda.");const b=await A(s,"sync","base");if(b){`,
    `throw Error("Outra janela está sincronizando a agenda.");await z(s,"sync","envio",void 0);const b=await A(s,"sync","base");if(b){`],
  ['volta atrás sem avisar',
    `localStorage.setItem(DB_KEY,t.before.agendaRaw)),t.before.preferences`,
    `apEscrever(t.before.agendaRaw)),t.before.preferences`],
  ['volta atrás anotada',
    `if(Object.assign(state,n),await z(s,"sync","journal",void 0),j())`,
    `if(Object.assign(state,n),apAnotar(),await z(s,"sync","journal",void 0),j())`],
  ['recebimento sem avisar',
    `localStorage.setItem(DB_KEY,d.agendaRaw);for(const e of Object.keys(state))delete state[e];Object.assign(state,c),renderAll()`,
    `apEscrever(d.agendaRaw);for(const e of Object.keys(state))delete state[e];Object.assign(state,c),apAnotar(),renderAll()`],
  ['consulta lê o envio pendente',
    `const r=await A(s,"sync","journal");r&&await C(r);`,
    `const r=await A(s,"sync","journal"),en=await A(s,"sync","envio");r&&await C(r);`],
  ['consulta reconhece o próprio envio',
    `const d=apFoto(x);let u;if(l.available){`,
    `// Depois de qualquer espera lê de novo: o que foi salvo nesse meio tempo entra na reunião, em vez de ser gravado por cima.
if(en&&l.available){await apRetomar(l,en);x=await apLer()}
const d=apFoto(x);let u;if(l.available){`],
  ['salvou e saiu do aplicativo: envia com a tela apagada',
    `if(document.hidden&&!o)return;clearTimeout(u),u=null,l=!0;const n=h;`,
    `if(document.hidden&&!o&&!apFalta)return;clearTimeout(u),u=null,l=!0;const n=h,au=apAuto&&!o,fa=apFalta;apFalta=!1;`],
  ['salvou e saiu do aplicativo: envia na hora',
    `()=>{document.hidden||R()}`,
    `()=>{document.hidden?apFalta&&I():R()}`],
  ['salvou e saiu do aplicativo: avaliações, lista de espera e feedback',
    `Object.freeze({changed:R,`,
    `Object.freeze({changed:apMudou,`],
  ['mudanças seguidas vão juntas',
    `if(apNada(l,x))return f=null,v=!0,void apAviso();`,
    `if(apNada(l,x))return f=null,v=!0,void apAviso();if(au&&apJuntar())return;`],
  ['mudanças seguidas vão juntas: também com algo salvo durante o envio, ou com um treino aberto e algo esperando para entrar',
    `return v=!0,void S(a)}}else{if(!e.meaningful(d))`,
    `return v=!0,void S(a)}if(au&&(z||!j())&&l.revision===c?.revision&&apJuntar())return}else{if(!e.meaningful(d))`],
  ['mudanças seguidas vão juntas: hora do último envio',
    `const b=await apLer(),h=apFoto(b),y=`,
    `apUltimo=Date.now();const b=await apLer(),h=apFoto(b),y=`],
  ['mudanças seguidas vão juntas: relógio',
    `u=setTimeout(()=>I(),900)`,
    `u=setTimeout(apRelogio,900)`],
  ['escolha descrita',
    `count:t.conflicts.length,fields:t.conflicts},void S(`,
    `count:t.conflicts.length,fields:apDescreverTodos(t.conflicts,[d,l.snapshot,c?.snapshot])},S(`],
  ['escolha avisada',
    `Nenhum registro foi substituído.","conflict");f=null,u=t.data;`,
    `Nenhum registro foi substituído.","conflict"),void apAvisarEscolha();f=null,apAvisado="",u=t.data;`],
  ['com treino ou edição aberta, envia mesmo assim',
    `if(!z&&!j())return void S("Há dados da conta para receber.`,
    `if(!z&&!j()&&e.same(u,l.snapshot))return void S("Há dados da conta para receber.`],
  ['guarda o envio antes de mandar',
    `if((new TextEncoder).encode(JSON.stringify(u)).length>8388608)throw Error(`,
    `const by=(new TextEncoder).encode(JSON.stringify(u));if(by.length>8388608)throw Error(`],
  ['guarda o envio antes de mandar (2)',
    `const m=await _("POST",p,n);`,
    `await apGuardarEnvio(d,by);const m=await _("POST",p,n);`],
  ['base guardada antes de receber',
    `else{if(!j())return void S("Agenda enviada. Finalize o treino ativo e feche a edição para receber as mudanças da conta.");await D(u,y,n)}`,
    `else{await apGuardarBase(bs);if(!j())return void S("Agenda enviada. Finalize o treino ativo e feche a edição para receber as mudanças da conta.");if(!e.same(apFoto(await apLer()),h))return g=!0,void S(q);await D(u,y,n)}`],
  ['algo salvo bem na hora de receber: repete em seguida, sem esperar a consulta de 30 s; e o que não foi por falta de internet continua valendo',
    `catch(e){g=!1,r()&&S(409===e.status?`,
    `catch(e){fa&&(apFalta=!0),g=/^A agenda mudou durante a leitura/.test(e.message),r()&&S(409===e.status?`],
  ['janela de escolha: textos',
    `<p>Os dois aparelhos mudaram os mesmos campos. As demais alterações serão reunidas.</p><p id="apTeacherSyncConflictCount"></p><ul id="apTeacherSyncConflictFields"></ul><button type="button" data-choice="local">Manter minhas alterações nos campos em conflito</button><button type="button" data-choice="remote">Manter as alterações da conta nos campos em conflito</button><button type="button" data-close-sync>Cancelar</button>`,
    `<p>Os dois aparelhos mudaram a mesma informação. Escolha qual vale; todo o resto é reunido sem perguntar.</p><p id="apTeacherSyncConflictCount"></p><ul id="apTeacherSyncConflictFields"></ul><button type="button" data-choice="local">Manter o que está neste aparelho</button><button type="button" data-choice="remote">Manter o que está na conta</button><button type="button" data-close-sync>Decidir depois</button>`],
  ['janela de escolha: quantas',
    `1===f.count?"Um campo precisa dessa escolha. Nada foi apagado.":f.count+" campos precisam dessa escolha. Nada foi apagado.";`,
    `(1===f.count?"":"São "+f.count+" informações, e a escolha vale para todas. ")+"Nada foi apagado. Até você escolher, este aparelho não envia nem recebe mudanças.";`],
  ['janela de escolha: lista',
    `const n={name:"Nome",phone:"WhatsApp",amount:"Valor",monthlyValue:"Mensalidade",dueDate:"Vencimento",photoDataUrl:"Foto",photos:"Fotos",mass:"Peso",ordem:"Ordem",load:"Carga",notes:"Observações"},r=(e,a)=>a?"Removido":null===e||""===e?"Não informado":"string"==typeof e?e.startsWith("data:")?"Imagem ou arquivo diferente":e.slice(0,100):"object"==typeof e?"Registro diferente":String(e);for(const e of(f.fields||[]).slice(0,8)){const a=document.createElement("li"),t=document.createElement("strong"),s=document.createElement("p");t.textContent=n[e.path.at(-1)]||"Campo do cadastro",s.textContent="Neste aparelho: "+r(e.local,e.localRemoved)+" · Na conta: "+r(e.remote,e.remoteRemoved),a.append(t,s),o.appendChild(a)}if(f.count>8){const e=document.createElement("li");e.textContent="E mais "+(f.count-8)+" campos.",o.appendChild(e)}`,
    `const n=(e,a,t)=>{const o=document.createElement("p"),n=document.createElement("strong");o.textContent=a,void 0!==t&&(n.style.display="inline",n.textContent=t,o.append(n)),e.append(o)};for(const e of(f.fields||[]).slice(0,8)){const a=document.createElement("li"),t=document.createElement("strong");t.textContent=e.onde||"Configuração do aplicativo",a.append(t),n(a,e.campo||"Outro dado"),n(a,"Neste aparelho: ",e.daqui??"diferente"),n(a,"Na conta: ",e.conta??"diferente"),o.appendChild(a)}if(f.count>8){const e=document.createElement("li");e.textContent="E mais "+(f.count-8)+(9===f.count?" informação.":" informações."),o.appendChild(e)}`],
  ['a gravação avisa',
    `const x=save;save=function(...e){`,
    `apVigiar();const x=save;save=function(...e){`]
];

// ---------- Painel: próximas aulas ----------
// Duas causas: acima de 380 px só o tema Deep quebrava a linha, e um nome comprido alargava a lista inteira para fora do cartão nos dois temas.
const PAINEL = [
  ['linha da próxima aula encolhe e quebra',
    `.home-upcoming-row{display:flex;align-items:center;`,
    `.home-upcoming-row{display:flex;flex-wrap:wrap;min-width:0;align-items:center;`],
  ['etiqueta alinhada com o texto quando vai para a linha de baixo',
    `.home-upcoming-row .home-status{padding:5px max(6px,calc(18 * var(--home-u)));`,
    `.home-upcoming-row .home-status{margin-left:max(6px,calc(12 * var(--home-u)));padding:5px max(6px,calc(18 * var(--home-u)));`]
];

const aplicar = lista => texto => lista.reduce((s, [nome, de, para]) => trocar(s, de, para, nome), texto);
const BLOCOS = {'ap-teacher-sync-core': aplicar([...REUNIAO, ...PAGAMENTO, ...NUCLEO]), 'panel-reference-layout': aplicar(PAINEL)};
module.exports = {trocar, REUNIAO, PAGAMENTO, NUCLEO, PAINEL, BLOCOS};
