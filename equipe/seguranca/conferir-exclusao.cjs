'use strict';
// Conferência individual, sem operações de escrita. Não listar contas ou salvar dados.
const motor = require('../../tools/exclusao-aluno/exclusao-aluno.js');
const {PROJECT,TEACHER,ESPERA_DIAS} = require('../../firebase/admin/apagar-conta-aluno.cjs');
const {createHash} = require('node:crypto');
const ms = value => value?.toMillis?.() ?? Date.parse(value || '');
function validar(uid,project,env){
  if(project!==PROJECT || [env.GCLOUD_PROJECT,env.GOOGLE_CLOUD_PROJECT].some(v=>v && v!==PROJECT)
      || env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST)
    throw Error('Ambiente incompatível');
  if(!/^[A-Za-z0-9]{10,128}$/.test(uid) || uid===TEACHER) throw Error('Login inválido');
}
async function conferir(uid,db,loginExiste,agora=Date.now()){
  validar(uid,PROJECT,{});
  const path='exclusoes/'+uid, m=await db.get(path);
  if(!m || m.professorId!==TEACHER || m.uid!==uid || !motor.validStudentId(m.studentId)
     || !m.geracao || m.etapa!=='concluida') return ['Exclusão não confirmada para este vínculo.'];
  const inicio=ms(m.iniciadaEm),fim=ms(m.concluidaEm);
  if(!(inicio>0 && fim>=inicio && fim<=agora))return ['Datas da exclusão inconsistentes.'];
  const pendencias=[];
  if((await motor.remoteLeftovers(db,uid)).length)pendencias.push('Cadastro ativo, retorno do aluno ou dados remanescentes. Não apagar.');
  for(const id of motor.markerIds(m)){
    if(!motor.validStudentId(id) || (await db.get(motor.excludedPath(TEACHER,id)))?.studentId!==id){
      pendencias.push('Bloqueio de restauração incompleto.');break;
    }
  }
  const sinal=await db.get('exclusoesPublicas/'+createHash('sha256').update(uid).digest('hex'));
  if(!(ms(sinal?.em)>=inicio && ms(sinal?.em)<=fim))pendencias.push('Sinal de limpeza do aparelho não confirmado.');
  if(await loginExiste(uid))pendencias.push(agora-fim<ESPERA_DIAS*86400000?
    'Login ainda no intervalo de espera.':'Revisar login ainda existente após a espera.');
  const final=await db.get(path);
  if(final?.geracao!==m.geracao || final.etapa!==m.etapa || ms(final.concluidaEm)!==fim ||
    final.professorId!==TEACHER || await db.get('usuarios/'+uid))return ['Vínculo ativo ou alterado. Reavaliar sem apagar.'];
  return pendencias;
}
async function main(){
  const fs=require('node:fs'),path=require('node:path');
  const uid=fs.readFileSync(0,'utf8').trim();
  validar(uid,process.argv[2],process.env);
  const base={paths:[path.resolve(__dirname,'../../firebase/functions')]};
  const sdk=name=>require(require.resolve('firebase-admin/'+name,base));
  const app=sdk('app').initializeApp({projectId:PROJECT});
  const firestore=sdk('firestore').getFirestore(app), auth=sdk('auth').getAuth(app);
  const db={
    get:async p=>(await firestore.doc(p).get()).data() || null,
    list:async p=>(await firestore.collection(p).select().limit(1).get()).docs.map(d=>d.id)
  };
  const itens=await conferir(uid,db,async id=>{
    try{await auth.getUser(id);return true}
    catch(e){if(e.code==='auth/user-not-found')return false;throw e}
  });
  console.log(itens.length?itens.join('\n'):'Sem pendência nos caminhos consultados do Firestore e do login.');
  console.log('Conferir à parte dispositivos, revisões, documentos, WhatsApp, exportações e backups.');
  if(itens.length)process.exitCode=2;
}
module.exports={validar,conferir};
if(require.main===module)main().catch(()=>{console.error('Conferência inconclusiva. Verifique ambiente, projeto, acesso e identificação.');process.exitCode=1});
