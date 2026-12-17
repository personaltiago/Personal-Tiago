'use strict';
// Massa de dados FICTÍCIA e determinística (semente fixa) para os testes de backup e restauração.
// Nenhum dado real: nomes, CPFs, telefones e imagens são inventados. Os anexos binários são bytes gerados pela semente,
// com cabeçalho de JPEG/PDF/áudio para parecerem arquivos reais; o backup os trata como blobs opacos.
// Uso: const {gerar}=require('./massa-ficticia.cjs'); gerar({alunos:5,semente:1,owner:'...'})
const OWNER_PADRAO='R2EmnDVcvMWt7TjPxOP6DjW1VOn1';

function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
function bytes(r,n,cabecalho=[]){const b=Buffer.alloc(n);for(let i=0;i<n;i++)b[i]=Math.floor(r()*256);Buffer.from(cabecalho).copy(b,0);return b;}
const JPEG=[0xff,0xd8,0xff,0xe0,0,16,0x4a,0x46,0x49,0x46,0];
const PDF=[...Buffer.from('%PDF-1.4\n')];
const OGG=[...Buffer.from('OggS')];
const anexo=(r,n,cab,mime)=>({mime,b64:bytes(r,n,cab).toString('base64')});

const NOMES=['Ana Fictícia','Bruno Exemplo','Carla Simulada','Diego Teste','Elisa Modelo','Fábio Amostra','Gabi Ensaio','Heitor Protótipo','Íris Demonstração','João Ficção 😀'];

function gerar({alunos=5,semente=1,owner=OWNER_PADRAO,fotoBytes=2048,anexoBytes=4096}={}){
  const r=rng(semente),agora=Date.UTC(2026,11,10,12,0,0),dia=86400000;
  const students=[],lessons=[],payments=[],workoutPlans=[],workoutExecutions=[],history=[],clients=[];
  const docs=[],pix=[],pdfs=[];
  for(let i=0;i<alunos;i++){
    const id='st-'+semente+'-'+i,nome=NOMES[i%NOMES.length]+(i>=NOMES.length?' '+i:'');
    const foto=anexo(r,fotoBytes,JPEG,'image/jpeg');
    students.push({id,name:nome,phone:'(69) 9'+String(10000000+i).slice(-8),cpf:'000.000.'+String(100+i).slice(-3)+'-00',
      birth:'1990-01-'+String(1+i%28).padStart(2,'0'),photo:'data:image/jpeg;base64,'+foto.b64,archived:i%7===6,
      monthlyFee:i%5===4?0:150+i,trainingDocuments:[{id:'doc-'+id,name:'Ficha '+nome+'.pdf'}],
      ...(i%3===0?{firebaseUid:'uid-'+id}:{})});
    lessons.push({id:'aula-'+id,studentId:id,weekday:1+i%5,time:'0'+(6+i%3)+':00',
      ...(i%4===1&&i+1<alunos?{studentIds:[id,'st-'+semente+'-'+(i+1)]}:{})});
    payments.push({id:'pg-'+id+'-pago',studentId:id,amount:150+i,dueDate:'2026-12-05',paidAt:'2026-12-04'});
    payments.push({id:'pg-'+id+'-pendente',studentId:id,amount:150+i,dueDate:'2026-12-20'});
    if(i%4===2)payments.push({id:'pg-'+id+'-atrasado',studentId:id,amount:150+i,dueDate:'2026-11-05'});
    workoutPlans.push({id:'ficha-'+id,studentId:id,name:'Treino A',days:[{name:'Dia A',exercises:[
      {name:'Agachamento Livre',sets:4,reps:'10',load:20+i,video:'https://www.youtube.com/watch?v=exemplo'+i},
      {name:'Esteira',cardio:true,minutes:20}]}]});
    workoutExecutions.push({id:'exec-'+id,studentId:id,startedAt:agora-2*dia,finishedAt:agora-2*dia+3600000,
      exerciseRecords:[{name:'Agachamento Livre',loads:[20+i,22+i,24+i]}]});
    history.push({at:agora-dia,text:nome+' · pagamento registrado'});
    clients.push({id:'cli-'+id,agendaStudentId:id,name:nome,evaluations:[{date:'2026-12-01',weight:70+i,fat:18.5,
      measures:{waist:80+i,hip:95+i}}],photos:['data:image/jpeg;base64,'+anexo(r,fotoBytes,JPEG,'image/jpeg').b64]});
    docs.push({id:'doc-'+id,studentId:id,name:'Ficha '+nome+'.pdf',file:anexo(r,anexoBytes,PDF,'application/pdf')});
    pix.push({key:'pix-'+id,studentId:id,amount:150+i,image:anexo(r,anexoBytes,JPEG,'image/jpeg')});
    pdfs.push({id:'rel-'+id,studentId:id,title:'Relatório '+nome,file:anexo(r,anexoBytes,PDF,'application/pdf')});
  }
  const agenda={students,lessons,payments,financeExpenses:[{id:'desp-1',amount:89.9,description:'Material fictício',date:'2026-12-02'}],
    financeReceiptLedger:[{id:'rec-1',paymentId:payments[0]?.id||'',amount:payments[0]?.amount||0}],
    workoutPlans,workoutExecutions,history,trainerProfile:{name:'Professor Fictício',photo:'data:image/jpeg;base64,'+anexo(r,fotoBytes,JPEG,'image/jpeg').b64},
    workoutDrafts:{},workoutRest:null};
  return {
    owner,
    local:{
      agendaPersonalTL_v1:JSON.stringify(agenda),
      'tiago-lima-avaliacoes-v1':JSON.stringify({clients:[]}),
      ['agenda_progress_teacher_v1_'+owner+'_ficha-st-'+semente+'-0']:JSON.stringify({day:0,done:[true,false]}),
      ['agenda_watch_history_v1_'+owner]:JSON.stringify([{token:'t1',owner,at:agora}]),
    },
    // Fora do backup por desenho: marcas locais de exclusão e preferências de outros recursos.
    foraDoBackup:{agendaPersonalExclusoes_v1:JSON.stringify({tombstones:[]}),outra_chave_qualquer:'x'},
    bancos:[
      {name:'tiago-lima-avaliacoes-v1',store:'records',keyPath:null,rows:[{key:'workspace',value:{clients},blobs:[]}]},
      {name:'agendaPersonalWorkoutDocs_v1',store:'documents',keyPath:'id',rows:docs.map(d=>({key:d.id,value:{id:d.id,studentId:d.studentId,name:d.name},blobs:[['blob',d.file]]}))},
      {name:'agendaPersonalPixReceipts_v1',store:'receipts',keyPath:'key',rows:pix.map(p=>({key:p.key,value:{key:p.key,studentId:p.studentId,amount:p.amount},blobs:[['image',p.image]]}))},
      {name:'agenda_personal_relatorios_pdf_v1',store:'pdfs',keyPath:'id',rows:pdfs.map(p=>({key:p.id,value:{id:p.id,studentId:p.studentId,title:p.title},blobs:[['pdf',p.file]]}))},
    ],
    // Sons guardados no aparelho: a tela do backup avisa que ficam fora do arquivo.
    bancosDeSom:[
      {name:'agenda_workout_audio_v1',store:'sons',keyPath:null,rows:[{key:'rest',value:{},blobs:[['audio',anexo(r,anexoBytes,OGG,'audio/ogg')]]}]},
      {name:'agenda_sons_biblioteca_v1',store:'sons',keyPath:null,rows:[{key:'biblioteca-1',value:{},blobs:[['audio',anexo(r,anexoBytes,OGG,'audio/ogg')]]}]},
      {name:'agenda_cardio_sound_v1',store:'sons',keyPath:null,rows:[{key:'cardio',value:{},blobs:[['audio',anexo(r,anexoBytes,OGG,'audio/ogg')]]}]},
    ],
  };
}
module.exports={gerar,OWNER_PADRAO};
