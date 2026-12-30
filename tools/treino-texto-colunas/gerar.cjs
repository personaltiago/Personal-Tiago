'use strict';
// Gera a correção por área "professor-treino-texto-colunas" (agenda-patch/2, professor/exercicios) sobre a REFERÊNCIA do manifesto:
// o "Importar treino por texto" lê a tabela com Séries e Repetições em colunas separadas. Em ap-treino-texto, troca só o leitor
// (tools/treino-texto/parser.js); a janela (tools/treino-texto/professor.js) fica igual, byte a byte.
// Uso: node tools/treino-texto-colunas/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, conferir = process.argv.includes('--conferir');
const page = 'professor.html', id = 'ap-treino-texto', ANTES = '665c76204af3099377aee87d4e9fed9c0047d4d3dc5422e74d468415e4627398';
const nome = 'AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json';
const fonte = f => fs.readFileSync(path.join('tools/treino-texto', f), 'utf8');
const INICIO = "const Parser=(function(){const module={exports:{}};\n", FIM = '\nreturn module.exports})();\n';
const trocarLeitor = bloco => {
  const i = bloco.indexOf(INICIO) + INICIO.length, f = bloco.indexOf(FIM, i);
  assert(i >= INICIO.length && f > i && bloco.indexOf(INICIO, i) < 0 && bloco.indexOf(FIM, f + 1) < 0);
  assert(bloco.slice(f + FIM.length).startsWith(fonte('professor.js')), 'a janela no bloco não é a de professor.js');
  return bloco.slice(0, i) + fonte('parser.js') + bloco.slice(f);
};
if (conferir) { // confere o arquivo pronto, também depois que a referência avançar
  const p = L.lerJson(nome), c = p.changes[0];
  assert.equal(p.changes.length, 1); assert.equal(c.before, ANTES); assert.equal(c.after, L.sha256(c.content));
  assert.equal(trocarLeitor(c.content), c.content, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(fs.readFileSync(nome, 'utf8')));
} else {
  const html = L.referenciaEfetiva(m).files[page], b = L.blocos(html).get(id);
  assert.equal(b.vezes, 1); assert.equal(b.hash, ANTES, id + ' mudou: refaça a correção sobre o conteúdo atual');
  const content = trocarLeitor(html.slice(b.inicio, b.fim));
  assert.notEqual(L.sha256(content), ANTES); assert(!/<\/(script|style)|<!--/i.test(content)); new vm.Script(content);
  const c = {page, id, before: ANTES, after: L.sha256(content), content};
  const patch = {format: 'agenda-patch/2', appId: 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, id: 'professor-treino-texto-colunas',
    area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Treino por texto: séries em coluna separada',
    notes: 'Em "Importar treino por texto", a tabela com Séries e Repetições em colunas separadas passa a ser lida por inteiro: séries, repetições e descanso. ' +
      'A tabela com as duas juntas (3 × 12) continua igual. Fichas já criadas não mudam: para corrigir uma, importe o texto de novo ou edite as séries. Só no app do professor.', changes: [c]};
  assert(patch.notes.length <= 700 && patch.title.length <= 90);
  const bytes = JSON.stringify(patch);
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 30/12/2026, sobre a linha "Tríceps na Polia com Barra Reta | 2 | 12–15 | 60 s": "ele não identifica como o primeiro (…) ele só coloca os 2 últimos e o tempo de descanso. Tem que ver isso aí também."',
    aprovado_por: 'Pedido de correção do Tiago (30/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem instalar.',
    alteracoes: [{pagina: page, id, antes: c.before, depois: c.after, motivo: 'Só o leitor do texto: séries e repetições em colunas separadas. A janela e a criação da ficha ficam iguais, byte a byte.'}],
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); console.log(id, c.before, '->', c.after);
}
