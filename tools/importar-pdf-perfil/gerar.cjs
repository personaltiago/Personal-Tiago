'use strict';
// Gera a correção por área "professor-importar-pdf-perfil" (agenda-patch/2, professor/exercicios): no "Importar treino por PDF", idade, sexo,
// peso, estatura, objetivo e nível são reconhecidos nas formas comuns de escrever. O leitor de PDF fica fora dos blocos: bloco.js entra no fim de
// ap-workout-export (o bloco do PDF) e completa o perfil depois da leitura. O conteúdo atual do bloco fica igual, byte a byte.
// Uso: node tools/importar-pdf-perfil/gerar.cjs [--conferir]. Os testes usam montar(), que não grava nada.
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const page = 'professor.html', id = 'ap-workout-export', ANTES = 'f3e17773afd422254524f778c7ba9d3f92eb2ce76886a0e7567593d4948c2923';
const BASE = 'AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json'; // o bloco é o mesmo da referência (conferido ao gravar)
const NOME = 'AgendaPersonal-Professor-Importar-PDF-Perfil-Para-Revisar.agenda.json';
function montar() {
  const html = L.lerJson(path.join(L.RAIZ, BASE)).files[page], b = L.blocos(html).get(id);
  assert.equal(b.vezes, 1); assert.equal(b.hash, ANTES, id + ' mudou: refaça a correção sobre o conteúdo atual');
  const content = html.slice(b.inicio, b.fim) + fs.readFileSync(path.join(__dirname, 'bloco.js'), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content)); new vm.Script(content);
  const patch = {format: 'agenda-patch/2', appId: 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, id: 'professor-importar-pdf-perfil',
    area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Importar PDF: dados do aluno preenchidos',
    notes: 'Em "Importar treino por PDF", idade, sexo, peso, estatura, objetivo e nível são preenchidos quando estão no começo do PDF: um por linha, na mesma linha ou em tabela. ' +
      '"Altura" vale como "Estatura", e metros viram centímetros. O que está em "Objetivo:" vale mais do que a palavra solta no meio do treino. ' +
      'Continue conferindo antes de confirmar. Fichas já criadas não mudam. Só no app do professor.', changes: [{page, id, before: ANTES, after: L.sha256(content), content}]};
  assert(patch.notes.length <= 700 && patch.title.length <= 90);
  return patch;
}
module.exports = {montar, NOME};
if (require.main === module) {
  process.chdir(L.RAIZ);
  const patch = montar(), bytes = JSON.stringify(patch), c = patch.changes[0];
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(NOME, 'utf8'), bytes, NOME + ' não é o que o gerador produz');
  else {
    const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
    assert.equal(L.blocos(L.referenciaEfetiva(m).files[page]).get(id).hash, ANTES, 'o bloco mudou na referência: nada foi gravado');
    fs.writeFileSync(NOME, bytes);
    fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
      pedido: 'Tiago, 30/12/2026: "Eu quero tudo sim", sobre a tabela dos dados que o PDF preenchia ou não; "eu quero que fica tudo preenchidinho lá".',
      aprovado_por: 'Pedido de desenvolvimento do Tiago (30/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem instalar.',
      alteracoes: [{pagina: page, id, antes: c.before, depois: c.after, motivo: 'Acrescenta, no fim do bloco, a leitura dos dados do aluno no começo do PDF. O catálogo em PDF e o resto do bloco ficam iguais.'}],
      remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); console.log(id, c.before, '->', c.after);
}
