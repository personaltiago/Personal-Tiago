'use strict';
// Gera a correção por área "evolucao-separa-troca" (agenda-patch/2, área evolucao) sobre a REFERÊNCIA do manifesto.
// Muda ap-progress-sync-source (index.html, aluno) e ap-teacher-student-progress (professor.html), nos pontos de pontos.cjs.
// Uso: node tools/evolucao-separa-troca/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/evolucao-separa-troca/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs'), {ALUNO, PROFESSOR} = require('./pontos.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-volta-sem-repeticao');
assert.equal(ref.impressao, '8280df2948b31fea95cbe796f712ede3ea161e954d958d5386db6071114dd817');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.395/501');

const ALVOS = [
  ['index.html', 'ap-progress-sync-source', '3bda429529b8f428e386e7a7b9664b1991c29a0f9893ae238e26a7089aa0e091', ALUNO,
    'Na Evolução do aluno, um treino só entra na linha do exercício atual se o id E o nome forem os mesmos. Id igual com outro nome (exercício trocado pelo Editar) vai para "Exercícios anteriores deste treino", com as cargas dele. Só leitura: não muda o que é salvo, enviado ou recebido.'],
  ['professor.html', 'ap-teacher-student-progress', '5ac439e7', PROFESSOR,
    'Na Evolução do treino, na Evolução completa e no PDF do professor, o grupo de um mesmo id é separado por nome antes do cálculo do tempo do cardio. Os outros trechos do bloco (treinos online, cardio, painel Evolução do aluno) ficam iguais. Só leitura.'],
];
const changes = [], motivos = [];
for (const [page, id, antes, pontos, motivo] of ALVOS) {
  const html = base.files[page], b = L.blocos(html).get(id);
  assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
  assert(b.hash.startsWith(antes), id + ' mudou na referência: ' + b.hash);
  let content = html.slice(b.inicio, b.fim);
  for (const [de, para] of pontos) { assert.equal(content.split(de).length, 2, 'ponto não encontrado uma única vez: ' + de); content = content.replace(de, () => para); }
  new vm.Script(content);
  assert(!/<\/script/i.test(content));
  changes.push({page, id, before: b.hash, after: L.sha256(content), content}); motivos.push(motivo);
}
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'evolucao-separa-troca',
  area: 'evolucao', module: 'geral', version: '1.0.0', title: 'Evolução separa o exercício trocado',
  notes: 'Ao trocar um exercício da ficha pelo Editar, as cargas do antigo apareciam na evolução com o nome do novo. Agora cada um tem a ' +
    'própria evolução, no app do professor e no do aluno: o novo começa do zero e o antigo fica guardado, no aluno em Exercícios anteriores ' +
    'deste treino. Vale também para as trocas já feitas. Se o nome for reescrito, o histórico fica no nome antigo. Nada é apagado nem ' +
    'gravado. Não muda treino, descanso, cronômetro, alarmes nem login. Para sair, desinstale.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app: ' + patch.notes.length);
const nome = 'AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: ao trocar elevação pélvica por chute na polia pelo Editar, o chute deve entrar na evolução como exercício novo e a elevação pélvica ficar guardada; "pode preparar a correção da troca de exercício em rascunho".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026): correção por área em rascunho para ele aprovar, sem mesclar, assinar nem publicar.',
    alteracoes: changes.map((c, i) => ({pagina: c.page, id: c.id, antes: c.before, depois: c.after, motivo: motivos[i]})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes');
  for (const c of changes) console.log(c.page, c.id, c.before, '->', c.after);
}
