'use strict';
// Nada se perde (3º defeito, achado em 22/12/2026; já existia na 1.12.409). O outro aparelho mudou a conta; este tem alteração, reúne os
// dados e envia; durante o envio entra mais uma gravação neste aparelho, do professor ou do próprio app (um feedback que chega). O que
// tinha vindo do outro aparelho era apagado da conta e de todos os aparelhos, com 0 conflitos e sem aviso.
// O aparelhos.test.cjs compara a versão nova com a anterior e não acusava: as duas tinham o mesmo defeito. Este teste NÃO compara
// versões: acompanha cada registro pelo id (registros.cjs) e exige o que o professor espera. Os CONTROLES rodam o mesmo pacote sem a
// correção e têm de reprovar.
// Sobra conhecida: a conta aceita o envio e o aparelho não chega a saber (o Android encerra o app, ou a internet cai na resposta). Nada se
// perde, mas um registro apagado logo depois pode voltar e um campo mudado outra vez pode pedir uma escolha. Até a 1.12.410 isso valia para
// qualquer envio assim. Da 1.12.411 em diante o aparelho reconhece o próprio envio na volta, e só sobra o caso em que OUTRO aparelho já
// enviou por cima antes de ele voltar. Só nesses roteiros isso é tolerado, e o teste mostra quantos foram.
// Dados FICTÍCIOS, sem rede e sem navegador.
// Uso: PACOTE=<arquivo.agenda.json> [ROTEIROS=n] [SEMENTE=n] node --test equipe/testes/sincronizacao-leve/nada-se-perde.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict');
const {ANTIGO, NOVO, comBloco} = require('./comum.cjs'), {APK, ENVIO, AUTORES, FINS, CORRECAO, umEnvio, rodada, exigir} = require('./registros.cjs');
const N = Number(process.env.ROTEIROS) || 120, S0 = Number(process.env.SEMENTE) || 1000;

// O pacote testado sem a correção: a base guardada volta a ser sempre a reunião enviada.
const semCorrecao = () => comBloco(NOVO, 'ap-teacher-sync-core', s => { assert.equal(s.split(CORRECAO).length, 2, 'o pacote testado não tem a correção'); return s.replace(CORRECAO, 'bs=y;'); });

const casos = async pacote => { const r = []; for (const ponto of ENVIO) for (const autor of AUTORES) for (const fim of FINS) r.push({caso: [ponto, autor, fim].join(' · '), termina: fim !== FINS[2], ...await umEnvio([pacote, pacote], [APK, APK], {ponto, autor, fim})}); return r; };
test('gravação durante o envio: em 3 pontos, do professor ou do app, com o app aberto, fechado logo depois ou encerrado, nada se perde', async () => {
  const r = await casos(NOVO); assert.equal(r.length, 18);
  for (const {caso, aconteceu, perdidos, voltaram, valores, conflitos} of r) assert.deepEqual({caso, aconteceu, perdidos, voltaram, valores, conflitos}, {caso, aconteceu: true, perdidos: [], voltaram: [], valores: [], conflitos: []});
});
test('CONTROLE: sem a correção, os 12 envios que terminam apagam o que veio do outro aparelho, sem conflito e sem aviso', async () => {
  for (const {caso, termina, aconteceu, perdidos, conflitos} of await casos(semCorrecao())) { assert.ok(aconteceu, caso); assert.equal(perdidos.length > 0, termina, caso); assert.equal(conflitos.length, 0, caso); if (termina) assert.ok(perdidos.every(p => p.startsWith('B')) && perdidos.some(p => p.includes('payments · conta')) && perdidos.some(p => p.includes('students · B na tela')), caso); }
});

// Roteiros sorteados: criar, apagar e mudar nos dois aparelhos, com gravação em qualquer espera do código (banco e rede), outro aparelho
// enviando no meio, app fechado ou encerrado, sem internet, treino e telas de edição abrindo e fechando.
test('dois aparelhos com a versão nova: ' + N + ' roteiros sorteados, nada se perde', async () => exigir(await rodada(N, S0, [NOVO, NOVO])));
test('dois aparelhos com a versão nova, sem interrupções: ' + N + ' roteiros sorteados, nada se perde', async () => exigir(await rodada(N, S0 + 1e5, [NOVO, NOVO], {interrompe: false})));
test('este aparelho com a versão nova e o outro ainda na 1.12.409: ' + N + ' roteiros, gravações durante o envio neste, nada se perde', async () => exigir(await rodada(N, S0 + 2e5, [NOVO, ANTIGO], {grava: ['A']})));
test('CONTROLE: sem a correção, os mesmos roteiros sorteados perdem registros', async () => {
  const t = await rodada(N, S0, [semCorrecao(), semCorrecao()]); console.log('  sem a correção, ' + t.perdidos.length + ' de ' + N + ' roteiros perdem registros'); assert.ok(t.perdidos.length > N * .2);
});
