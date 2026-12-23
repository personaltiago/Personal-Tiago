'use strict';
// Gera a correção por área "evolucao-seletor-treino" (agenda-patch/2, área evolucao) sobre a REFERÊNCIA do manifesto, que já inclui a
// "evolucao-separa-troca" (#354): as duas mudam ap-progress-sync-source, então esta só instala com a #354 instalada.
// Uso: node tools/evolucao-seletor-treino/gerar.cjs [--conferir]   (--conferir: não grava, só compara com o arquivo da raiz)
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs'), pontos = require('./pontos.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'complemento-evolucao-separa-troca');
const base = L.referenciaEfetiva(m), page = 'index.html', id = 'ap-progress-sync-source';
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1);
assert.equal(b.hash, '66e0974d9f7cfe7511b03e1b5dcc3d6d96fe26e83f2a5d5c21e5f4b2e7570198');
let content = html.slice(b.inicio, b.fim);
for (const [de, para] of pontos) { assert.equal(content.split(de).length, 2, 'ponto não encontrado uma única vez: ' + de); content = content.replace(de, () => para); }
new vm.Script(content);
assert(!/<\/script/i.test(content));
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'evolucao-seletor-treino',
  area: 'evolucao', module: 'geral', version: '1.0.0', title: 'Evolução: escolher Treino 1, Treino 2 e o dia',
  notes: 'Na Evolução do aluno, os dias de todas as fichas apareciam numa lista só. Agora há dois campos: Treino (1, 2, 3, na ordem em que o ' +
    'aluno começou cada ficha) e, abaixo, só os dias desse treino. Ficha arquivada com treino feito continua disponível; ficha arquivada sem ' +
    'nenhum treino feito não aparece. Dias copiados um por um, em sequência, ficam no mesmo Treino. Só muda a tela: nada é apagado nem ' +
    'gravado. Instale antes "Evolução separa o exercício trocado". Para sair, desinstale.',
  changes: [{page, id, before: b.hash, after: L.sha256(content), content}]};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Evolucao-Seletor-Treino-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: na Evolução do aluno, um seletor de treino em cima (Treino 1, Treino 2: cada ficha passada) e, no de baixo, os dias daquele treino; protótipo confirmado com "é isso mesmo".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem publicar.',
    alteracoes: [{pagina: page, id, antes: b.hash, depois: patch.changes[0].after,
      motivo: 'Só o módulo APEvolutionSelection (controles da tela): seletor de treino acima do seletor do dia. Continua a evolucao-separa-troca (#354), cujo código fica igual. Só leitura.'}],
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes\n', b.hash, '->', patch.changes[0].after);
}
