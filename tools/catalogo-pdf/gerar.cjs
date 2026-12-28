'use strict';
// Gera a correção por área "professor-catalogo-pdf-secoes" (agenda-patch/2, professor · exercícios) sobre a referência do manifesto, que já
// leva a professor-catalogo-pdf (#393; a fonte dela está no commit af431cd). O PDF ganha partes próprias para Alongamento e Mobilidade.
// Muda só ap-workout-export (professor.html).
// Uso: node tools/catalogo-pdf/gerar.cjs [--conferir]   (--conferir não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, base = L.referenciaEfetiva(m);
const page = 'professor.html', id = 'ap-workout-export', html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1);
// Fixa o bloco de origem: se ele mudar, refazer a correção e a autorização, nunca em silêncio.
assert([ 'd1c108744cae6156ecb22082ddd5bbbf1d7b77e8110a006d40a8d7a11bf42b80', 'f3e17773afd422254524f778c7ba9d3f92eb2ce76886a0e7567593d4948c2923' ].includes(b.hash), 'bloco de origem mudou: ' + b.hash);
// Depois que a #394 entrou na referência, o bloco já é o resultado dela (f3e177…): o gerador não refaz a partir dele. Só confere o arquivo gravado.
const DEPOIS_394 = 'f3e17773afd422254524f778c7ba9d3f92eb2ce76886a0e7567593d4948c2923', SHA_394 = '65c4edf00c6e2c35ee3ad68ff2e92b471f57416c2f45657c41409b23d6601ec8';
if (b.hash === DEPOIS_394) {
  assert(process.argv.includes('--conferir'), 'a referência já tem a #394: refazer exige gerar a partir da base anterior, não daqui');
  const arq = 'AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json', bytes = fs.readFileSync(arq, 'utf8');
  assert.equal(L.sha256(bytes), SHA_394, arq + ' não confere com o SHA-256 registrado');
  assert.equal(JSON.parse(bytes).changes[0].after, DEPOIS_394);
  console.log(arq + ' confere (já está na referência): ' + SHA_394);
  process.exit(0);
}
const antes = html.slice(b.inicio, b.fim);
const trocar = (texto, de, para) => { assert.equal(texto.split(de).length, 2, de.slice(0, 60)); return texto.replace(de, () => para); };
const inicio = antes.indexOf("  const compare = new Intl.Collator('pt-BR'"), fim = antes.indexOf("  const button = document.createElement('button');\n  button.type = 'button';\n  button.id = 'workoutCatalogDownload';");
assert(inicio > 0 && fim > inicio);
const fontes = JSON.stringify(L.lerJson(path.join(__dirname, 'fontes.json')));
const trecho = trocar(fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8'), '/*FONTES*/', fontes);
const content = antes.slice(0, inicio) + trecho + antes.slice(fim);
assert(!/<\/?(script|style)|<!--/i.test(trecho));
new Function(content); // só confere a sintaxe
const change = {page, id, before: b.hash, after: L.sha256(content), content};
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-catalogo-pdf-secoes',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Catálogo em PDF: alongamento e mobilidade separados',
  notes: 'O PDF do Baixar catálogo passa a ter três partes, com abas na capa: Exercícios, Alongamento e Mobilidade. Cada uma traz os seus grupos ' +
    'musculares, a lista de cada grupo e as fichas. Vale a categoria do exercício; se ela estiver vazia, vale o nome que começa com Alongamento ou ' +
    'Mobilidade. Exige a correção "Baixar catálogo em PDF por grupo". Não muda exercícios, treinos nem dados. Para voltar, desinstale.',
  changes: [change]};
assert(patch.notes.length <= 700 && patch.title.length <= 90, String(patch.notes.length));
const nome = 'AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 28/12/2026, sobre o PDF do Baixar catálogo: "alongamento e mobilidade tem q ficar separados também e crasificados por grupo muscular".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (28/12/2026). Mesclar, assinar e instalar ainda dependem dele.',
    alteracoes: [{pagina: page, id, antes: change.before, depois: change.after,
      motivo: 'O PDF por grupo muscular (#393) ganha partes próprias para Alongamento e Mobilidade. O resto do bloco fica idêntico.'}],
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes');
}
