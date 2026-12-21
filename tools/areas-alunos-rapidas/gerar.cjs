'use strict';
// Gera a correção por área "professor-areas-alunos-rapidas" (agenda-patch/2, área professor, módulo exercicios) sobre a REFERÊNCIA
// do manifesto. Muda só ap-workout-timed-series em professor.html: o conteúdo do bloco na referência fica intacto, no início, e o
// protótipo B (equipe/testes/desempenho-treino/prototipos/b-catalogo-por-area.js, sem as linhas de comentário) entra depois dele.
// O protótipo faz o catálogo de exercícios ser montado uma vez por área online de aluno (APStudentModel.makeArea), em vez de duas
// vezes por exercício; a memória vive só durante a montagem. Não grava nada e não muda o que vai para os alunos, nem dados, alarmes,
// descansos, cronômetros, notificações ou Firebase. É independente da correção do #341 (outro bloco): instala antes ou depois dela.
// Pedido e testes: equipe/relatorios/2026-12-21-claude-areas-alunos-rapidas.md.
// Uso: node tools/areas-alunos-rapidas/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/areas-alunos-rapidas/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const {prototipo} = require('../../equipe/testes/desempenho-treino/correcao-b.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
// Base: 1.12.390/496, a referência assinada e o canônico instalado no Xiaomi do Tiago. No aparelho, cada correção por área soma 1 à
// compilação e à sequência: sobre a 1.12.390/496, esta sozinha dá 1.12.391/497; depois da do #341 (1.12.391/497), dá 1.12.392/498.
assert.equal(ref.id, 'pacote-1-12-390-historico-de-cinco-instalacoes');
assert.equal(ref.impressao, '4f543727aa8984e6f27f4ed8478c6fefaac154ce5048e9d828b66743693a2406');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.390/496');
assert.equal(m.canonico.versao, '1.12.390');

const page = 'professor.html', id = 'ap-workout-timed-series';
const codigo = prototipo();
assert(!/<\/script/i.test(codigo));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + codigo + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-areas-alunos-rapidas',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Volta ao app mais rápida com vários alunos',
  notes: 'No aparelho do professor, ao preparar a área online de cada aluno (o que vai para o celular dele), o catálogo de exercícios ' +
    'passa a ser montado uma vez por aluno, em vez de duas vezes por exercício de cada ficha. Isso acontece depois de cada volta ao ' +
    'app e de cada alteração, para todos os alunos com ficha. A área de cada aluno fica idêntica; nada fica guardado de uma vez ' +
    'para a outra. Não grava nada e não muda dados, alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ' +
    'ap-workout-timed-series muda: o código das séries por tempo fica igual e o trecho novo entra no fim.',
  changes};
const nome = 'AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: com cerca de 10 alunos com ficha (10 treinos de 5 a 7 exercícios), a ficha trava depois do desbloqueio. Depois da medição, sobre o passo seguinte ao #341 (não remontar sem necessidade as áreas online dos alunos): "Em faz arrumar". Sem mesclar, assinar ou publicar.',
    aprovado_por: 'Autorização do Tiago (21/12/2026) para preparar o passo seguinte ao #341 em PR de rascunho. Aprovação final: "Pode mesclar e assinar as duas correções" (21/12/2026). Publicação: nenhuma (só professor); instalação a cargo do Tiago.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco a montagem única do catálogo durante cada APStudentModel.makeArea (workoutAppCatalogExercise e workoutCatalogSameName lembram o resultado só enquanto a área de um aluno é montada). O código das séries por tempo fica intacto no início. A área enviada a cada aluno sai idêntica; não grava nada; não altera dados, alarmes, descanso, cronômetros, notificações nem Firebase.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes', 'antes', b.hash, 'depois', L.sha256(content));
}
