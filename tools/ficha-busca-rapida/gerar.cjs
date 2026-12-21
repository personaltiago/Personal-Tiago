'use strict';
// Gera a correção por área "professor-ficha-busca-rapida" (agenda-patch/2, área professor, módulo exercicios) sobre a REFERÊNCIA do
// manifesto. Muda só ap-cardio-teacher em professor.html: o conteúdo do bloco na referência fica intacto, no início, e o protótipo A
// (equipe/testes/desempenho-treino/prototipos/a-chave-de-busca.js, sem as linhas de comentário) entra depois dele.
// O protótipo memoriza workoutSearchKey, função pura usada pela busca do catálogo de exercícios. Não grava nada e não toca em dados,
// alarmes, descansos, cronômetros, notificações nem Firebase. Pedido e testes: equipe/relatorios/2026-12-21-claude-revisao-cruzada-ficha.md.
// Uso: node tools/ficha-busca-rapida/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/ficha-busca-rapida/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
// Base: 1.12.390/496, a referência assinada e o canônico instalado no Xiaomi do Tiago (confirmação de 21/12/2026). O professor.html
// da 1.12.389 e o da 1.12.390 são idênticos byte a byte, então o "antes" e o arquivo da correção não mudaram ao trocar a base.
// No aparelho, UpdateAreaPatch.apply soma 1 à compilação e à sequência: instalar sobre a 1.12.390/496 dá 1.12.391/497; desinstalar
// dá 1.12.392/498; reinstalar, 1.12.393/499. Depois de instalada, o próximo pacote completo precisa de número maior que o do aparelho
// e de conter este trecho (senão a Central o mostra como "numeração igual" ou "versão anterior" e ele retira a correção).
assert.equal(ref.id, 'pacote-1-12-390-historico-de-cinco-instalacoes');
assert.equal(ref.impressao, '4f543727aa8984e6f27f4ed8478c6fefaac154ce5048e9d828b66743693a2406');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.390/496');
assert.equal(m.canonico.versao, '1.12.390');

const page = 'professor.html', id = 'ap-cardio-teacher';
const prototipo = fs.readFileSync('equipe/testes/desempenho-treino/prototipos/a-chave-de-busca.js', 'utf8')
  .split('\n').filter(l => !l.startsWith('//')).join('\n').trim();
assert(!/<\/script/i.test(prototipo));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + prototipo + '\n';
// Os mesmos hashes medidos e testados nos PRs #334, #340 e #341 (iguais na 1.12.389 e na 1.12.390).
assert.equal(b.hash, '9f732c18c892a0e2cae6ff0937912ff0b843ee9143f75640e59449150a379ccc');
assert.equal(L.sha256(content), 'd6493a7849d15ffdefc956c15628e8e49d684dedfc8e43074d680afd5e28ea3d');
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-ficha-busca-rapida',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Ficha de treino mais rápida ao voltar ao app',
  notes: 'No aparelho do professor, a busca do catálogo de exercícios passa a lembrar a forma normalizada de cada nome já visto ' +
    '(sem acentos, minúsculas, espaços únicos), em vez de refazê-la milhares de vezes a cada desenho da ficha e a cada atualização ' +
    'das áreas online dos alunos. A ficha, as orientações, os vídeos e o que vai para o celular dos alunos ficam iguais. ' +
    'Não grava nada e não muda dados, alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ap-cardio-teacher muda: ' +
    'o código do cardio fica igual e o trecho novo entra no fim.',
  changes};
const nome = 'AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: na ficha de treino, a rolagem e o botão Voltar ficam sem resposta depois do desbloqueio; investigar e preparar as correções separadas, com testes comparativos, preservando alarmes, descansos, notificações, históricos e dados. Depois da revisão cruzada com o #340: "Autorizo preparar a correção por área em rascunho". Base: a 1.12.390/496 instalada no Xiaomi ("Meu Xiaomi já está na 1.12.390/496"); instalada sobre ela, a correção leva o aparelho à 1.12.391/497.',
    aprovado_por: 'Autorização do Tiago (21/12/2026) só para preparar a correção por área em PR de rascunho; depois, no mesmo dia: "Atualize a referência, o gerador e a autorização para essa versão [1.12.390/496], considerando que a instalação da correção resulta na 1.12.391/497… Mantenha o rascunho sem mesclar nem assinar até minha aprovação final." Aprovação final: "Pode mesclar e assinar as duas correções" (21/12/2026). Publicação: nenhuma (só professor); instalação a cargo do Tiago.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco a memorização de workoutSearchKey (até 20.000 textos), que todas as buscas do catálogo usam pelo nome global. O código do cardio fica intacto no início. Não grava nada; não altera dados, alarmes, descanso, cronômetros, notificações nem Firebase.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
