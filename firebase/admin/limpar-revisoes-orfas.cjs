'use strict';
// Partes órfãs da cópia da conta do professor (versões antigas da ponte gravavam as partes antes do documento principal;
// uma sincronização interrompida podia deixar partes sem o principal). O app não consegue listá-las (o Firebase só
// permite isso com credencial de administrador), por isso este procedimento roda à mão no Cloud Shell (plano Spark).
// Uso: node firebase/admin/limpar-revisoes-orfas.cjs --projeto agenda-personal-bdb58            → só mostra
//      node firebase/admin/limpar-revisoes-orfas.cjs --projeto agenda-personal-bdb58 --confirmar --manutencao → apaga
// Execução controlada: --manutencao declara que o app está FECHADO em todos os aparelhos do professor (nenhuma
// sincronização em andamento). Apaga no máximo --maximo N revisões (padrão 20).
// Só apaga partes sem documento principal, paradas há mais de 10 minutos e que o ponteiro não usa. Logo antes de apagar
// cada uma, confere TUDO de novo (principal ainda ausente, mesmas partes com as mesmas datas, ponteiro não aponta).
const {checkProject,TEACHER,PROJECT}=require('./apagar-conta-aluno.cjs');
const ESPERA_MS=10*60*1000;
function candidatas(revisoes,agora=Date.now(),ptr={}){
  return revisoes.filter(r=>!r.principal&&r.partes.length&&r.partes.every(p=>agora-p.atualizadaEm>ESPERA_MS)&&r.id!==ptr.revision&&r.id!==ptr.anterior).map(r=>r.id);
}
// Segunda conferência, logo antes de apagar: nada pode ter mudado desde a lista.
function podeApagar(antes,depois,ptr,agora=Date.now()){
  if(!antes||!depois||depois.principal||antes.id!==depois.id)return false;
  if(ptr&&(ptr.revision===depois.id||ptr.anterior===depois.id))return false;
  const assin=r=>JSON.stringify(r.partes.map(p=>[p.id,p.atualizadaEm]).sort());
  if(assin(antes)!==assin(depois))return false;
  return depois.partes.length>0&&depois.partes.every(p=>agora-p.atualizadaEm>ESPERA_MS);
}
async function main(argv){
  const i=argv.indexOf('--projeto');const typed=i>=0?argv[i+1]:'';const confirm=argv.includes('--confirmar');
  const m=argv.indexOf('--maximo');const maximo=m>=0?Math.max(1,Math.min(200,Number(argv[m+1])||20)):20;
  if(confirm&&!argv.includes('--manutencao')){console.error('Para apagar, feche o app em todos os aparelhos e rode com --confirmar --manutencao.');process.exitCode=1;return;}
  const bad=checkProject({typed,credentialProject:process.env.GOOGLE_CLOUD_PROJECT||process.env.GCLOUD_PROJECT||'',emulatorHost:process.env.FIRESTORE_EMULATOR_HOST||''});
  if(bad){console.error(bad);process.exitCode=1;return;}
  const path=require('node:path');const base={paths:[path.resolve(__dirname,'../functions')]};
  const {initializeApp}=require(require.resolve('firebase-admin/app',base));const {getFirestore}=require(require.resolve('firebase-admin/firestore',base));
  const db=getFirestore(initializeApp({projectId:typed}));
  const col=db.collection('professor/'+TEACHER+'/revisoes');const ptrRef=db.doc('professor/'+TEACHER+'/agenda/atual');
  const ler=async ref=>{const principal=(await ref.get()).exists;const ps=await ref.collection('partes').get();
    return {id:ref.id,ref,principal,partes:ps.docs.map(d=>({id:d.id,ref:d.ref,atualizadaEm:d.updateTime.toMillis()}))};};
  const revisoes=[];for(const ref of await col.listDocuments())revisoes.push(await ler(ref));// inclui as sem principal
  const ptr=(await ptrRef.get()).data()||{};
  const alvo=candidatas(revisoes,Date.now(),ptr).slice(0,maximo);
  console.log('Projeto '+typed+': '+revisoes.length+' revisões; '+alvo.length+' com partes órfãs paradas (máximo '+maximo+').');
  if(!confirm){console.log('Simulação: nada foi apagado. Para apagar: feche o app em todos os aparelhos e rode com --confirmar --manutencao.');return;}
  let apagadas=0,puladas=0;
  for(const id of alvo){
    const antes=revisoes.find(r=>r.id===id),depois=await ler(col.doc(id)),ptr2=(await ptrRef.get()).data()||{};
    if(!podeApagar(antes,depois,ptr2)){puladas++;console.log('Pulada (mudou desde a lista): '+id);continue;}
    for(const p of depois.partes)await p.ref.delete();apagadas++;
  }
  console.log('Partes órfãs apagadas: '+apagadas+' revisão(ões); puladas: '+puladas+'.');
}
module.exports={candidatas,podeApagar,ESPERA_MS,PROJECT};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message||e);process.exitCode=1;});
