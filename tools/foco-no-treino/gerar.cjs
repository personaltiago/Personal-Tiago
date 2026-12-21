'use strict';
// Gera a correção por área "professor-foco-no-treino" (agenda-patch/2, área professor, módulo alunos) sobre a REFERÊNCIA do manifesto.
// Muda só ap-student-archive em professor.html: o conteúdo do bloco na referência fica intacto, no início, e o protótipo C
// (equipe/testes/desempenho-treino/prototipos/c-foco-no-treino.js, sem as linhas de comentário) entra depois dele.
// O protótipo faz a publicação das áreas online dos alunos (o que vai para o celular de cada um) reaproveitar, enquanto a ficha de um
// dia com treino presencial ATIVO está aberta, a última área que ela mesma montou nesta abertura do app, em vez de remontar a de todos
// os alunos a cada desbloqueio e alteração. Quando o treino é finalizado ou parado, a ficha do dia fecha ou o app reabre, a próxima
// publicação monta tudo de novo com os dados atuais. Não grava nada e não muda dados, alarmes, descansos, cronômetros, notificações
// nem Firebase. Independente das correções do #341 (ap-cardio-teacher), #344 (ap-workout-timed-series) e #342 (ap-workout-previous-series).
// Pedido e testes: equipe/relatorios/2026-12-21-claude-foco-no-treino.md.
// Uso: node tools/foco-no-treino/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/foco-no-treino/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
const {prototipo} = require('../../equipe/testes/desempenho-treino/correcao-c.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
// Base: 1.12.390/496, a referência assinada e o canônico registrado. No Xiaomi do Tiago já estão as correções do #341 e do #344
// (1.12.392/498, confirmado por captura de tela em 21/12/2026); esta correção leva a 1.12.393/499. Sozinha sobre a 390: 1.12.391/497.
assert.equal(ref.id, 'pacote-1-12-390-historico-de-cinco-instalacoes');
assert.equal(ref.impressao, '4f543727aa8984e6f27f4ed8478c6fefaac154ce5048e9d828b66743693a2406');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.390/496');
assert.equal(m.canonico.versao, '1.12.390');

const page = 'professor.html', id = 'ap-student-archive';
const codigo = prototipo();
assert(!/<\/script/i.test(codigo));
assert(!/localStorage|sessionStorage|indexedDB|setTimeout|setInterval|fetch\(|XMLHttpRequest|Android|\.stage\(|syncNativeAlarms/.test(codigo), 'o trecho não pode gravar, agendar, usar rede, ponte Android, envio ou alarmes');
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + codigo + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-foco-no-treino',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Foco no treino presencial',
  notes: 'Enquanto um treino presencial está ativo e a ficha do dia está aberta, o app do professor deixa de remontar a ficha online ' +
    'de todos os alunos a cada desbloqueio e alteração: repete o que já tinha enviado, então nada novo sobe nesse intervalo. Quando o ' +
    'treino é finalizado ou parado, a ficha do dia é fechada ou o app é reaberto, a próxima atualização monta tudo de novo com os ' +
    'dados atuais e envia. Mudanças feitas durante o treino presencial (por exemplo, a carga do próprio aluno) sobem depois dele. ' +
    'Não grava nada e não muda dados, alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ap-student-archive ' +
    'muda: o código dele fica igual e o trecho novo entra no fim.',
  changes};
const nome = 'AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: depois de instalar as correções do #341 e do #344 (1.12.392), ainda há uma travada pequena só ao voltar do bloqueio com o treino presencial do aluno aberto; "a lógica do aplicativo era se manter focado só ali no treino dele [...] finalizou o treino do aluno presencial aí beleza ele pode carregar as outras coisas". Depois da investigação e dos testes isolados ("pode fazer [...] faça todos os testes que precisar"): "Pode fazer a correção C em rascunho". Sem mesclar, assinar ou publicar.',
    aprovado_por: 'Autorização do Tiago (21/12/2026) para preparar a correção C em PR de rascunho (#346). Aprovação final: "Pode mesclar" (21/12/2026). Publicação: nenhuma (só professor); instalação a cargo do Tiago.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco o embrulho de APStudentModel.makeArea (instalado no DOMContentLoaded, por fora de todos os outros embrulhos): com a ficha do dia aberta e a execução presencial ativa, a publicação reaproveita a última área que ela mesma montou para cada aluno (memória por objeto de ajudantes; outros chamadores nunca a recebem); fora disso monta de novo e guarda. O código de arquivamento de alunos fica intacto no início. Não grava nada; não altera dados, alarmes, descanso, cronômetros, notificações nem Firebase.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes', 'antes', b.hash, 'depois', L.sha256(content));
}
