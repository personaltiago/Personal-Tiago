'use strict';
// Gera a correção por área "professor-video-apagado-libera" (agenda-patch/2, área professor, módulo exercicios) sobre a REFERÊNCIA do
// manifesto. Muda só ap-workout-previous-series em professor.html, o bloco da correção "Apagar exercício do catálogo" (que marca o
// apagado com catalogRemoved e mantém as fichas): o conteúdo dele na referência fica intacto, no início, e
// tools/video-apagado-libera/trecho.js entra depois. O APK só aceita, na área Professor · Exercícios, os blocos de
// UpdateAreaPatch.java (ap-video-duplicates-ui não está entre eles); por isso o embrulho mora aqui e entra no DOMContentLoaded.
// O trecho faz o exercício apagado do catálogo liberar o vídeo: as cópias dele nas fichas deixam de contar como "outro exercício"
// na busca de vídeo repetido. Não grava nada e não toca em dados, alarmes, descansos, cronômetros, notificações nem Firebase.
// Uso: node tools/video-apagado-libera/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/video-apagado-libera/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
// Proposta sobre a 1.12.389/495 e assinada (#342); a referência passou à 1.12.390/496 (#334), com professor.html idêntico
// byte a byte, então o arquivo gerado (e o assinado) é o mesmo: o hash do bloco é conferido abaixo.
assert.equal(ref.id, 'pacote-1-12-390-historico-de-cinco-instalacoes');
assert.equal(ref.impressao, '4f543727aa8984e6f27f4ed8478c6fefaac154ce5048e9d828b66743693a2406');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.390/496');

const page = 'professor.html', id = 'ap-workout-previous-series';
const trecho = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8').trim();
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
// Os mesmos hashes do arquivo assinado (conteudo-50803468934-1).
assert.equal(b.hash, 'cca5ca30dd6e3ae18799796babbb5804e998fc3c2b6b05cfcc30140708cae8ee');
assert.equal(L.sha256(content), 'dae0f9907dfe2bc94afffe044a677ae44673ae25a9eeeb290c4abfe702ecb405');
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-video-apagado-libera',
  area: 'professor', module: 'exercicios', version: '1.0.0', title: 'Exercício apagado libera o vídeo',
  notes: 'Quando um exercício é apagado do catálogo, o vídeo dele fica livre para outro exercício. Antes, se o apagado estava em ' +
    'alguma ficha, o aviso de vídeo repetido continuava apontando para ele e o exercício novo não salvava. As fichas, o histórico e ' +
    'o vídeo dentro delas não mudam. Exercícios que continuam no catálogo ou nas fichas seguem bloqueando o mesmo vídeo, como no 1.12.381. ' +
    'Não grava nada e não muda dados, alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ap-workout-previous-series ' +
    '(o da correção "Apagar exercício do catálogo") muda: o código atual fica igual e o trecho novo entra no fim.',
  changes};
const nome = 'AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: tinha dois exercícios semelhantes com nomes diferentes; apagou o antigo, que tinha o link, para usar o de nome mais técnico, e ao pôr o link no novo o app dizia que já estava em uso no outro. "Teoricamente eu já apaguei, então ele teria que ficar disponível."',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026). Só preparo em PR de rascunho; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Continua a correção protegida "Apagar exercício do catálogo" (dona deste bloco e do catalogRemoved): acrescenta ao fim do bloco, intacto no início, um embrulho de APVideoDuplicates.find, instalado no DOMContentLoaded (o modelo carrega depois deste bloco), que tira da busca de vídeo repetido os exercícios apagados do catálogo e as cópias deles nas fichas. O aviso do 1.12.202 e o bloqueio do 1.12.381 (ap-video-duplicates-ui) não mudam e passam a usar a busca nova pelo nome global. Não grava nada; não altera dados, alarmes, descanso, cronômetros, notificações nem Firebase.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
