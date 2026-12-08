'use strict';
// Apaga a CONTA DE LOGIN (Firebase Authentication) de um aluno já excluído definitivamente pelo app.
// Procedimento administrativo, feito à mão pelo Tiago no Cloud Shell do console do Firebase. Plano Spark: sem Cloud
// Functions, sem nada pago (o Admin SDK roda no próprio Cloud Shell).
//
// Uso (no Cloud Shell, depois de `git clone ... && cd ap && npm ci --prefix firebase/functions`):
//   node firebase/admin/apagar-conta-aluno.cjs --projeto agenda-personal-bdb58 <uid>               → só mostra (nada apaga)
//   node firebase/admin/apagar-conta-aluno.cjs --projeto agenda-personal-bdb58 <uid> --confirmar   → apaga o login
//
// Segurança:
// - Projeto: precisa ser digitado e bater com o projeto da credencial; emulador recusado (exceto teste demo-*).
// - Corrida com um cadastro novo: numa TRANSAÇÃO, confere que não existe usuarios/{uid} e muda o marcador para
//   'apagando-conta'. Nessa etapa as regras recusam qualquer cadastro novo com este login. Só então apaga o login,
//   confere e devolve o marcador para 'concluida' (com contaApagadaEm). Se parar no meio, rodar de novo termina.
// - Depois disso, se a pessoa voltar, cria um login novo e o cadastro cai em "Alunos para aprovar".
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
// Espera depois da exclusão concluída: dá tempo de o aparelho do aluno, ao voltar a ter internet, ler o marcador e
// limpar o que guardou (sem o login, ele só descobre pelo erro de conta inexistente). --sem-espera ignora.
const ESPERA_DIAS=30;
const PROJECT='agenda-personal-bdb58';

function checkProject({typed,credentialProject,emulatorHost}){
  if(typed!==PROJECT&&!(emulatorHost&&/^demo-/.test(typed||'')))return 'Digite o projeto exato com --projeto '+PROJECT+'.';
  if(credentialProject&&credentialProject!==typed)return 'A credencial é do projeto "'+credentialProject+'", não de "'+typed+'". Nada foi feito.';
  if(emulatorHost&&!/^demo-/.test(typed))return 'FIRESTORE_EMULATOR_HOST está definido: recusado para o projeto real.';
  return '';
}
function decide({uid,marker,profileExists,authUser,agora=Date.now(),semEspera=false}){
  if(typeof uid!=='string'||!/^[A-Za-z0-9]{10,128}$/.test(uid))return {ok:false,motivo:'uid inválido.'};
  if(uid===TEACHER)return {ok:false,motivo:'Este é o login do professor. Nunca apagar.'};
  if(!marker)return {ok:false,motivo:'Não há exclusão registrada para este aluno. Exclua primeiro pelo app.'};
  if(marker.professorId!==TEACHER)return {ok:false,motivo:'A exclusão não foi feita pela conta do professor.'};
  if(!['concluida','apagando-conta'].includes(marker.etapa))return {ok:false,motivo:'A exclusão pelo app ainda não terminou. Abra o app e conclua.'};
  if(profileExists)return {ok:false,motivo:'Existe um cadastro novo com este login (o aluno voltou). Não apagar.'};
  if(marker.etapa==='concluida'&&!semEspera){const v=marker.concluidaEm;const t=v&&typeof v.toDate==='function'?v.toDate().getTime():Date.parse(v||'');
    if(!Number.isFinite(t))return {ok:false,motivo:'Não há data de conclusão no marcador. Use --sem-espera se tiver certeza.'};
    const dias=Math.floor((agora-t)/86400000);if(dias<ESPERA_DIAS)return {ok:false,motivo:'Concluída há '+dias+' dia(s). Espere '+ESPERA_DIAS+' dias (o aparelho do aluno ainda pode precisar do login para limpar) ou use --sem-espera.'};}
  if(!authUser)return {ok:true,jaApagada:true,motivo:'A conta de login já não existe; só falta registrar no marcador.'};
  return {ok:true,motivo:'Conta de login pode ser apagada.'};
}

async function main(argv){
  const i=argv.indexOf('--projeto');const typed=i>=0?argv[i+1]:'';
  const rest=argv.filter((a,k)=>a!=='--confirmar'&&a!=='--projeto'&&k!==i+1);
  const uid=rest.filter(a=>a!=='--sem-espera')[0];const confirm=argv.includes('--confirmar');const semEspera=argv.includes('--sem-espera');
  const path=require('node:path');const base={paths:[path.resolve(__dirname,'../functions')]};
  const {initializeApp}=require(require.resolve('firebase-admin/app',base));
  const {getFirestore,FieldValue}=require(require.resolve('firebase-admin/firestore',base));
  const {getAuth}=require(require.resolve('firebase-admin/auth',base));
  const credentialProject=process.env.GOOGLE_CLOUD_PROJECT||process.env.GCLOUD_PROJECT||'';
  const bad=checkProject({typed,credentialProject,emulatorHost:process.env.FIRESTORE_EMULATOR_HOST||''});
  if(bad){console.error(bad);process.exitCode=1;return;}
  const app=initializeApp({projectId:typed});
  if(app.options.projectId!==typed){console.error('Projeto inicializado diferente do digitado.');process.exitCode=1;return;}
  console.log('Projeto: '+typed);
  const db=getFirestore(app),auth=getAuth(app);
  const markerRef=db.doc('exclusoes/'+uid),userRef=db.doc('usuarios/'+uid);
  let authUser=null;try{authUser=await auth.getUser(uid);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
  // Simulação: só lê.
  if(!confirm){
    const m=await markerRef.get(),p=await userRef.get();
    const d=decide({uid,marker:m.exists?m.data():null,profileExists:p.exists,authUser,semEspera});
    console.log(d.motivo);if(d.ok)console.log('Simulação: nada foi apagado. Para apagar, rode de novo com --confirmar.');
    process.exitCode=d.ok?0:1;return;
  }
  // Trava contra cadastro novo, na mesma transação que confere que ele não existe.
  const d=await db.runTransaction(async tx=>{
    const m=await tx.get(markerRef),p=await tx.get(userRef);
    const r=decide({uid,marker:m.exists?m.data():null,profileExists:p.exists,authUser,semEspera});
    if(r.ok&&m.data().etapa!=='apagando-conta')tx.update(markerRef,{etapa:'apagando-conta'});
    return r;
  });
  console.log(d.motivo);if(!d.ok){process.exitCode=1;return;}
  if(authUser)await auth.deleteUser(uid);
  let still=null;try{still=await auth.getUser(uid);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
  if(still){console.error('A conta ainda aparece. Não foi apagada. O marcador fica em "apagando-conta"; rode de novo.');process.exitCode=1;return;}
  await markerRef.update({etapa:'concluida',contaApagadaEm:FieldValue.serverTimestamp()});
  console.log('Conta de login apagada e conferida.');
}

module.exports={decide,checkProject,TEACHER,PROJECT,ESPERA_DIAS};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message||e);process.exitCode=1;});
