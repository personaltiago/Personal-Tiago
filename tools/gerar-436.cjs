'use strict';
// Gera o pacote completo 1.12.436/542 (sem assinatura): a 1.12.435/541 com as partes de cada músculo no boneco (professor) e no desenho do aluno.
// Troca quatro blocos já existentes, sem bloco novo. Uso: node tools/gerar-436.cjs [--conferir | --para <arquivo>]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.436', SEQUENCIA = 542, NOME = 'AgendaPersonal-1.12.436-Partes-Dos-Musculos-Para-Revisar.agenda.json', ALUNO = 'index.html', PROF = 'professor.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json')), REF = {arquivo: 'AgendaPersonal-1.12.435-Marcar-Musculos-Para-Revisar.agenda.json', versao_efetiva: '1.12.435', sequencia_efetiva: 541};
const base = L.lerJson(path.join(L.RAIZ, REF.arquivo)); assert.equal(L.sha256Bytes(fs.readFileSync(path.join(L.RAIZ, REF.arquivo))), m.pacotes.find(p => p.arquivo === REF.arquivo).sha256);
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const ler = (f, pasta = 'musculos-partes-436') => fs.readFileSync(path.join(__dirname, pasta, f), 'utf8');
const uma = (texto, trecho) => { const i = texto.indexOf(trecho); assert(i >= 0 && texto.indexOf(trecho, i + 1) < 0, 'trecho ausente ou repetido: ' + trecho.slice(0, 80)); return i; };
const trocar = (html, marca, id, antes, depois) => { const a = `<${marca} id="${id}">`, i = uma(html, a) + a.length, f = html.indexOf(`</${marca}>`, i); assert.equal(html.slice(i, f), antes, 'o bloco na referência não é o esperado: ' + id); return html.slice(0, i) + depois + html.slice(f); };
const troca = (html, marca, id, arq) => trocar(html, marca, id, ler(arq, 'musculos-cadastro-435'), ler(arq));
let aluno = base.files[ALUNO], prof = base.files[PROF];
aluno = troca(troca(aluno, 'script', 'ap-musculos-desenho', 'desenho.js'), 'script', 'ap-musculos-corpo', 'corpo.js');
prof = troca(troca(troca(prof, 'script', 'ap-musculos-desenho', 'desenho.js'), 'style', 'ap-musculos-cadastro-css', 'cadastro.css'), 'script', 'ap-musculos-cadastro', 'cadastro.js');

const DESENHO = 'Cada músculo ganha suas partes (três fibras do peito, serrátil fora do oblíquo, três cabeças do quadríceps sem os adutores, sóleo, tibial anterior etc.) nas duas figuras. Marca da 1.12.435 continua valendo. O desenho automático muda só onde estava errado: oblíquo e abdômen sem o serrátil (e com o oblíquo visto também de costas), quadríceps sem os adutores, lombar sem o oblíquo, panturrilha com o sóleo.';
const MOTIVOS = {
  [ALUNO]: {'ap-musculos-desenho': DESENHO, 'ap-musculos-corpo': 'A aba Músculos mostra só as partes marcadas pelo professor e diz quais são. Sem marca, o texto é o mesmo da 1.12.435.'},
  [PROF]: {'ap-musculos-desenho': 'O mesmo texto do index.html. ' + DESENHO, 'ap-musculos-cadastro-css': 'Um lado do corpo por vez, maior, para o dedo acertar as partes pequenas; botões das partes.',
    'ap-musculos-cadastro': 'O toque marca uma parte de cada vez; "Inteiro" marca o músculo todo. O boneco abre sozinho também nos exercícios que já existem. Sem toque, nada é gravado.'}};
const alteracoes = [];
for (const [pagina, novo] of [[ALUNO, aluno], [PROF, prof]]) {
  const A = L.blocos(base.files[pagina]), B = L.blocos(novo), mudou = [...B].filter(([id, b]) => A.get(id)?.hash !== b.hash).map(([id]) => id);
  for (const id of A.keys()) assert(B.has(id), 'bloco perdido: ' + id);
  assert.deepEqual([...mudou].sort(), Object.keys(MOTIVOS[pagina]).sort(), 'mudou algo fora do combinado em ' + pagina);
  for (const id of Object.keys(MOTIVOS[pagina])) alteracoes.push({pagina, id, antes: A.get(id)?.hash ?? null, depois: B.get(id).hash, motivo: MOTIVOS[pagina][id]});
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Partes dos músculos:\n• No cadastro do exercício, cada toque no corpo marca uma parte do músculo: as três fibras do peito, serrátil, vastos, tibial e outras.\n• O botão Inteiro marca o músculo todo.\n• O corpo aparece aberto e maior, também nos exercícios que já existem.\n• O aluno vê só as partes marcadas.',
  update: {category: 'general', title: 'Partes dos músculos', summary: 'No cadastro do exercício, marque cada parte do músculo no corpo. O aluno vê só o que foi marcado.'},
  files: {...base.files, [ALUNO]: aluno, [PROF]: prof}};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  const para = process.argv.indexOf('--para');
  if (para > 0) fs.writeFileSync(path.resolve(process.argv[para + 1]), json);
  else if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 01/01/2027: "eu marco oblíquo e aí pega até o Serrat então tem que ter como dar uns cliques mais específicos", "o peito ele é dividido em três fibras então cria poderia escolher as fibras" e "Parte da frente da panturrilha não tem músculo ali não tem como marcar".',
      aprovado_por: 'Tiago, 01/01/2027: "Agora sim pode montar" e, depois das telas, "Pode", à pergunta "Posso mesclar e assinar a 1.12.436, junto com o registro da 1.12.435, e te mandar o link para instalar no seu celular?". Publicar no site dos alunos ficou para depois do teste dele, com nova autorização.',
      observacao: 'Pacote completo, e não correção por área, porque a aba Músculos é do site do aluno, que só publica pacote completo.',
      gerador: 'tools/gerar-436.cjs sobre a referência 1.12.435/541',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
