'use strict';
// Sincronização leve do professor (1.12.410). Pedido do Tiago, 22/12/2026: parar de baixar e comparar à toa.
//
// Antes: com o app aberto, a cada 30 s (e a cada teclado aberto, volta ao app ou alteração) o professor baixava a agenda INTEIRA da
// conta e a comparava por completo com a do aparelho, mesmo sem nada novo. Agora ele pergunta primeiro e só baixa se a conta mudou.
//
// Só muda professor.html, nos dois blocos da sincronização:
//   ap-servidor-firebase (ponte): responde "não mudou" sem ler a agenda; a revisão já lida ou enviada fica em memória; ao enviar, não
//   recebe de volta as partes que acabou de mandar; o filtro de excluídos não carimba mais a hora da consulta nos pagamentos guardados
//   (com aluno excluído que tinha pagamento, a cópia da conta parecia nova a cada consulta: sincronizava sem parar, a cada segundo, e
//   quem excluiu recebia um conflito falso, que impedia a exclusão de terminar).
//   ap-teacher-sync-core (núcleo): usa a própria cópia da última sincronização quando a conta não mudou; não refaz a comparação
//   quando nada mudou também neste aparelho; compara direto, sem montar os textos inteiros; quando algo é salvo durante o envio, guarda
//   como base o que o aparelho tinha ao enviar, e não a reunião enviada (pedido do Tiago, 22/12/2026: o que tinha vindo de outro
//   aparelho era apagado da conta e de todos os aparelhos, sem conflito e sem aviso; o defeito já existia na 1.12.409).
// Não muda: reunião das alterações, regra dos conflitos, envio, o que a exclusão de aluno apaga ou guarda, restauração de backup,
// travas e formato dos dados na conta.
// A página do aluno (index.html) não muda: a cópia da ponte que existe lá não atende a agenda do professor.
const assert = require('node:assert/strict');

function trocar(texto, de, para, nome) {
  assert.equal(texto.split(de).length - 1, 1, 'trecho esperado uma única vez: ' + nome);
  return texto.replace(de, () => para);
}

// ---------- Ponte ----------
const PONTE = [
  ['resposta da gravação sem condição',
    `encodeURIComponent(quando):'';
   const r=await pedir(BASE+'/'+caminho(p)+q,{method:'PATCH'`,
    `encodeURIComponent(quando):'?mask.fieldPaths=revision'; // 1.12.410: sem "mask", o Firestore devolve o documento inteiro que acabou de receber
   const r=await pedir(BASE+'/'+caminho(p)+q,{method:'PATCH'`],
  ['leitura da revisão',
    `async function lerRevisao(db,rev,partes){let t='';for(let i=0;i<partes;i++){const d=await db.get('professor/'+TEACHER+'/revisoes/'+rev+'/partes/'+i);if(!d)return null;t+=d.dado}try{return JSON.parse(t)}catch(_){return null}}`,
    `// 1.12.410: uma revisão nunca muda depois de gravada. A última lida ou enviada por esta janela fica em memória e não é baixada outra vez.
let revisaoEmMemoria={rev:'',texto:''};
async function lerRevisao(db,rev,partes){
 let t='';if(rev&&revisaoEmMemoria.rev===rev)t=revisaoEmMemoria.texto;
 else for(let i=0;i<partes;i++){const d=await db.get('professor/'+TEACHER+'/revisoes/'+rev+'/partes/'+i);if(!d)return null;t+=d.dado}
 try{const r=JSON.parse(t);revisaoEmMemoria={rev,texto:t};return r}catch(_){return null}
}`],
  ['filtro dos excluídos',
    ` const r=global.APStudentDeletion.filterIncoming({state:snapshot.agenda,assessments:snapshot.assessments||{clients:[]},tombstones:lista});
 if(!r.dropped.length)return snapshot;
`,
    ` // 1.12.410: o filtro carimbava, nos pagamentos guardados do aluno excluído, a hora em que rodou. Assim a cópia da conta mudava a cada
 // consulta: o aparelho recebia e sincronizava de novo, sem parar, e em quem excluiu virava conflito com a data verdadeira. A data é
 // de quem excluiu; aqui o pagamento recebe só a marca de aluno excluído.
 const SEM_DATA='sem-data',r=global.APStudentDeletion.filterIncoming({state:snapshot.agenda,assessments:snapshot.assessments||{clients:[]},tombstones:lista,now:SEM_DATA});
 if(!r.dropped.length)return snapshot;
 for(const p of r.state.payments||[])if(p?.studentDeletedAt===SEM_DATA)delete p.studentDeletedAt;
`],
  ['consulta',
    `const {lista,n:exclusoesN}=await excluidos(db);
 if((init?.method||'GET').toUpperCase()==='GET'){
  if(!ptr)return resposta({available:false});const record=`,
    `const {lista,n:exclusoesN}=await excluidos(db);
 // Identifica a lista de excluídos usada no filtro: a cópia que o aparelho guarda só vale para a mesma revisão E a mesma lista.
 // Se o navegador não calcular, fica vazia e a consulta vem completa, como antes.
 const exclusoes=await sha256(JSON.stringify(lista)).catch(()=>'');
 if((init?.method||'GET').toUpperCase()==='GET'){
  if(!ptr)return resposta({available:false});
  // 1.12.410: o aparelho diz qual cópia já tem. Se a conta continua nela, com os mesmos excluídos e a evolução dos alunos conferida,
  // responde "não mudou" sem ler a agenda. Qualquer diferença segue o caminho completo, como sempre.
  const pergunta=new URL(url).searchParams;
  if(exclusoes&&pergunta.get('revision')===ptr.revision&&pergunta.get('exclusoes')===exclusoes&&evolucaoConferida(ptr.revision))return resposta({available:true,unchanged:true,revision:ptr.revision,digest:ptr.digest||'',exclusoes,updatedAt:ptr.updatedAt});
  const record=`],
  ['resposta completa da consulta',
    `return resposta({available:true,revision:record.revision,snapshot:outgoing,updatedAt:record.updatedAt});`,
    `return resposta({available:true,revision:record.revision,snapshot:outgoing,updatedAt:record.updatedAt,...(pergunta.get('format')==='2'?{exclusoes}:{})});`],
  ['resposta do envio',
    ` // Guarda a atual e a anterior; apaga a de antes da anterior.
`,
    ` revisaoEmMemoria={rev:revision,texto};
 // Guarda a atual e a anterior; apaga a de antes da anterior.
`],
  ['confirmação do envio',
    `return resposta({saved:true,revision,updatedAt,...(evolucaoPendente?{evolucaoPendente}:{})},201);`,
    `// Sem "exclusoes" quando o filtro tirou alguém do que o aparelho enviou: a próxima consulta dele vem completa e tira também lá.
 return resposta({saved:true,revision,updatedAt,...(body.version===2&&snapshot===body.snapshot?{exclusoes}:{}),...(evolucaoPendente?{evolucaoPendente}:{})},201);`],
  ['marca da evolução',
    `async function atualizarEvolucao(db,snapshot,revision,updatedAt){
 const prefixo=FORMATO_EVOLUCAO+':'+revision+':';
 try{const m=global.localStorage?.getItem(MARCA_EVOLUCAO)||'',idade=Date.now()-Number(m.slice(prefixo.length));if(m.startsWith(prefixo)&&idade>=0&&idade<MARCA_EVOLUCAO_VALIDADE)return {regravados:0,pendentes:0,ja:true}}catch(_){}
`,
    `function evolucaoConferida(revision){const prefixo=FORMATO_EVOLUCAO+':'+revision+':';try{const m=global.localStorage?.getItem(MARCA_EVOLUCAO)||'',idade=Date.now()-Number(m.slice(prefixo.length));return m.startsWith(prefixo)&&idade>=0&&idade<MARCA_EVOLUCAO_VALIDADE}catch(_){return false}}
async function atualizarEvolucao(db,snapshot,revision,updatedAt){
 const prefixo=FORMATO_EVOLUCAO+':'+revision+':';
 if(evolucaoConferida(revision))return {regravados:0,pendentes:0,ja:true};
`],
];

// ---------- Núcleo ----------
const NUCLEO = [
  ['comparação',
    `const a=(e,t)=>r(e)===r(t);`,
    `
// 1.12.410. Compara direto, sem montar os dois textos inteiros. 1 = iguais, 0 = diferentes, -1 = há um valor que não é de JSON
// (undefined, NaN…): aí decide a comparação antiga. Para dados de JSON a resposta é a mesma de antes.
const apFolha=e=>null===e||"string"==typeof e||"boolean"==typeof e||"number"==typeof e&&Number.isFinite(e);
function apDireta(e,o){if(e===t||o===t)return e===o?1:0;const s=!!e&&"object"==typeof e,r=!!o&&"object"==typeof o;if(!s||!r)return(s||apFolha(e))&&(r||apFolha(o))?!s&&!r&&e===o?1:0:-1;const a=Array.isArray(e);if(a!==Array.isArray(o))return 0;if(a){if(e.length!==o.length)return e.length+o.length===1?-1:0;for(let t=0;t<e.length;t++){const n=apDireta(e[t],o[t]);if(1!==n)return n}return 1}const c=Object.keys(e);if(c.length!==Object.keys(o).length)return 0;for(const t of c){if(!Object.hasOwn(o,t))return 0;const n=apDireta(e[t],o[t]);if(1!==n)return n}return 1}
const a=(e,t)=>{const n=apDireta(e,t);return n<0?r(e)===r(t):1===n};`],
  ['reunião com a mesma cópia',
    `merge:function(e,s,r,l=""){c(s),c(r);const u=[],d=[e?.agenda,s?.agenda,r?.agenda],f=e=>n(e?.agenda)?apMarcasSnap({...e,agenda:i(e.agenda,...d)},...d):e;e=f(e),s=f(s),r=f(r);`,
    `merge:function(e,s,r,l=""){c(s),c(r);const u=[],d=[e?.agenda,s?.agenda,r?.agenda],f=e=>n(e?.agenda)?apMarcasSnap({...e,agenda:i(e.agenda,...d)},...d):e;
// 1.12.410: a conta ainda é a própria base (o mesmo objeto). Só este aparelho pode ter mudado e o resultado é o dele, sem conflito.
if(e===r&&e)return{data:o(f(s)),conflicts:u};
e=f(e),s=f(s),r=f(r);`],
  ['leitura do aparelho',
    `async function O(){const t=E();return e.snapshot(t,await k(),function(){try{return!!window.parent.Android&&!window.parent.APWebPlatform}catch(e){return!1}}()||y||c?.snapshot?.appearance?{...a.capture(),profile:t.trainerProfile||{}}:null)}`,
    `
// 1.12.410. Sincronização leve (Tiago, 22/12/2026: parar de baixar e comparar à toa).
// - A base guarda também "exclusoes" (a lista de excluídos com que foi recebida). Com ela, a consulta diz à conta qual cópia este
//   aparelho já tem (apPergunta); se a conta não mudou, volta só "não mudou" e nada é baixado.
// - Antes de usar a base no lugar da cópia da conta, confere a impressão digital (SHA-256) gravada na conta (apConfere). Se não for
//   idêntica, baixa a agenda como sempre.
// - Se a conta não mudou e os dados deste aparelho são, letra por letra, os da última conferência (apChave), não há o que comparar.
//   Cronômetros, rascunhos e perfil deste aparelho não entram, como já não entravam na cópia da conta.
// - Lê primeiro as avaliações e por último a agenda: nada que o professor salve cabe entre a leitura e a comparação.
// - Se algo foi salvo neste aparelho durante o envio, a base guardada é o que ele tinha ao enviar, não a reunião enviada: o que veio de
//   outro aparelho ainda não foi aplicado aqui e, com a reunião como base, a falta dele pareceria exclusão. Essa base vai sem
//   "exclusoes" de propósito: a consulta seguinte vem completa, mesmo se o aplicativo for fechado antes dela.
let apConferido=null;
async function apLer(){const w=await k(),t=E();return{t,w,x:function(){try{return!!window.parent.Android&&!window.parent.APWebPlatform}catch(e){return!1}}()||y||c?.snapshot?.appearance?{...a.capture(),profile:t.trainerProfile||{}}:null}}
const apFoto=x=>e.snapshot(x.t,x.w,x.x);
async function O(){return apFoto(await apLer())}
function apChave(x){const s=({workoutRest:e,lessonTimers:a,workoutDrafts:t,trainerProfile:o,...n})=>JSON.stringify(n),e=s(x.t),a=s(state);return[e,JSON.stringify(x.w),JSON.stringify(x.x),a===e?e:a]}
const apBase=(e,a,t)=>({revision:e,snapshot:a,...t?{exclusoes:t}:{}}),apPergunta=()=>c?.exclusoes&&Array.isArray(c.snapshot?.agenda?.students)&&Array.isArray(c.snapshot.assessments?.clients)?"&revision="+encodeURIComponent(c.revision)+"&exclusoes="+encodeURIComponent(c.exclusoes):"";
async function apConfere(e){try{return/^[a-f0-9]{64}$/.test(e)&&e===[...new Uint8Array(await crypto.subtle.digest("SHA-256",(new TextEncoder).encode(JSON.stringify(c.snapshot))))].map(e=>e.toString(16).padStart(2,"0")).join("")}catch(e){return!1}}
const apTexto=e=>"Agenda vinculada à conta. "+B(e)+(e.appearance?" · visual sincronizado.":". Para copiar também o visual, sincronize no telefone atualizado."),apLembrar=(e,a,t,o)=>{apConferido=a?{revision:e,exclusoes:a,chave:t,texto:o}:null},apNada=(e,x)=>!!apConferido&&apConferido.revision===e.revision&&apConferido.exclusoes===e.exclusoes&&apChave(x).every((e,a)=>e===apConferido.chave[a]);
function apAviso(){const e=document.getElementById("apTeacherSync");e&&"info"===e.dataset.kind&&e.querySelector("p").textContent===apConferido.texto||S(apConferido.texto)}
`],
  ['endereço da consulta',
    `async function _(e,a,t){if(!r()||t!==h)throw`,
    `async function _(e,a,t,q=""){if(!r()||t!==h)throw`],
  ['pergunta na consulta',
    `/api/teacher-agenda?format=2",{method:e,`,
    `/api/teacher-agenda?format=2"+q,{method:e,`],
  ['consulta e leitura',
    `const l=await _("GET",null,n),d=await O();let u;if(l.available){`,
    `let l=await _("GET",null,n,apPergunta()),x=await apLer(),ig=!1;
if(l.unchanged){if(apNada(l,x))return f=null,v=!0,void apAviso();ig=l.revision===c?.revision&&await apConfere(l.digest);l=ig?{available:!0,...apBase(l.revision,c.snapshot,l.exclusoes)}:await _("GET",null,n);x=await apLer()}
const d=apFoto(x);let u;if(l.available){`],
  ['tudo igual',
    `if(f=null,u=t.data,!(e.same(u,d)&&e.same(e.snapshot(state,{clients:[]}).agenda,d.agenda)||j()))return void S("Há dados da conta para receber. Finalize o treino ativo, feche a edição ou volte das avaliações para sincronizar.");if(e.same(u,l.snapshot))return e.same(u,d)&&e.same(e.snapshot(state,{clients:[]}).agenda,d.agenda)?await P({revision:l.revision,snapshot:l.snapshot}):await D(u,{revision:l.revision,snapshot:l.snapshot},n),v=!0,void S("Agenda vinculada à conta. "+B(u)+(u.appearance?" · visual sincronizado.":". Para copiar também o visual, sincronize no telefone atualizado."))}else{`,
    `f=null,u=t.data;const z=e.same(u,d)&&e.same(e.snapshot(state,{clients:[]}).agenda,d.agenda);if(!z&&!j())return void S("Há dados da conta para receber. Finalize o treino ativo, feche a edição ou volte das avaliações para sincronizar.");if(e.same(u,l.snapshot)){const e=apBase(l.revision,l.snapshot,l.exclusoes),a=apTexto(u);if(z){const t=l.exclusoes?apChave(x):null;ig||await P(e),apLembrar(l.revision,l.exclusoes,t,a)}else await D(u,e,n);return v=!0,void S(a)}}else{`],
  ['depois do envio',
    `const h=await O(),y={revision:m.revision,snapshot:u};if(!e.same(h,d)||e.same(u,h)&&e.same(e.snapshot(state,{clients:[]}).agenda,h.agenda))await P(y);else{if(!j())return void S("Agenda enviada. Finalize o treino ativo e feche a edição para receber as mudanças da conta.");await D(u,y,n)}v=!0,S("Agenda vinculada à conta. "+B(u)+(u.appearance?" · visual sincronizado.":". Para copiar também o visual, sincronize no telefone atualizado.")),e.same(h,u)||(g=!0)`,
    `const b=await apLer(),h=apFoto(b),y=apBase(m.revision,u,m.exclusoes),z=e.same(u,h),k=z&&e.same(e.snapshot(state,{clients:[]}).agenda,h.agenda),q=apTexto(u),bs=z||e.same(u,d)?y:apBase(m.revision,d);if(k||!e.same(h,d)){const e=k&&m.exclusoes?apChave(b):null;await P(bs),apLembrar(m.revision,e&&m.exclusoes,e,q)}else{if(!j())return void S("Agenda enviada. Finalize o treino ativo e feche a edição para receber as mudanças da conta.");await D(u,y,n)}v=!0,S(q),z||(g=!0)`],
];

const aplicar = (texto, trocas) => trocas.reduce((t, [nome, de, para]) => trocar(t, de, para, nome), texto);
const ponte = texto => aplicar(texto, PONTE), nucleo = texto => aplicar(texto, NUCLEO);
module.exports = {ponte, nucleo, PONTE, NUCLEO, BLOCOS: {'ap-servidor-firebase': ponte, 'ap-teacher-sync-core': nucleo}};
