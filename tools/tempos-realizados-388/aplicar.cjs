'use strict';
// Origem dos tempos realizados (1.12.388, PR #331; ordem do Tiago de 18/12/2026 "correção definitiva da origem dos tempos realizados").
// Aplicado por tools/gerar-388.cjs DEPOIS do refinamento. Regra: uma meta prescrita nunca conta como tempo feito sem evidência de
// execução. Os geradores dos PRs (#323, #327, #328, #329, #330) não mudam; as trocas são feitas no pacote, bloco a bloco, e cada
// trecho precisa existir exatamente uma vez no bloco (senão o gerador para).
//
//   T1  APTeacherEvolutionModel.fromTeacher (as duas cópias vivas: ap-progress-sync-source, usada pela página do aluno, e
//       ap-servidor-firebase, usada pelo professor ao publicar a evolução): as séries vindas de performedSets (registradas pelo
//       professor, done !== false) com unidade segundos marcam o registro convertido com measured: true (uma marca por registro:
//       no ramo de performedSets todas as séries são feitas; no ramo antigo, sem performedSets, nenhuma: é a prescrição copiada).
//       targets/units continuam como antes (páginas antigas leem igual). Registro sem série por tempo não ganha nada.
//   T2  APTeacherEvolutionModel.valid aceita measured só como true e só em registro com série por tempo.
//   T3  APEvolutionReport.series: série por tempo só tem segundos com evidência (seriesSeconds do app ou measured do professor);
//       nunca lê a meta (targets) como segundos.
//       Repetições continuam como antes.
//   T4  APEvolutionReport.report: um registro com performedSeconds (tempo real do cardio) mantém esse tempo mesmo que o exercício,
//       com o mesmo id, deixe de ser cardio na ficha (antes: virava a meta "600" ou sumia com "10 min").
//   T5  Último treino do aluno (ap-student-ui, previous): só seriesSeconds ou registro do professor com measured; nunca a meta.
//   T6  Republicação idempotente (ap-servidor-firebase): a sincronização sem mudanças não grava a agenda e, por isso, não
//       republicava a evolução; os registros já publicados no formato antigo ficariam sem a marca até a próxima mudança.
//       Agora, ao consultar a agenda (GET), o aparelho do professor recalcula os documentos usuarios/{uid}/evolucao/atual da
//       revisão atual e regrava só os que mudaram, com gravação condicional (updateTime), sem tocar na agenda, sem regra nova.
//       Marca local por revisão evita repetir; repetir dá o mesmo resultado. publicarEvolucao (POST) continua igual.
const assert = require('node:assert/strict');
const lib = require('../../equipe/canonico/lib.cjs');

function trocaNoBloco(html, bloco, de, para, rotulo) {
  const b = lib.blocos(html).get(bloco);
  assert.ok(b && b.inicio !== undefined, rotulo + ': bloco ' + bloco + ' não encontrado');
  const corpo = html.slice(b.inicio, b.fim), n = corpo.split(de).length - 1;
  assert.equal(n, 1, rotulo + ' (' + bloco + '): trecho esperado ' + n + ' vezes (precisa ser 1): ' + de.slice(0, 120));
  return html.slice(0, b.inicio) + corpo.replace(de, () => para) + html.slice(b.fim);
}

// T1/T2: mesmo texto nas duas cópias do modelo.
const MODELO = [
  ['T1 marca a série feita',
    'e3.push({ round: n4, reps: String(u2), load: t(i3.load), unit: o2 ? "seconds" : "reps" })',
    'e3.push({ round: n4, reps: String(u2), load: t(i3.load), unit: o2 ? "seconds" : "reps", measured: o2 })'],
  // Num registro, ou todas as séries vêm de performedSets (feitas) ou nenhuma (ramo antigo, prescrição): uma marca por registro
  // basta, e só em registro com série por tempo. targets já guarda os segundos feitos nesse caso. (Medido: +2,3% numa sessão típica;
  // a marca por série, seriesSeconds, custava +3,5% e tirava 20 sessões de quem está no limite de 850.000 caracteres.)
  ['T1 marca no registro convertido',
    'done: e3.map(() => true) })',
    'done: e3.map(() => true), ...e3.some((e4) => true === e4.measured) ? { measured: true } : {} })'],
  ['T2 valid confere a marca',
    'e3.units.every((e4) => ["reps", "seconds"].includes(e4)))',
    'e3.units.every((e4) => ["reps", "seconds"].includes(e4)) && (void 0 === e3.measured || true === e3.measured && e3.units.includes("seconds")))']
];

const RELATORIO = [
  ['T3 série por tempo sem segundos feitos fica sem valor',
    "const amount = measured ? actual : /^\\d+$/.test(target) ? Number(target) : null;",
    "// Série por tempo: só tempo feito conta (seriesSeconds do app ou registro do professor com a marca measured, cujos targets são\n      // os segundos feitos). A meta nunca vira segundos feitos (PR #331).\n      const amount = measured ? actual : unit === 'seconds' ? (record.measured === true && record.units?.[index] === 'seconds' && /^\\d+$/.test(target) ? Number(target) : null) : /^\\d+$/.test(target) ? Number(target) : null;"],
  ['T4 tempo real do cardio preservado',
    "const seconds = item.timed ? cardioSeconds(record, sets, session.source === 'teacher') :\n          measured.length ? measured.reduce((sum,set)=>sum+set.amount,0) : null;",
    "// Tempo real do cardio (performedSeconds) continua valendo se o exercício deixou de ser cardio na ficha (PR #331).\n        const performed = Number.isInteger(record.performedSeconds) && record.performedSeconds > 0 && record.performedSeconds <= 86400 ? record.performedSeconds : null;\n        const seconds = item.timed ? cardioSeconds(record, sets, session.source === 'teacher') : performed !== null ? performed :\n          measured.length ? measured.reduce((sum,set)=>sum+set.amount,0) : null;"]
];

const ULTIMO = ['T5 Último treino só com tempo feito',
  "const n = session.source === 'teacher' && record.units?.[i] === 'seconds'\n          ? Number(record.targets?.[i]) : record.seriesSeconds?.[i];",
  "const n = record.seriesSeconds?.[i] ?? (record.measured === true && record.units?.[i] === 'seconds' ? Number(record.targets?.[i]) : undefined); // só tempo feito; meta não (PR #331)"];

const PUBLICAR_ANTES = `async function publicarEvolucao(db,snapshot,revision,updatedAt){
 const model=global.APTeacherEvolutionModel;if(!model?.fromTeacher)return {falhas:["modelo"]};
 const agenda=snapshot.agenda,porUid=new Map(),falhas=[],porAluno=new Map();`;
const PUBLICAR_DEPOIS = `async function publicarEvolucao(db,snapshot,revision,updatedAt){
 const docs=docsEvolucao(snapshot,revision,updatedAt);if(!docs)return {falhas:["modelo"]};
 // Ordem complementar de 18/12 (POST × POST): a gravação era sem condição; um envio antigo que terminasse depois de um mais novo
 // devolvia ao aluno a evolução antiga. Agora usa as mesmas regras da republicação (gravarEvolucoes). Envio superado (o ponteiro
 // já é de outra revisão) não grava nem é falha: a evolução é responsabilidade do envio do ponteiro.
 const r=await gravarEvolucoes(db,docs,revision);
 // Tudo desta revisão conferido e gravado: marca, para a consulta seguinte não reler todos os alunos (mesma marca da republicação).
 if(!r.falhas.length&&!r.superados)try{global.localStorage?.setItem(MARCA_EVOLUCAO,FORMATO_EVOLUCAO+':'+revision+':'+Date.now())}catch(_){}
 return {falhas:r.falhas,superados:r.superados};
}
// Grava a evolução de cada aluno SÓ se ela ainda pertencer à revisão do ponteiro (ordem complementar de 18/12):
// 1) lê os documentos atuais (até 6 em paralelo); 2) relê o ponteiro DEPOIS de todas essas leituras (todo envio grava e confere o
// ponteiro ANTES de publicar a evolução, no 1.12.382 e no 1.12.388: documento lido da revisão X implica ponteiro X ou mais novo);
// 3) se o ponteiro não é desta revisão, não grava (superado); 4) grava cada um com condição: updateTime lido, ou "só se não
// existir"; nunca sem condição. Se a condição falhar (outro aparelho gravou entre a leitura e a gravação), relê o documento e o
// ponteiro e tenta de novo (até 3 vezes); se o ponteiro mudou, para (superado); se não der, falha (o envio informa a pendência e
// a consulta seguinte refaz). A janela entre a releitura do ponteiro e a gravação é coberta pela condição do updateTime.
const EVOLUCAO_PARALELO=6,EVOLUCAO_TENTATIVAS=3;
async function emParalelo(itens,n,f){const out=new Array(itens.length);let i=0;await Promise.all(Array.from({length:Math.min(n,itens.length)},async()=>{while(i<itens.length){const k=i++;out[k]=await f(itens[k],k)}}));return out}
const mesmaEvolucao=(a,d)=>!!a&&a.revision===d.revision&&a.updatedAt===d.updatedAt&&a.studentId===d.studentId&&a.bloqueio===d.bloqueio&&a.json===d.json;
async function lerEvolucao(db,uid){try{return {ok:true,atual:await db.get('usuarios/'+uid+'/evolucao/atual')}}catch(_){return {ok:false}}}
async function revisaoDoPonteiro(db){return (await db.get('professor/'+TEACHER+'/agenda/atual'))?.revision||''}
async function gravarEvolucoes(db,docs,revision){
 const lista=[...docs],res={gravados:0,iguais:0,superados:0,falhas:[]};
 const lidos=await emParalelo(lista,EVOLUCAO_PARALELO,([uid])=>lerEvolucao(db,uid));
 let ponteiro;try{ponteiro=await revisaoDoPonteiro(db)}catch(_){res.falhas=lista.map(([uid])=>uid);return res}
 if(ponteiro!==revision){res.superados=lista.length;return res}
 await emParalelo(lista,EVOLUCAO_PARALELO,async([uid,doc],k)=>{
  let lido=lidos[k];
  for(let t=0;t<EVOLUCAO_TENTATIVAS;t++){
   try{
    if(t){lido=await lerEvolucao(db,uid);if(!lido.ok)continue;if(await revisaoDoPonteiro(db)!==revision){res.superados++;return}}
    if(!lido.ok)continue;
    const atual=lido.atual;
    if(mesmaEvolucao(atual,doc)){res.iguais++;return}
    if(atual&&typeof atual.__updateTime!=='string')break;
    if(await db.gravar('usuarios/'+uid+'/evolucao/atual',doc,atual?atual.__updateTime:null)){res.gravados++;return}
   }catch(_){}
  }
  res.falhas.push(uid);
 });
 return res;
}
// Documentos da evolução de cada aluno com conta (o cálculo que publicarEvolucao sempre fez), sem gravar.
function docsEvolucao(snapshot,revision,updatedAt){
 const model=global.APTeacherEvolutionModel;if(!model?.fromTeacher)return null;
 const agenda=snapshot.agenda,porUid=new Map(),docs=new Map(),porAluno=new Map();`;
const PUBLICAR_FIM_ANTES = `    doc={revision,updatedAt,studentId:student.id,bloqueio:'',json}}}
  try{if(!await db.gravar('usuarios/'+uid+'/evolucao/atual',doc))falhas.push(uid)}catch(_){falhas.push(uid)}
 }
 return {falhas};
}`;
const PUBLICAR_FIM_DEPOIS = `    doc={revision,updatedAt,studentId:student.id,bloqueio:'',json}}}
  docs.set(uid,doc);
 }
 return docs;
}
// PR #331: a sincronização sem mudanças não grava a agenda e não republica a evolução. Ao consultar a agenda, regrava só os
// documentos cujo conteúdo não é o desta revisão, com as regras de gravarEvolucoes (ponteiro relido depois das leituras; gravação
// sempre condicional). Sem gravar a agenda, sem regra nova. Repetir dá o mesmo resultado.
// A marca local (formato:revisão:quando) evita reler todos os alunos a cada consulta (o app consulta a cada 30 s), mas vale só 6 h:
// depois disso a consulta confere de novo e conserta o que uma gravação sem condição (aparelho com versão anterior) tenha deixado.
const FORMATO_EVOLUCAO='2',MARCA_EVOLUCAO='agenda_evolucao_formato_'+TEACHER,MARCA_EVOLUCAO_VALIDADE=6*3600000;
async function atualizarEvolucao(db,snapshot,revision,updatedAt){
 const prefixo=FORMATO_EVOLUCAO+':'+revision+':';
 try{const m=global.localStorage?.getItem(MARCA_EVOLUCAO)||'',idade=Date.now()-Number(m.slice(prefixo.length));if(m.startsWith(prefixo)&&idade>=0&&idade<MARCA_EVOLUCAO_VALIDADE)return {regravados:0,pendentes:0,ja:true}}catch(_){}
 const docs=docsEvolucao(snapshot,revision,updatedAt);if(!docs)return {regravados:0,pendentes:1};
 const r=await gravarEvolucoes(db,docs,revision),pendentes=r.falhas.length+r.superados;
 if(!pendentes)try{global.localStorage?.setItem(MARCA_EVOLUCAO,prefixo+Date.now())}catch(_){}
 return {regravados:r.gravados,pendentes};
}`;
// T7 (auditoria de 18/12, compactação): a evolução publicada não leva o que todo leitor já supõe quando falta. Só três casos,
// conferidos em todos os leitores do 1.12.382 e do 1.12.388 (página do aluno): rounds igual a 1, 2, 3… (os leitores usam índice+1;
// numeração com série pulada continua indo), muscles vazio (nenhum leitor dos registros do professor usa) e bodyWeight null (o único
// leitor filtra por Number.isFinite). O validador das duas versões não exige esses campos. fromTeacher não muda (prévia e leituras
// locais continuam com o registro inteiro). reps e durationKnown ficam: normalize copia reps e "durationKnown ausente" vale "conhecida".
const COMPACTAR_ANTES = "{const w=model.fromTeacher(raw);if(w&&!unique.has";
const COMPACTAR_DEPOIS = "{const w=compactarEvolucao(model.fromTeacher(raw));if(w&&!unique.has";
const COMPACTAR_FUNCAO_ANTES = "// Documentos da evolução de cada aluno com conta (o cálculo que publicarEvolucao sempre fez), sem gravar.\n";
const COMPACTAR_FUNCAO_DEPOIS = "// Registro publicado sem o que os leitores já supõem quando falta (PR #331): rounds 1,2,3…, muscles vazio, bodyWeight null.\n" +
  "function compactarEvolucao(w){if(!w||!Array.isArray(w.exerciseRecords))return w;const c={};for(const k of Object.keys(w))if(!(k==='bodyWeight'&&w[k]===null))c[k]=w[k];\n" +
  " c.exerciseRecords=w.exerciseRecords.map(e=>{const o={};for(const k of Object.keys(e)){if(k==='muscles'&&e[k]==='')continue;if(k==='rounds'&&Array.isArray(e[k])&&e[k].every((r,i)=>r===i+1))continue;o[k]=e[k]}return o});return c}\n" +
  COMPACTAR_FUNCAO_ANTES;
const GET_ANTES = "  return resposta({available:true,revision:record.revision,snapshot:outgoing,updatedAt:record.updatedAt});";
const GET_DEPOIS = "  global.__apEvolucaoFormato=atualizarEvolucao(db,outgoing,record.revision,record.updatedAt).catch(()=>({regravados:0,pendentes:1}));\n" + GET_ANTES;

function servidor(html, rotulo) {
  let h = html;
  for (const [r, de, para] of MODELO) h = trocaNoBloco(h, 'ap-servidor-firebase', de, para, rotulo + ' ' + r);
  h = trocaNoBloco(h, 'ap-servidor-firebase', PUBLICAR_ANTES, PUBLICAR_DEPOIS, rotulo + ' T6 docsEvolucao');
  h = trocaNoBloco(h, 'ap-servidor-firebase', PUBLICAR_FIM_ANTES, PUBLICAR_FIM_DEPOIS, rotulo + ' T6 atualizarEvolucao');
  h = trocaNoBloco(h, 'ap-servidor-firebase', GET_ANTES, GET_DEPOIS, rotulo + ' T6 GET');
  h = trocaNoBloco(h, 'ap-servidor-firebase', COMPACTAR_ANTES, COMPACTAR_DEPOIS, rotulo + ' T7 compactação');
  h = trocaNoBloco(h, 'ap-servidor-firebase', COMPACTAR_FUNCAO_ANTES, COMPACTAR_FUNCAO_DEPOIS, rotulo + ' T7 função');
  return h;
}

function aplicar(files) {
  let ix = files['index.html'], pr = files['professor.html'];
  for (const [r, de, para] of MODELO) ix = trocaNoBloco(ix, 'ap-progress-sync-source', de, para, 'index ' + r);
  for (const [r, de, para] of RELATORIO) ix = trocaNoBloco(ix, 'ap-progress-sync-source', de, para, 'index ' + r);
  ix = trocaNoBloco(ix, 'ap-student-ui', ULTIMO[1], ULTIMO[2], 'index ' + ULTIMO[0]);
  ix = servidor(ix, 'index'); pr = servidor(pr, 'professor');
  // As duas páginas carregam o mesmo bloco da ponte (componente comum): continuam idênticas.
  const bi = lib.blocos(ix).get('ap-servidor-firebase'), bp = lib.blocos(pr).get('ap-servidor-firebase');
  assert.equal(ix.slice(bi.inicio, bi.fim), pr.slice(bp.inicio, bp.fim), 'ap-servidor-firebase diferente entre index e professor');
  return {...files, 'index.html': ix, 'professor.html': pr};
}
module.exports = {aplicar, MODELO, RELATORIO, ULTIMO};
