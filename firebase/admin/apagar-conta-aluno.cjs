'use strict';
// Apaga a CONTA DE LOGIN (Firebase Authentication) de um aluno já excluído definitivamente pelo app.
// Procedimento administrativo, feito à mão pelo Tiago no Cloud Shell do console do Firebase (já entra logado na conta
// dona do projeto). Funciona no plano Spark: não usa Cloud Functions nem nada pago.
//
// Uso (no Cloud Shell, depois de `git clone ... && cd ap && npm ci --prefix firebase/functions`):
//   node firebase/admin/apagar-conta-aluno.cjs <uid>               → só mostra o que faria (nada é apagado)
//   node firebase/admin/apagar-conta-aluno.cjs <uid> --confirmar   → apaga a conta de login
//
// Só apaga se: o marcador exclusoes/{uid} estiver "concluida"; não existir mais usuarios/{uid}; o uid não for o do
// professor. Depois disso, se a pessoa voltar, cria um login novo e o cadastro cai de novo em "Alunos para aprovar".
const TEACHER='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
const PROJECT='agenda-personal-bdb58';

function decide({uid,marker,profileExists,authUser}){
  if(typeof uid!=='string'||!/^[A-Za-z0-9]{10,128}$/.test(uid))return {ok:false,motivo:'uid inválido.'};
  if(uid===TEACHER)return {ok:false,motivo:'Este é o login do professor. Nunca apagar.'};
  if(!marker)return {ok:false,motivo:'Não há exclusão registrada para este aluno. Exclua primeiro pelo app.'};
  if(marker.etapa!=='concluida')return {ok:false,motivo:'A exclusão pelo app ainda não terminou. Abra o app e conclua.'};
  if(marker.professorId!==TEACHER)return {ok:false,motivo:'A exclusão não foi feita pela conta do professor.'};
  if(profileExists)return {ok:false,motivo:'Existe um cadastro novo com este login (o aluno voltou). Não apagar.'};
  if(!authUser)return {ok:false,jaApagada:true,motivo:'A conta de login já não existe. Nada a fazer.'};
  return {ok:true,motivo:'Conta de login pode ser apagada.'};
}

async function main(argv){
  const [uid,flag]=argv;const confirm=flag==='--confirmar';
  const path=require('node:path');
  const admin=require(require.resolve('firebase-admin/app',{paths:[path.resolve(__dirname,'../functions')]}));
  const {getFirestore}=require(require.resolve('firebase-admin/firestore',{paths:[path.resolve(__dirname,'../functions')]}));
  const {getAuth}=require(require.resolve('firebase-admin/auth',{paths:[path.resolve(__dirname,'../functions')]}));
  admin.initializeApp({projectId:process.env.GCLOUD_PROJECT||PROJECT});
  const db=getFirestore(),auth=getAuth();
  const m=await db.doc('exclusoes/'+uid).get();
  const p=await db.doc('usuarios/'+uid).get();
  let u=null;try{u=await auth.getUser(uid);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
  const d=decide({uid,marker:m.exists?m.data():null,profileExists:p.exists,authUser:u});
  console.log(d.motivo);
  if(!d.ok){process.exitCode=d.jaApagada?0:1;return;}
  if(!confirm){console.log('Simulação: nada foi apagado. Para apagar, rode de novo com --confirmar.');return;}
  await auth.deleteUser(uid);
  let still=null;try{still=await auth.getUser(uid);}catch(e){if(e.code!=='auth/user-not-found')throw e;}
  if(still){console.error('A conta ainda aparece. Não foi apagada.');process.exitCode=1;return;}
  console.log('Conta de login apagada e conferida.');
}

module.exports={decide,TEACHER};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message||e);process.exitCode=1;});
