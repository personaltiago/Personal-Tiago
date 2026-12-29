'use strict';
// Gera o pacote completo 1.12.420/526 (sem assinatura): a REFERÊNCIA 1.12.419/525 com a avaliação da intensidade obrigatória também ao encerrar o treino antes do fim.
// É pacote completo porque o site dos alunos só publica pacote completo. Muda um bloco só: ap-student-finish-control (index.html).
// Uso: node tools/gerar-420.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.420', SEQUENCIA = 526, NOME = 'AgendaPersonal-1.12.420-Avaliar-Treino-Obrigatorio-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.419-Pet-Com-Som-Para-Revisar.agenda.json', versao_efetiva: '1.12.419', sequencia_efetiva: 525};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const PAGINA = 'index.html', BLOCO = 'ap-student-finish-control';
const MOTIVO = 'Finalização do treino do aluno. (1) Encerrar antes do fim passa a exigir a intensidade, como o treino completo já exigia: sem ela, nada é salvo e a janela continua aberta. O comentário continua opcional. Motivo: o servidor de feedback do professor descarta o treino sem intensidade e sem comentário. (2) O aviso de que falta a intensidade passa a aparecer dentro da janela, junto do campo, que fica marcado em vermelho; antes era um aviso na base da tela, desenhado atrás da janela, que o aluno não via. Vale para o treino completo e para o parcial. O registro salvo, o tempo, as séries, a pergunta do treino longo, o descanso, os cronômetros e o prêmio do pet não mudam.';
// [de, para]: cada âncora precisa aparecer exatamente uma vez no bloco da referência.
const EDICOES = [
  // O aviso, junto do campo. O estilo vai no próprio elemento para a mudança caber num bloco só.
  ['<option>Exaustão Máxima</option></select>\n',
   '<option>Exaustão Máxima</option></select>\n   <p id="exFinishIntensityError" role="alert" hidden style="margin:7px 0 0;text-align:left;font-size:15px;font-weight:700;color:#b3261e"></p>\n'],
  ["  document.body.appendChild(element);return element;\n }\n",
   "  document.body.appendChild(element);\n  node('exFinishIntensity').addEventListener('change',()=>faltaIntensidade(false));\n  return element;\n }\n" +
   " // 1.12.420: todo treino encerrado, completo ou parcial, leva a intensidade. Sem ela e sem comentário, ele não aparece nos feedbacks do professor.\n" +
   " function faltaIntensidade(falta){\n" +
   "  const campo=node('exFinishIntensity'),aviso=node('exFinishIntensityError');\n" +
   "  aviso.hidden=!falta;aviso.textContent=falta?'Escolha a intensidade para salvar o treino.':'';\n" +
   "  campo.style.borderColor=campo.style.outlineColor=falta?'#b3261e':'';\n" +
   "  if(falta){campo.setAttribute('aria-invalid','true');campo.setAttribute('aria-describedby','exFinishIntensityError');campo.focus();campo.scrollIntoView?.({block:'center'})}\n" +
   "  else{campo.removeAttribute('aria-invalid');campo.removeAttribute('aria-describedby')}\n" +
   " }\n"],
  ["partial?'Você pode encerrar agora. As séries realizadas serão salvas e o treino ficará registrado como parcial.'",
   "partial?'Avalie a intensidade para encerrar. As séries realizadas serão salvas e o treino ficará registrado como parcial.'"],
  ["node('exFinishIntensityLabel').textContent=partial?'Intensidade do treino (opcional)':'Selecione a intensidade do treino';",
   "node('exFinishIntensityLabel').textContent='Selecione a intensidade do treino';"],
  ["node('exFinishIntensity').value='';node('exFinishIntensity').required=!partial;",
   "node('exFinishIntensity').value='';node('exFinishIntensity').required=true;faltaIntensidade(false);"],
  ["  if(!partial&&!intensity){toast('Selecione a intensidade do treino.');node('exFinishIntensity').focus();return}\n",
   "  if(!intensity){faltaIntensidade(true);return}\n"],
];
const antes = L.blocos(base.files[PAGINA]).get(BLOCO); assert.equal(antes.vezes, 1);
let novo = base.files[PAGINA].slice(antes.inicio, antes.fim);
for (const [de, para] of EDICOES) { assert.equal(novo.split(de).length, 2, 'âncora precisa aparecer uma vez: ' + de.slice(0, 70)); novo = novo.replace(de, () => para); }
const files = {...base.files, [PAGINA]: base.files[PAGINA].slice(0, antes.inicio) + novo + base.files[PAGINA].slice(antes.fim)};
const depois = L.blocos(files[PAGINA]).get(BLOCO); assert.equal(depois.hash, L.sha256(novo));
{ const a = L.blocos(base.files[PAGINA]), b = L.blocos(files[PAGINA]); assert.deepEqual([...b.keys()], [...a.keys()]); for (const [id, q] of a) assert(id === BLOCO || b.get(id).hash === q.hash, 'bloco fora do combinado: ' + id); }
const alteracoes = [{pagina: PAGINA, id: BLOCO, antes: antes.hash, depois: depois.hash, motivo: MOTIVO}];
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Avaliação do treino:\n' +
    '• Para encerrar um treino antes do fim, agora é preciso escolher a intensidade, como já era no treino completo.\n' +
    '• Se faltar, o aviso aparece ao lado do campo.\n' +
    '• O comentário continua opcional.',
  update: {category: 'general', title: 'Avaliar o treino ao encerrar', summary: 'Encerrar o treino antes do fim agora pede a intensidade, e assim todo treino encerrado chega com avaliação ao professor.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 29/12/2026, com uma captura da janela "Encerrar treino antes do fim?" e o campo da intensidade marcado: "Você precisa lançar uma atualização para o aplicativo do aluno atualmente ele pode simplesmente terminar aqui finalizar e pronto só que que eu quero que ele seja obrigado avaliar o treino a potência porque assim às vezes ele treina e não cai feedback para mim eu não sei se ele tá treinando não então quando ele é obrigado a avaliar nem que seja ter que avaliar como faz leve não importa mas aí vai me dar um retorno".',
      aprovado_por: 'Tiago, em 29/12/2026: "pode mesclar, assinar e publicar para os alunos", depois de receber a captura do aviso, os testes e os limites.',
      observacao: 'O aviso dentro da janela vai junto porque, sem ele, o aluno tocaria em "Encerrar e salvar parcial" e não veria motivo para nada acontecer. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados já salvos, Financeiro nem mascotes.',
      gerador: 'tools/gerar-420.cjs sobre a referência 1.12.419/525',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'sobram', LIMITE - Buffer.byteLength(json));
}
