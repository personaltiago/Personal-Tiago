'use strict';
// Gera a correção por área "professor-dois-temas" (agenda-patch/2, área professor, módulo aparencia) sobre a REFERÊNCIA 1.12.405/511.
// Só acréscimos no fim de ap-teacher-appearance e ap-teacher-appearance-css (professor.html). Ver trecho.js.
// Uso: node tools/dois-temas/gerar.cjs [--conferir]   (--conferir não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, refazer o arquivo e a autorização, nunca em silêncio.
assert.equal(ref.impressao, '21e39b55844c2ef59a3926bfd004ad62e5bafe8da91faaf82aafe19a7cae6831');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
assert.equal(`${base.version}/${base.sequence}`, '1.12.405/511');
// O trecho conta com estes pontos da base.
for (const t of ['data-app-design="metal-tl"', 'data-app-design="deep-tl"', 'aria-labelledby="cardStyleTitle"']) assert(html.includes(t), t);
for (const t of ['id="apsDesigns"', 'aria-labelledby="apsCardsTitle"', 'n.dataset.style=e.id']) assert(base.files['index.html'].includes(t), t);
const changes = [['ap-teacher-appearance-css', 'trecho.css'], ['ap-teacher-appearance', 'trecho.js']].map(([id, arq]) => {
  const b = blocos.get(id), trecho = fs.readFileSync(path.join(__dirname, arq), 'utf8').trim();
  assert.equal(b.vezes, 1); assert(!/<\/(script|style)/i.test(trecho));
  const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
  return {page, id, before: b.hash, after: L.sha256(content), content};
});
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-dois-temas',
  area: 'professor', module: 'aparencia', version: '1.0.0', title: 'Só os temas Metal 3D e Roxo Profundo',
  notes: 'As telas de aparência mostram só os temas Metal 3D TL e Roxo Profundo 3D, e a escolha "Cor dos cartões" sai. ' +
    'Quem estiver em outro tema passa ao Roxo Profundo 3D; cartões coloridos voltam ao fundo do tema. As cores guardadas de cada tema ' +
    'continuam. Não muda dados, treinos, alarmes, descansos, cronômetros nem Firebase. Para voltar às opções, desinstale.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90);
const nome = 'AgendaPersonal-Professor-Dois-Temas-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const motivo = 'Só acréscimo no fim do bloco (código atual intacto): esconde os temas Atual, Roxo Neon TL e Performance Pro e a "Cor dos cartões".';
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: "eu só uso esses dois temas aqui são só esses dois que eu quero" (Metal 3D TL e Roxo Profundo 3D) e, sobre "Todos os cartões coloridos", "eu quero que você remove ela".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026). Mesclagem e assinatura aprovadas por ele em 22/12/2026: "pode mesclar e me manda o arquivo assinado" (PR #364).',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo})), remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes');
}
