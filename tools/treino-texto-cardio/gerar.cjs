'use strict';
// Gera a correção por área "professor-treino-texto-cardio" (agenda-patch/2, professor/exercicios): no "Importar treino por texto", a linha
// "Cardio: esteira — 15 minutos" de cada dia vira o card de cardio daquele dia. Só ap-treino-texto (leitor e aviso da revisão).
// Parte do bloco deixado por professor-treino-texto-colunas (#453): só grava o pacote depois que ela for assinada e entrar na REFERÊNCIA.
// Uso: node tools/treino-texto-cardio/gerar.cjs [--conferir]. Os testes usam montar(), que não grava nada.
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const page = 'professor.html', id = 'ap-treino-texto', ANTES = '53793b4aa54ce1c409759117ae9567db50e6a6e632367783ba822a967605e112';
const NOME = 'AgendaPersonal-Professor-Treino-Texto-Cardio-Para-Revisar.agenda.json';
const COLUNAS = 'AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json';
const fonte = f => fs.readFileSync(path.join(L.RAIZ, 'tools/treino-texto', f), 'utf8');
const INICIO = "const Parser=(function(){const module={exports:{}};\n", FIM = '\nreturn module.exports})();\n';
function montar() {
  const antigo = L.lerJson(path.join(L.RAIZ, COLUNAS)).changes[0].content; assert.equal(L.sha256(antigo), ANTES);
  const i = antigo.indexOf(INICIO) + INICIO.length, f = antigo.lastIndexOf('})();'); assert(i >= INICIO.length && f > i);
  const cauda = antigo.slice(antigo.lastIndexOf('window.APTreinoTexto=Object.freeze')), janela = fonte('professor.js');
  const fecho = cauda.slice(cauda.lastIndexOf('\n})();')); assert(fecho.startsWith('\n})();'));
  const content = antigo.slice(0, i) + fonte('parser.js') + FIM + janela + fecho;
  assert(!/<\/(script|style)|<!--/i.test(content)); new vm.Script(content);
  const patch = {format: 'agenda-patch/2', appId: 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, id: 'professor-treino-texto-cardio',
    area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Treino por texto: cardio de cada dia',
    notes: 'Em "Importar treino por texto", a linha "Cardio: esteira — 15 minutos" escrita em cada dia vira o card de cardio no fim daquele treino, com o cronômetro no tempo do texto. ' +
      'O tempo estimado do treino não conta como cardio. Cardio sem tempo escrito fica só como anotação, com aviso. Fichas já criadas não mudam. Só no app do professor. ' +
      'Instale antes "Treino por texto: séries em coluna separada".', changes: [{page, id, before: ANTES, after: L.sha256(content), content}]};
  assert(patch.notes.length <= 700 && patch.title.length <= 90);
  return patch;
}
module.exports = {montar, NOME, COLUNAS};
if (require.main === module) {
  process.chdir(L.RAIZ);
  const patch = montar(), bytes = JSON.stringify(patch), c = patch.changes[0];
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(NOME, 'utf8'), bytes, NOME + ' não é o que o gerador produz');
  else {
    const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, b = L.blocos(L.referenciaEfetiva(m).files[page]).get(id);
    assert.equal(b.hash, ANTES, 'a referência ainda não tem a correção das colunas (#453) assinada: nada foi gravado');
    fs.writeFileSync(NOME, bytes);
    fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
      pedido: 'Tiago, 30/12/2026: "Sim", à proposta de preparar num PR separado a correção do cardio, criando o card de 15 minutos no fim de cada dia.',
      aprovado_por: 'Pedido de desenvolvimento do Tiago (30/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem instalar.',
      alteracoes: [{pagina: page, id, antes: c.before, depois: c.after, motivo: 'O leitor reconhece o cardio escrito no dia, e a revisão mostra em que dias ele entra. O cronômetro e o card de cardio do app não mudam.'}],
      remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); console.log(id, c.before, '->', c.after);
}
