'use strict';
// Confiabilidade do W3 (toques simultâneos em duas janelas) do teste da trava com Web Locks. Dados FICTÍCIOS, conta fictícia, sem rede.
// 1) Repetições independentes do W3 corrigido em seis variações controladas (padrão: 5 de cada = 30):
//    imediata (solta a consulta assim que chega), lenta (solta 3 s depois), atraso antes da chegada (CPU 6x mais lenta: a consulta
//    chega bem depois do "busy", a corrida que derrubou a run 50223013358), ordem invertida dos toques, duas janelas (padrão) e
//    interrupção (a janela que consulta é fechada no meio).
// 2) Controles negativos, só no ambiente do teste:
//    - no navegador: uma terceira página segura a trava da agenda (nenhuma janela consegue consultar: "nenhuma consulta" e
//      "trava presa" têm de ser apontadas);
//    - no avaliador: observações adulteradas com nenhuma consulta, duas consultas, duas janelas vinculadas, trava presa, sem o
//      aviso e gravação duplicada têm de ser reprovadas.
// Uso: node equipe/testes/navegador/trava-web-locks-387/w3-confiabilidade.cjs [pacote] [--por-variacao N]
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const W = require('./trava-chrome.cjs');
const args = process.argv.slice(2), n = Number(args[args.indexOf('--por-variacao') + 1]) || 5;
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.388-Atualizacao-Consolidada-Para-Revisar.agenda.json');
const VARIACOES = [
  ['imediata', {soltarEmMs: 0}], ['lenta', {soltarEmMs: 3000}], ['atraso antes da chegada (CPU 6x)', {cpu: 6}],
  ['ordem invertida', {ordem: 'ba'}], ['duas janelas', {}], ['interrupção no meio', {interromper: true}]];
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + String(detalhe).slice(0, 500))); if (!ok) falhas++; };
const resumo = o => ({dono: o.dono, outra: (o.outra?.texto || '').slice(0, 26), fimDono: (o.donoFim?.texto || '').slice(0, 24), comParada: o.consultasComAPrimeiraParada, total: o.consultasTotal, gravacoes: o.gravacoes?.length, travas: o.travas, ...(o.opcoes?.interromper ? {travaSoltaEmMs: o.travaLiberadaEmMs} : {})});
(async () => {
  const html = JSON.parse(fs.readFileSync(pacoteArq, 'utf8')).files['professor.html'];
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9', '--host-resolver-rules=MAP * ~NOTFOUND'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  const tabela = [];
  try {
    let i = 0;
    for (const [nome, opcoes] of VARIACOES) for (let k = 0; k < n; k++) {
      const t0 = Date.now(), o = await W.observarSimultaneo(browser, html, opcoes), p = W.avaliarW3(o); i++;
      tabela.push({i, variacao: nome, ok: !p.length, ms: Date.now() - t0, ...resumo(o)});
      conferir('W3 #' + i + ' (' + nome + ') ' + JSON.stringify(resumo(o)), !p.length, p.join(' | '));
    }
    // Controle negativo no navegador: trava da agenda segura por uma terceira página durante todo o roteiro.
    const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
    const o = await W.observarSimultaneo(browser, html, {antes: async ({ctx}) => { const p = await ctx.newPage(); await p.goto('https://t.local/?vazio');
      await p.evaluate(nome => new Promise(ok => navigator.locks.request(nome, () => { ok(); return new Promise(() => {}); })), 'agenda-teacher-sync-' + T).catch(() => {}); }});
    const p = W.avaliarW3(o);
    conferir('controle no navegador: trava segura por outra página → o avaliador acusa (nenhuma consulta / roteiro interrompido)', p.some(x => /nenhuma consulta|roteiro interrompido/.test(x)), p.join(' | '));
  } finally { await browser.close(); }
  // Controles negativos do avaliador: cada adulteração precisa ser reprovada; a observação boa precisa passar.
  const boa = {opcoes: {interromper: false}, dono: 'A', outra: {texto: 'Outra janela está sincronizando a agenda.'}, consultasComAPrimeiraParada: 1, donoOcupado: true,
    donoFim: {texto: 'Agenda vinculada à conta.'}, consultasTotal: 1, concorrentes: 0, gravacoes: [null], alunosNaConta: 1, travas: 0, depois: {texto: 'Agenda vinculada à conta.'}, erros: []};
  conferir('avaliador: a observação correta passa', W.avaliarW3(boa).length === 0, W.avaliarW3(boa).join(' | '));
  for (const [nome, mudar, espera] of [
    ['nenhuma consulta', {consultasComAPrimeiraParada: 0, consultasTotal: 0}, /consultas/],
    ['duas consultas simultâneas', {consultasComAPrimeiraParada: 2, consultasTotal: 2, concorrentes: 1}, /concorrente|consultas/],
    ['duas janelas sincronizando', {outra: {texto: 'Agenda vinculada à conta.'}, consultasTotal: 2, gravacoes: [null, 'r1']}, /aviso|consultas|gravações/],
    ['trava que permanece presa', {travas: 1, depois: {texto: 'Outra janela está sincronizando a agenda.'}}, /trava|nova sincronização/],
    ['trava da janela fechada nunca solta', {opcoes: {interromper: true}, donoFim: {texto: 'janela fechada no meio'}, gravacoes: [], travaLiberadaEmMs: null}, /não foi solta/],
    ['ausência do aviso esperado', {outra: {texto: 'Consultando a agenda da sua conta…'}}, /aviso/],
    ['gravação duplicada', {gravacoes: [null, null]}, /gravações/]]) {
    const p = W.avaliarW3({...boa, ...mudar});
    conferir('controle do avaliador: ' + nome + ' → reprovado', p.length > 0 && p.some(x => espera.test(x)), p.join(' | ') || 'aprovado indevidamente');
  }
  const porVar = {}; for (const r of tabela) { const v = porVar[r.variacao] ||= {ok: 0, total: 0, ms: []}; v.total++; v.ok += r.ok; v.ms.push(r.ms); }
  console.log('\nResumo por variação:'); for (const [v, x] of Object.entries(porVar)) console.log('  ' + v + ': ' + x.ok + '/' + x.total + ' (tempo ' + Math.min(...x.ms) + '–' + Math.max(...x.ms) + ' ms)');
  console.log('Repetições: ' + tabela.filter(r => r.ok).length + '/' + tabela.length + ' aprovadas');
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
