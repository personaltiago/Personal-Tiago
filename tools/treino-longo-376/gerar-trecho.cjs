'use strict';
// Aplica ao texto do bloco ap-student-finish-control (referência 1.12.375) as edições da pergunta do treino longo.
// Cada âncora precisa aparecer exatamente uma vez; qualquer diferença no bloco de origem interrompe a geração.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const PERGUNTA = fs.readFileSync(path.join(__dirname, 'pergunta.js'), 'utf8').replace(/\n*$/, '\n');
const EDICOES = [
  // 1. Funções da pergunta, logo depois de modal().
  [" function open(){\n  if(saving||!account())return;",
   PERGUNTA + " function open(){\n  if(saving||!account())return;"],
  // 2. Fechar a finalização também fecha a pergunta e esquece a resposta.
  [" function cancel(){if(saving)return;review=null;if(node('exFinishModal'))node('exFinishModal').hidden=true}",
   " function cancel(){if(saving)return;review=null;tempoInformado=null;fecharPergunta();if(node('exFinishModal'))node('exFinishModal').hidden=true}"],
  // 3. Enquanto a pergunta está aberta, o botão Concluir não salva.
  ["  if(saving||!review||node('exFinishModal')?.hidden!==false||!account())return;",
   "  if(saving||perguntando||!review||node('exFinishModal')?.hidden!==false||!account())return;"],
  // 4. Antes de salvar: mais de 2 horas sem resposta para esta execução → pergunta; a resposta volta para confirmFinish.
  ["  if(!partial&&!intensity){toast('Selecione a intensidade do treino.');node('exFinishIntensity').focus();return}\n  saving=true;",
   "  if(!partial&&!intensity){toast('Selecione a intensidade do treino.');node('exFinishIntensity').focus();return}\n" +
   "  const aberto=Math.max(Date.now(),session.startedAt)-session.startedAt;\n" +
   "  if(aberto>LONGO_MS&&tempoInformado?.startedAt!==session.startedAt){\n" +
   "   const pedido=review;tempoInformado=null;\n" +
   "   perguntando=perguntarTempo(aberto).then(resposta=>{perguntando=null;if(resposta===null||review!==pedido)return;tempoInformado={startedAt:session.startedAt,ms:resposta==='real'?null:resposta};confirmFinish()});\n" +
   "   return;\n" +
   "  }\n" +
   "  saving=true;"],
  // 5. Tempo salvo: o informado (nunca maior que o tempo aberto); o início salvo passa a ser fim − tempo informado.
  ["   const now=Math.max(Date.now(),session.startedAt);\n   const cardio=",
   "   const now=Math.max(Date.now(),session.startedAt);\n" +
   "   const informado=tempoInformado?.startedAt===session.startedAt&&Number.isFinite(tempoInformado.ms)?Math.min(tempoInformado.ms,now-session.startedAt):null;tempoInformado=null;\n" +
   "   const corrigido=informado!==null&&informado<now-session.startedAt?{startedAt:now-informado,durationMs:informado,openedAt:session.startedAt,durationCorrected:true}:{};\n" +
   "   const cardio="],
  ["exerciseRecords:records};\n   delete record.workoutAudioCue;",
   "exerciseRecords:records,...corrigido};\n   delete record.workoutAudioCue;"],
];
function aplicar(antes) {
  let texto = antes;
  for (const [de, para] of EDICOES) {
    assert.equal(texto.split(de).length, 2, 'âncora precisa aparecer uma vez: ' + de.slice(0, 70));
    texto = texto.replace(de, () => para);
  }
  return texto;
}
module.exports = { aplicar, EDICOES };
