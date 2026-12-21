'use strict';
// Gera a correção por área "professor-feedback-sem-pressa" (agenda-patch/2, área evolucao, módulo feedback) sobre a REFERÊNCIA do manifesto.
// Muda só ap-feedback-teacher em professor.html, nos pontos de pontos.cjs. Regras e motivos: ver aquele arquivo.
// Uso: node tools/feedback-sem-pressa/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/feedback-sem-pressa/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs'), PONTOS = require('./pontos.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-volta-sem-repeticao');
assert.equal(ref.impressao, '8280df2948b31fea95cbe796f712ede3ea161e954d958d5386db6071114dd817');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.395/501');

const page = 'professor.html', id = 'ap-feedback-teacher';
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
assert.equal(b.hash, 'ca063db7f4b0f01a715ed29d6bdf16fce9c4b1505968c51b7e98d0d2eb1b2ed1');
let content = html.slice(b.inicio, b.fim);
for (const [de, para] of PONTOS) { assert.equal(content.split(de).length, 2, 'ponto não encontrado uma única vez: ' + de); content = content.replace(de, () => para); }
new vm.Script(content);
assert(!/<\/script/i.test(content));
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-feedback-sem-pressa',
  area: 'evolucao', module: 'feedback', version: '1.0.0', title: 'Feedbacks sem pressa',
  notes: 'O app do professor baixava todos os feedbacks e treinos online de todos os alunos a cada 30 s, até durante o treino e logo ao ' +
    'desbloquear. Agora a busca automática não roda com treino ou descanso ativo, espera 10 s ao voltar ao app e acontece no máximo a cada ' +
    '15 min (2 min com o painel aberto). O botão Atualizar busca na hora. O pedido de feedback continua saindo ao finalizar o treino e é ' +
    'tentado de novo se falhar. Não muda descanso, cronômetro, alarmes, notificações nem login. Só o bloco ap-feedback-teacher muda. ' +
    'Para sair, desinstale.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: "Nenhuma busca de feedback com treino ou descanso ativo. Não buscar logo ao desbloquear; esperar o app terminar de voltar. Painel fechado: no máximo a cada 15 min. Painel aberto: a cada 2 min. Botão Atualizar: na hora. O pedido de feedback continua saindo na hora ao finalizar o treino. Se falhar, tenta de novo. Nenhum feedback pode sumir, repetir ou voltar depois de apagado. Não mexer em descanso, cronômetro, alarmes, notificações nem login."',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026): correção por área em rascunho para ele aprovar, sem assinar nem publicar.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Separa o envio de pedidos (na hora ao finalizar, com novas tentativas espaçadas) da busca de feedbacks (com intervalo mínimo, fora do treino e do descanso, 10 s depois de voltar ao app) e compara só os campos de feedback em vez da agenda inteira. Lê workoutDrafts e workoutRest só para saber se há treino ou descanso; não os altera. O que é gravado, enviado e exibido de cada feedback continua igual.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
