'use strict';
// Gera o pacote completo 1.12.429/535 (sem assinatura): a REFERÊNCIA 1.12.428/534 com a parte mais exigida do músculo em destaque na aba Músculos (peito, ombro e tríceps).
// Só index.html muda, nos dois blocos da 1.12.428 (ap-musculos-corpo-css e ap-musculos-corpo). Uso: node tools/gerar-429.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.429', SEQUENCIA = 535, NOME = 'AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json', PAGINA = 'index.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.428-Musculos-No-Corpo-Para-Revisar.agenda.json', versao_efetiva: '1.12.428', sequencia_efetiva: 534};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const ler = f => fs.readFileSync(path.join(__dirname, 'musculos-partes-429', f), 'utf8');
const TROCAS = [
  ['ap-musculos-corpo-css', 'style', 'bloco.css', 'Só o estilo da linha nova ("mais a parte de cima").'],
  ['ap-musculos-corpo', 'script', 'bloco.js', 'Em peito, ombro e tríceps, a parte mais exigida acende forte e o resto do músculo, fraco, com uma linha de texto. A parte sai do nome do exercício; quando o nome não basta, o músculo acende inteiro, como na 1.12.428. Os outros músculos não mudam. Não lê nem grava dados.']];
let novo = base.files[PAGINA]; const A = L.blocos(novo), alteracoes = [];
for (const [id, marca, arquivo, motivo] of TROCAS) {
  const texto = ler(arquivo), abre = `<${marca} id="${id}">`, i = novo.indexOf(abre) + abre.length, f = novo.indexOf(`</${marca}>`, i);
  assert(i >= abre.length && f > i && novo.indexOf(abre, i) < 0 && !new RegExp('</' + marca, 'i').test(texto));
  assert.equal(novo.slice(i, f), fs.readFileSync(path.join(__dirname, 'musculos-corpo-428', arquivo), 'utf8'), 'o bloco na referência não é o da 1.12.428');
  novo = novo.slice(0, i) + texto + novo.slice(f); alteracoes.push({pagina: PAGINA, id, antes: A.get(id).hash, depois: L.blocos(novo).get(id).hash, motivo});
}
const B = L.blocos(novo); assert.equal(B.size, A.size);
for (const [b, a] of A) if (!TROCAS.some(([id]) => id === b)) assert.equal(B.get(b).hash, a.hash, 'bloco fora do combinado: ' + b);
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Parte do músculo em destaque:\n• Na aba Músculos, exercícios de peito, ombro e tríceps mostram qual parte é mais exigida.\n• O resto do músculo também aparece, mais fraco.',
  update: {category: 'general', title: 'Parte do músculo em destaque', summary: 'Na aba Músculos, exercícios de peito, ombro e tríceps mostram qual parte do músculo é mais exigida.'},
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
      pedido: 'Tiago, 30/12/2026: "nem todo exercício de peito pega todo o peito. (…) Não tem como deixar mais específico?" e, depois da proposta de começar por peito, ombro e tríceps com a lista para ele conferir, "Ok".',
      aprovado_por: 'O Tiago pediu para preparar em rascunho; ainda não conferiu a lista nem aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'Pacote completo, e não correção por área, porque o site do aluno só publica pacote completo. Muda só o desenho e uma linha de texto da aba Músculos.',
      gerador: 'tools/gerar-429.cjs sobre a referência 1.12.428/534',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
