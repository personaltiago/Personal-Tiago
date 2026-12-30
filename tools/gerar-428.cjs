'use strict';
// Gera o pacote completo 1.12.428/534 (sem assinatura): a REFERÊNCIA 1.12.427/533 com a aba Músculos do aluno mostrando o corpo com o músculo do exercício.
// Só index.html ganha dois blocos no fim (ap-musculos-corpo-css e ap-musculos-corpo). Uso: node tools/gerar-428.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.428', SEQUENCIA = 534, NOME = 'AgendaPersonal-1.12.428-Musculos-No-Corpo-Para-Revisar.agenda.json', PAGINA = 'index.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.427-Ajustes-Visuais-Para-Revisar.agenda.json', versao_efetiva: '1.12.427', sequencia_efetiva: 533};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const ler = f => fs.readFileSync(path.join(__dirname, 'musculos-corpo-428', f), 'utf8'), css = ler('bloco.css'), js = ler('bloco.js');
assert(!/<\/style/i.test(css) && !/<\/script/i.test(js));
const html = base.files[PAGINA], fim = html.match(/<\/body>\s*<\/html>\s*$/); assert(fim && !html.includes('ap-musculos-corpo'));
const novo = html.slice(0, fim.index) + `<style id="ap-musculos-corpo-css">${css}</style><script id="ap-musculos-corpo">${js}</script>` + html.slice(fim.index);
const A = L.blocos(html), B = L.blocos(novo); assert.equal(B.size, A.size + 2);
for (const [b, a] of A) if (b !== L.FORA) assert.equal(B.get(b).hash, a.hash, 'bloco fora do combinado: ' + b);
const alteracoes = [
  {pagina: PAGINA, id: 'ap-musculos-corpo-css', antes: null, depois: B.get('ap-musculos-corpo-css').hash, motivo: 'Bloco novo: o estilo do corpo na aba Músculos.'},
  {pagina: PAGINA, id: 'ap-musculos-corpo', antes: null, depois: B.get('ap-musculos-corpo').hash, motivo: 'Bloco novo: na aba Músculos do exercício, o corpo que o app já usa nos cartões de treino, de frente e de costas, com o músculo do cadastro na cor do aluno. Sai a frase "Siga os músculos e as orientações cadastrados pelo professor." Não lê nem grava dados.'},
  {pagina: PAGINA, id: L.FORA, antes: A.get(L.FORA).hash, depois: B.get(L.FORA).hash, motivo: 'Só as marcas dos dois blocos novos, por último no documento.'}];
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Músculos no corpo:\n• Na aba Músculos do exercício, o aluno vê o corpo de frente e de costas com o músculo trabalhado na cor do aplicativo dele.\n• No bi-set aparecem os músculos dos dois exercícios.',
  update: {category: 'general', title: 'Músculos no corpo', summary: 'Na aba Músculos do exercício, o corpo aparece de frente e de costas com o músculo trabalhado em destaque.'},
  files: {...base.files, [PAGINA]: novo}};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 30/12/2026, com print da aba Músculos: "Oq vms colocar Aki ou vc acha melhor tirar eliminar" e, depois da proposta, "pode preparar o desenho do corpo na aba Músculos".',
      aprovado_por: 'O Tiago pediu para preparar em rascunho; ainda não viu a imagem final nem aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'Pacote completo, e não correção por área, porque o site do aluno só publica pacote completo. Muda só o desenho da aba Músculos.',
      gerador: 'tools/gerar-428.cjs sobre a referência 1.12.427/533',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
