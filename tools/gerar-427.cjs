'use strict';
// Gera o pacote completo 1.12.427/533 (sem assinatura): a REFERÊNCIA 1.12.426/532 com dois blocos novos, só de estilo.
// index.html: ap-pet-recorte-css (tela do pet e "Enquadrar foto"). professor.html: ap-busca-alunos-css (busca e "1 novo"). Uso: node tools/gerar-427.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.427', SEQUENCIA = 533, NOME = 'AgendaPersonal-1.12.427-Ajustes-Visuais-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.426-Pet-Na-Conta-Para-Revisar.agenda.json', versao_efetiva: '1.12.426', sequencia_efetiva: 532};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const NOVOS = [
  ['index.html', 'ap-pet-recorte-css', 'aluno.css', 'Bloco novo, só estilo. Tela do pet: a cor, a casa e a pose em uso ficavam apagadas. Enquadrar foto: com o celular deitado os botões ficavam fora da tela, sem rolagem, e o botão de salvar era ilegível nas cores claras. Pontos, moedas, compras e o recorte da foto não mudam.'],
  ['professor.html', 'ap-busca-alunos-css', 'professor.css', 'Bloco novo, só estilo. A busca mostrava uma caixa com sombra dentro do campo arredondado, e "1 novo" em Feedbacks não se lia no tema claro.']];
const files = {...base.files}, alteracoes = [];
for (const [pagina, id, arquivo, motivo] of NOVOS) {
  const html = base.files[pagina], estilo = fs.readFileSync(path.join(__dirname, 'ajustes-visuais-427', arquivo), 'utf8'), fim = html.match(/<\/body>\s*<\/html>\s*$/), i = fim?.index;
  assert(fim && !html.includes(id) && !/<\/style/i.test(estilo));
  const novo = files[pagina] = html.slice(0, i) + `<style id="${id}">` + estilo + '</style>' + html.slice(i), A = L.blocos(html), B = L.blocos(novo);
  for (const [b, a] of A) if (b !== L.FORA) assert.equal(B.get(b).hash, a.hash, 'bloco fora do combinado: ' + b); assert.equal(B.size, A.size + 1);
  alteracoes.push({pagina, id, antes: null, depois: B.get(id).hash, motivo}, {pagina, id: L.FORA, antes: A.get(L.FORA).hash, depois: B.get(L.FORA).hash, motivo: 'Só a marca do bloco novo, por último no documento.'});
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Ajustes visuais:\n' +
    '• Tela do pet: o que está em uso aparece em destaque, e não mais apagado.\n' +
    '• Enquadrar foto: os botões aparecem com o celular deitado e se leem em qualquer cor.\n' +
    '• Professor: a busca ficou limpa e "1 novo" se lê no tema claro.',
  update: {category: 'general', title: 'Ajustes visuais', summary: 'Na tela do pet, o que está em uso aparece em destaque. Ao enquadrar a foto, os botões aparecem com o celular deitado e se leem em qualquer cor.'},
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
      pedido: 'Tiago, 30/12/2026: "pode mesclar o 443 e terminar os ajustes visuais", depois de ver as imagens de antes e depois: tela do pet, recorte da foto e busca do professor.',
      aprovado_por: 'O Tiago viu as imagens e autorizou terminar os ajustes em rascunho, inclusive na tela do pet; ainda não aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'Só estilo. Os ajustes vão juntos porque foram pedidos juntos e assim o Tiago instala e publica uma vez só. A tela do pet é área protegida: muda só a aparência do que está em uso e das marcações no tema claro.',
      gerador: 'tools/gerar-427.cjs sobre a referência 1.12.426/532',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
