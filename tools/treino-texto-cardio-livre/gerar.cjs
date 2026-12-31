'use strict';
// Gera a correção por área "professor-treino-texto-cardio-livre" (agenda-patch/2, professor/exercicios): no "Importar treino por texto", o
// cardio do dia sem os dois-pontos, depois do "Como fazer" ou com "Cardio" como título. Só ap-treino-texto, e nele só o leitor.
// Parte do bloco deixado por professor-treino-texto-cabecalho (#456).
// Uso: node tools/treino-texto-cardio-livre/gerar.cjs [--conferir]. Os testes usam montar(), que não grava nada.
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const page = 'professor.html', id = 'ap-treino-texto', ANTES = '53828d2260fba2ab70ea0e4a7d3c15e60954c3df447c4af762d4e43b7a8aa4fa';
const NOME = 'AgendaPersonal-Professor-Treino-Texto-Cardio-Livre-Para-Revisar.agenda.json';
const CABECALHO = 'AgendaPersonal-Professor-Treino-Texto-Cabecalho-Para-Revisar.agenda.json';
const fonte = f => fs.readFileSync(path.join(L.RAIZ, 'tools/treino-texto', f), 'utf8');
const INICIO = "const Parser=(function(){const module={exports:{}};\n", FIM = '\nreturn module.exports})();\n';
function montar() {
  const antigo = L.lerJson(path.join(L.RAIZ, CABECALHO)).changes[0].content; assert.equal(L.sha256(antigo), ANTES);
  const i = antigo.indexOf(INICIO) + INICIO.length, f = antigo.lastIndexOf('})();'); assert(i >= INICIO.length && f > i);
  const cauda = antigo.slice(antigo.lastIndexOf('window.APTreinoTexto=Object.freeze')), janela = fonte('professor.js');
  const fecho = cauda.slice(cauda.lastIndexOf('\n})();')); assert(fecho.startsWith('\n})();'));
  assert(antigo.includes(FIM + janela), 'a janela no bloco não é a de professor.js');
  const content = antigo.slice(0, i) + fonte('parser.js') + FIM + janela + fecho;
  assert(!/<\/(script|style)|<!--/i.test(content)); new vm.Script(content);
  const patch = {format: 'agenda-patch/2', appId: 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, id: 'professor-treino-texto-cardio-livre',
    area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Treino por texto: cardio sem dois-pontos',
    notes: 'Em "Importar treino por texto", o cardio do dia vira card também sem os dois-pontos ("Cardio 20 minutos", "20 minutos de esteira"), ' +
      'depois do "Como fazer" e com "Cardio" como título em cada dia, cada um com o seu tempo. Aquecimento não vira card. Na dúvida, o app avisa. ' +
      'Fichas já criadas não mudam. Só no app do professor. Instale antes "Treino por texto: dados do cabeçalho".', changes: [{page, id, before: ANTES, after: L.sha256(content), content}]};
  assert(patch.notes.length <= 700 && patch.title.length <= 90);
  return patch;
}
module.exports = {montar, NOME, CABECALHO};
if (require.main === module) {
  process.chdir(L.RAIZ);
  const patch = montar(), bytes = JSON.stringify(patch), c = patch.changes[0];
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(NOME, 'utf8'), bytes, NOME + ' não é o que o gerador produz');
  else {
    const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, b = L.blocos(L.referenciaEfetiva(m).files[page]).get(id);
    assert.equal(b.hash, ANTES, 'a referência não é a da correção dos dados do cabeçalho (#456): nada foi gravado');
    fs.writeFileSync(NOME, bytes);
    fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
      pedido: 'Tiago, 30/12/2026: "S", à proposta de preparar, em rascunho, a leitura do cardio sem os dois-pontos.',
      aprovado_por: 'Pedido de desenvolvimento do Tiago (30/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem instalar.',
      alteracoes: [{pagina: page, id, antes: c.before, depois: c.after, motivo: 'Só o leitor: reconhece o cardio do dia sem os dois-pontos, depois do "Como fazer" e com "Cardio" como título. A janela, o cronômetro e o card de cardio não mudam.'}],
      remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); console.log(id, c.before, '->', c.after);
}
