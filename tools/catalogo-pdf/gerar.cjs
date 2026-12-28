'use strict';
// Gera a correção por área "professor-catalogo-pdf" (agenda-patch/2, professor · exercícios) sobre a referência do manifesto.
// "Baixar catálogo" passa a gerar o PDF por grupo muscular no lugar do TXT. Muda só ap-workout-export (professor.html).
// Uso: node tools/catalogo-pdf/gerar.cjs [--conferir]   (--conferir não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, base = L.referenciaEfetiva(m);
const page = 'professor.html', id = 'ap-workout-export', html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1);
// Fixa o bloco de origem: se ele mudar, refazer a correção e a autorização, nunca em silêncio.
assert.equal(b.hash, '540ffdbb1dd971ec5ba02856a271818fb523e8af40a84a0a9f2ef2ff26fad461');
const antes = html.slice(b.inicio, b.fim);
const trocar = (texto, de, para) => { assert.equal(texto.split(de).length, 2, de.slice(0, 60)); return texto.replace(de, () => para); };
const inicio = antes.indexOf('  const defaults = new Map(WORKOUT_STARTER_EXERCISES'), fim = antes.indexOf("  const button = document.createElement('button');\n  button.type = 'button';\n  button.id = 'workoutCatalogDownload';");
assert(inicio > 0 && fim > inicio);
const fontes = JSON.stringify(L.lerJson(path.join(__dirname, 'fontes.json')));
const trecho = trocar(fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8'), '/*FONTES*/', fontes);
let content = antes.slice(0, inicio) + trecho + antes.slice(fim);
content = trocar(content, 'Baixar catálogo completo de exercícios em TXT', 'Baixar catálogo completo de exercícios em PDF, organizado por grupo muscular');
assert(!/<\/?(script|style)|<!--/i.test(trecho));
new Function(content); // só confere a sintaxe
const change = {page, id, before: b.hash, after: L.sha256(content), content};
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-catalogo-pdf',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Baixar catálogo em PDF por grupo',
  notes: 'Treinos → Catálogo de exercícios → Baixar catálogo gera um PDF no lugar do TXT: capa com os grupos musculares, lista de cada grupo e uma ficha ' +
    'por exercício (link, como fazer e observação). Os nomes e os grupos são tocáveis, e o que estiver em branco vira campo para preencher. ' +
    'Usa o catálogo do aparelho na hora do toque; funciona sem internet. ID, origem, categoria e grupos adicionais, que saíam no TXT, não entram no PDF. ' +
    'Não muda exercícios, treinos nem dados. Para voltar ao TXT, desinstale.',
  changes: [change]};
assert(patch.notes.length <= 700 && patch.title.length <= 90, String(patch.notes.length));
const nome = 'AgendaPersonal-Professor-Catalogo-PDF-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 28/12/2026, com a captura do botão "Baixar catálogo" marcado e o PDF "Agenda-Personal-Catalogo-por-Grupo" como modelo: essa opção "tem q me devolver as coisas desse jeito aqui organizado tudo certinho".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (28/12/2026). Mesclagem aprovada por ele em 28/12/2026: "pode mesclar o #393" (PR #393).',
    alteracoes: [{pagina: page, id, antes: change.before, depois: change.after,
      motivo: 'O TXT do "Baixar catálogo" (correção 02) dá lugar ao PDF por grupo muscular. As outras partes do bloco (baixar ficha do aluno e frequência de treinos) ficam idênticas.'}],
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes');
}
