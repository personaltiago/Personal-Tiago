'use strict';
// Nada se perde com o app presencial (PR #350, agenda-personal-presencial.web.app) como segundo aparelho: os mesmos casos e roteiros do
// nada-se-perde.test.cjs, com os blocos REAIS da página dele (núcleo, ponte e ap-presencial-conta). A página não está neste branch: ela
// é informada, e sem ela o teste falha (não é pulado).
// O app presencial tem uma cópia própria do núcleo, tirada da referência em que foi montado. Com a página informada, o teste exige as
// gravações durante o envio do APK. Se a cópia dela ainda não tem a correção, mostra o que acontece quando é o presencial que envia, e
// exige tudo da mesma página com os dois blocos da sincronização do pacote testado (como ela fica quando for refeita).
// Dados FICTÍCIOS, sem rede e sem navegador; o login é simulado.
// Uso: PACOTE=<arquivo.agenda.json> PRESENCIAL=<index.html> [ROTEIROS=n] [SEMENTE=n] node --test equipe/testes/sincronizacao-leve/nada-se-perde-presencial.cjs
const {test} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), crypto = require('node:crypto');
const {NOVO, bloco, comBloco} = require('./comum.cjs'), {APK, PRESENCIAL, ENVIO, AUTORES, FINS, CORRECAO, umEnvio, rodada, exigir} = require('./registros.cjs');
assert.ok(process.env.PRESENCIAL, 'informe PRESENCIAL=<index.html do app presencial>');
const N = Number(process.env.ROTEIROS) || 120, S0 = Number(process.env.SEMENTE) || 1000, html = fs.readFileSync(process.env.PRESENCIAL, 'utf8'), perfis = [APK, PRESENCIAL], NUCLEO = 'ap-teacher-sync-core', PONTE = 'ap-servidor-firebase';
const pagina = {version: 'app presencial', files: {'professor.html': html}}, corrigida = bloco(pagina, NUCLEO).includes(CORRECAO);
console.log('  app presencial ' + crypto.createHash('sha256').update(html).digest('hex').slice(0, 16) + '…, núcleo ' + (corrigida ? 'COM' : 'SEM') + ' a correção');
// Os quatro avisos que tools/professor-presencial/montar-site.cjs (#350) põe no núcleo: depois de cada trecho, que tem de ser único.
const AVISOS = [['async function I(o=null){if(d||l||!r())return;', 'if(!o&&window.APPresencialConta?.pular())return;'], ['S=(e,a="info")=>{', 'window.APPresencialConta?.aviso(e,a);'],
  ['document.querySelector(".dialog.open', ':not(#workoutStudentDialog):not(#workoutDayDialog)'], ['o.oncomplete=()=>{c=e,', 'window.APPresencialConta?.sincronizou(e.revision),']];
function refeita() {
  const nucleo = AVISOS.reduce((t, [onde, aviso]) => { assert.ok(bloco(pagina, NUCLEO).includes(onde + aviso), 'o app presencial mudou: ' + aviso); assert.equal(t.split(onde).length, 2, 'trecho único no núcleo testado: ' + onde); return t.replace(onde, () => onde + aviso); }, bloco(NOVO, NUCLEO));
  return comBloco(comBloco(pagina, PONTE, () => bloco(NOVO, PONTE)), NUCLEO, () => nucleo);
}
async function casos(p, de) { const r = []; for (const ponto of ENVIO) for (const autor of AUTORES) for (const fim of FINS) r.push({caso: [ponto, autor, fim].join(' · '), ...await umEnvio([NOVO, p], perfis, {de, ponto, autor, fim})}); return r; }
const limpo = ({caso, aconteceu, perdidos, voltaram, valores, conflitos}) => assert.deepEqual({caso, aconteceu, perdidos, voltaram, valores, conflitos}, {caso, aconteceu: true, perdidos: [], voltaram: [], valores: [], conflitos: []});

test('o APK envia e recebe uma gravação no meio, com o app presencial de segundo aparelho: 18 casos, nada se perde', async () => (await casos(pagina, 'A')).forEach(limpo));
test('APK e app presencial: ' + N + ' roteiros sorteados, gravações durante o envio do APK, nada se perde', async () => exigir(await rodada(N, S0, [NOVO, pagina], {perfis, grava: ['A']})));
if (!corrigida) test('o que esta página ainda faz quando é ela que envia (o defeito está na cópia dela do núcleo)', async () => {
  const r = await casos(pagina, 'B'), ruins = r.filter(f => f.perdidos.length || f.valores.length); console.log('  ' + ruins.length + ' de 18 casos; por exemplo: ' + JSON.stringify([ruins[0]?.perdidos, ruins[0]?.valores]));
  assert.ok(ruins.length, 'a página sem a correção deveria mostrar o defeito'); for (const f of ruins) assert.ok(f.perdidos.every(p => !p.includes('· conta')), 'nenhum registro some da conta por causa desta página: ' + f.perdidos);
});
const alvo = corrigida ? pagina : refeita(), nome = corrigida ? '' : ' (refeita com os blocos do pacote testado)';
test('o app presencial' + nome + ' envia e recebe uma gravação no meio: 18 casos, nada se perde', async () => (await casos(alvo, 'B')).forEach(limpo));
test('APK e app presencial' + nome + ': ' + N + ' roteiros sorteados, gravações durante o envio dos dois, nada se perde', async () => exigir(await rodada(N, S0 + 1e5, [NOVO, alvo], {perfis})));
