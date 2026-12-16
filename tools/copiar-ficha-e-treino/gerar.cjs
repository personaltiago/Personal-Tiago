'use strict';
// Gera a correção por área "professor-copiar-ficha-e-treino" (agenda-patch/2, professor · exercícios) sobre a REFERÊNCIA do
// manifesto (hoje 1.12.369/475 = 1.12.368 + complemento da ficha completa por texto). Substitui a correção "professor-copiar-treino"
// do PR #248: muda os mesmos dois blocos, a partir do conteúdo da referência (sem a cópia antiga).
// Uso: node tools/copiar-ficha-e-treino/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/copiar-ficha-e-treino/gerar.cjs <pasta>    → confere que o arquivo da raiz é o gerado e monta as 4 páginas
//                                                               (referência + esta correção) na pasta, para os testes de navegador
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const ler = n => fs.readFileSync(path.join(__dirname, n), 'utf8');

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto) — nunca em silêncio.
assert.equal(ref.id, 'complemento-treino-texto-ficha-completa');
assert.equal(ref.impressao, '664205819718df6c6ae52c5306d2793f7e020f8ad64e5f2e1ccfe1d1227c5e10');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.369/475');

const page = 'professor.html';
const js = ler('painel.js').replace('/* MOTOR */', () => ler('motor.cjs'));
assert(!/<\/script/i.test(js) && !/<\/style/i.test(ler('painel.css')));
const changes = [['ap-workout-export-model', ";if(typeof document!=='undefined'){" + js + '\n}'], ['ap-workout-export-css', ler('painel.css')]].map(([id, extra]) => {
  const html = base.files[page], b = L.blocos(html).get(id);
  assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
  const content = html.slice(b.inicio, b.fim) + '\n' + extra;
  return {page, id, before: b.hash, after: L.sha256(content), content};
});
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-copiar-ficha-e-treino',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Copiar ficha completa ou um treino',
  notes: 'Treinos → Copiar ficha completa (vira ficha nova oculta), ou ⋮ de um treino → Copiar treino (entra na ficha de quem recebe, com o dia da semana). ' +
    'Vão exercícios, ordem, séries, repetições, técnicas e descansos; cargas, metas, orientações, observações e histórico ficam de fora. ' +
    'Ficha selecionada ganha Ocultar do aluno / Mostrar ao aluno. O Importar PDF do menu não abre mais o seletor sozinho. ' +
    'Substitui a correção "Copiar treino entre alunos": desinstale-a antes.',
  changes};
const nome = 'AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv[2]) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  const dir = path.resolve(process.argv[2]); fs.mkdirSync(dir, {recursive: true});
  const p = L.aplicarCorrecao(base, patch);
  for (const f of L.PAGINAS) fs.writeFileSync(path.join(dir, f), p.files[f]);
  console.log(`${dir}: ${p.version}/${p.sequence}`);
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 15/12/2026: Treinos abre só a lista (o seletor de PDF só com pedido explícito); corrigir a exibição de "Copiar ficha completa" aproveitando o PR #248; "Copiar treino" no menu ⋮ de cada dia, entre "Orientações do treino" e "Excluir treino", voltando à lista de alunos para escolher o destino; copiar exercícios, ordem, séries, repetições, técnicas e descansos, sem cargas, metas, orientações, observações, dados do aluno, histórico ou feedbacks; não sobrescrever fichas nem liberar ao aluno sem revisão. Complemento (15/12): o treino avulso entra direto na ficha de quem recebe, preservando o dia da semana; a ficha completa copiada fica oculta e a ficha selecionada ganha o botão Ocultar / Mostrar ao aluno.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (15/12/2026). Mesclagem, assinatura e instalação aguardam aprovação dele no PR.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: c.id.endsWith('-css') ? 'Visual do botão "Copiar ficha completa", da faixa de seleção, da revisão e do destaque do botão de importação.'
        : 'Cópia da ficha completa e de um treino com revisão; botão Ocultar do aluno / Mostrar ao aluno na ficha selecionada; "Importar PDF" do menu não abre o seletor sozinho. Mantém a exportação da ficha (conteúdo do bloco na referência, intacto, no início).'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
