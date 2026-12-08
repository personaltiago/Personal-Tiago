'use strict';
// Partes órfãs da cópia da conta do professor (versões antigas da ponte gravavam as partes antes do documento principal;
// uma sincronização interrompida podia deixar partes sem o principal). O app não consegue listá-las (o Firebase só
// permite isso com credencial de administrador), por isso este procedimento roda à mão no Cloud Shell (plano Spark).
// Uso: node firebase/admin/limpar-revisoes-orfas.cjs --projeto agenda-personal-bdb58            → só mostra
//      node firebase/admin/limpar-revisoes-orfas.cjs --projeto agenda-personal-bdb58 --confirmar → apaga
// Só apaga partes sem documento principal e paradas há mais de 10 minutos (nunca uma gravação em andamento).
const {checkProject,TEACHER,PROJECT}=require('./apagar-conta-aluno.cjs');
const ESPERA_MS=10*60*1000;
function candidatas(revisoes,agora=Date.now()){
  return revisoes.filter(r=>!r.principal&&r.partes.length&&r.partes.every(p=>agora-p.atualizadaEm>ESPERA_MS)).map(r=>r.id);
}
async function main(argv){
  const i=argv.indexOf('--projeto');const typed=i>=0?argv[i+1]:'';const confirm=argv.includes('--confirmar');
  const bad=checkProject({typed,credentialProject:process.env.GOOGLE_CLOUD_PROJECT||process.env.GCLOUD_PROJECT||'',emulatorHost:process.env.FIRESTORE_EMULATOR_HOST||''});
  if(bad){console.error(bad);process.exitCode=1;return;}
  const path=require('node:path');const base={paths:[path.resolve(__dirname,'../functions')]};
  const {initializeApp}=require(require.resolve('firebase-admin/app',base));const {getFirestore}=require(require.resolve('firebase-admin/firestore',base));
  const db=getFirestore(initializeApp({projectId:typed}));
  const refs=await db.collection('professor/'+TEACHER+'/revisoes').listDocuments();// inclui as que não têm o principal
  const revisoes=[];
  for(const ref of refs){const principal=(await ref.get()).exists;const ps=await ref.collection('partes').get();
    revisoes.push({id:ref.id,principal,partes:ps.docs.map(d=>({ref:d.ref,atualizadaEm:d.updateTime.toMillis()}))});}
  const alvo=candidatas(revisoes);
  console.log('Projeto '+typed+': '+revisoes.length+' revisões; '+alvo.length+' com partes órfãs paradas.');
  if(!confirm){console.log('Simulação: nada foi apagado. Para apagar, rode de novo com --confirmar.');return;}
  for(const r of revisoes.filter(x=>alvo.includes(x.id)))for(const p of r.partes)await p.ref.delete();
  console.log('Partes órfãs apagadas: '+alvo.length+' revisão(ões).');
}
module.exports={candidatas,ESPERA_MS,PROJECT};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message||e);process.exitCode=1;});
