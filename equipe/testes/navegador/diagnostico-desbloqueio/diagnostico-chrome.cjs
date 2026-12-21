'use strict';
// Teste no Chromium da correção "professor-diagnostico-desbloqueio": só mede o desbloqueio, não muda comportamento.
// Página real do professor (referência do manifesto + a correção, montada pela mesma regra do UpdateAreaPatch), sem dado de aluno,
// sem rede. Os dados usados são fictícios, criados só na memória da página.
// Uso: node equipe/testes/navegador/diagnostico-desbloqueio/diagnostico-chrome.cjs [correcao.agenda.json] [--telas <pasta>]
// CONTROLE: na referência sem a correção não existe cartão nem medição, e o roteiro precisa reprovar.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const correcaoArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-Professor-Diagnostico-Desbloqueio-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function abrirPagina(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', deviceScaleFactor: 2});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept());
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://agenda.test/', {waitUntil: 'load', timeout: 90000});
  await page.waitForTimeout(1500);
  return {ctx, page, erros};
}

// Um desbloqueio simulado: o aparelho volta a ficar visível (visibilitychange), como o app recebe ao desbloquear.
const desbloquear = page => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
// Resultado observável do app, sem a chave de medições: o banco e o Painel têm de ser idênticos com e sem a correção.
const observavel = page => page.evaluate(() => {
  const banco = localStorage.getItem(DB_KEY) || '';
  const chaves = Object.keys(localStorage).filter(k => k !== 'ap-diag-desbloqueio-v1').sort();
  return {banco, chaves, painel: (document.getElementById('screen-dashboard') || {innerHTML: ''}).innerHTML.replace(/\d{1,2}:\d{2}/g, 'HH:MM')};
});

async function roteiro(browser, html) {
  const {ctx, page, erros} = await abrirPagina(browser, html);
  // Dados fictícios só na memória: alguns alunos e aulas, para o Painel desenhar algo.
  await page.evaluate(() => {
    state.students = Array.from({length: 40}, (_, i) => ({id: 'a' + i, name: 'Aluno Teste ' + i, studentType: 'presencial'}));
    save(); renderAll();
  });
  const antes = await observavel(page);

  conferir('medidores instalados (atualizar, desenhar, alarmes, relógio)',
    JSON.stringify(await page.evaluate(() => APDiagDesbloqueio.instalados().sort())) === JSON.stringify(['refreshAgendaState', 'renderAll', 'syncNativeAlarms', 'updateClock'].sort()),
    JSON.stringify(await page.evaluate(() => APDiagDesbloqueio.instalados())));

  // Embrulho transparente: mesmo retorno do original e erro repassado sem mudança.
  const transp = await page.evaluate(() => {
    const r = syncNativeAlarms(), orig = window.refreshAgendaState;
    return {retorno: r, ehFuncao: typeof orig === 'function', marcado: orig.__apDiag === true};
  });
  conferir('syncNativeAlarms devolve o mesmo valor de antes (web, sem ponte Android)', transp.retorno === 'web', String(transp.retorno));
  conferir('refreshAgendaState embrulhada e ainda é função', transp.ehFuncao && transp.marcado);

  // Desbloqueios: 3 vezes, com uma travada proposital de ~150 ms dentro da janela do primeiro.
  await page.evaluate(() => showScreen('dashboard'));
  await desbloquear(page);
  const erroRepassado = await page.evaluate(() => {
    const o = window.renderDashboard; window.renderDashboard = function () { throw new Error('erro-de-teste'); };
    let msg = null; try { renderAll(); } catch (e) { msg = e.message; } finally { window.renderDashboard = o; }
    return msg;
  });
  conferir('erro de renderAll dentro da janela chega igual ao chamador (o embrulho não engole nem troca o erro)', erroRepassado === 'erro-de-teste', String(erroRepassado));
  // A travada tem de acontecer numa tarefa real do navegador (setTimeout), como no app: o page.evaluate roda pelo DevTools e não conta como tarefa longa.
  await page.evaluate(() => { setTimeout(() => { const t = performance.now(); while (performance.now() - t < 150); }, 50); });
  await page.waitForTimeout(4600);
  await desbloquear(page); await page.waitForTimeout(4600);
  await desbloquear(page); await page.waitForTimeout(4600);
  const lista = await page.evaluate(() => APDiagDesbloqueio.lista());
  conferir('3 desbloqueios geram 3 medições', lista.length === 3, String(lista.length));
  const u = lista[0] || {};
  conferir('mediu atualizar, desenhar e alarmes (chamadas > 0)', u.atualizarN >= 1 && u.desenharN >= 1 && u.alarmesN >= 1, JSON.stringify(u));
  conferir('tempos são números finitos e não negativos', ['atualizarMs', 'desenharMs', 'alarmesMs'].every(k => Number.isFinite(u[k]) && u[k] >= 0), JSON.stringify(u));
  conferir('a travada proposital de 150 ms foi detectada', (u.travadas || []).some(x => x >= 100) || (u.travadaTotalMs >= 100), JSON.stringify(u.travadas));
  conferir('motivo registrado', ['desbloqueio', 'atualizar'].includes(u.motivo), String(u.motivo));

  // Banco medido uma vez, sem nomes: só contagens e tamanhos.
  const dados = await page.evaluate(() => JSON.parse(localStorage.getItem('ap-diag-desbloqueio-v1') || '{}'));
  conferir('banco medido uma vez (tamanho, leitura, contagens)', !!dados.base && Number.isFinite(dados.base.bancoKB) && Number.isFinite(dados.base.leituraMs) && dados.base.alunos === 40, JSON.stringify(dados.base));
  const bruto = await page.evaluate(() => localStorage.getItem('ap-diag-desbloqueio-v1') || '');
  conferir('a chave de medições não contém nomes nem dados de aluno', !/Aluno Teste|name|nome/i.test(bruto), bruto.slice(0, 200));
  conferir('a chave de medições é pequena (< 8 KB)', bruto.length < 8192, String(bruto.length));

  // O app não muda: banco, chaves e Painel iguais aos da referência (comparado fora, no final).
  const depois = await observavel(page);
  conferir('o banco não foi alterado pelos desbloqueios', depois.banco === antes.banco);
  conferir('nenhuma chave nova além da de medições', JSON.stringify(depois.chaves) === JSON.stringify(antes.chaves), JSON.stringify(depois.chaves.filter(k => !antes.chaves.includes(k))));

  // Cartão na tela Mais.
  await page.evaluate(() => showScreen('more')); await page.waitForTimeout(500);
  const cartao = await page.evaluate(() => { const c = document.getElementById('apDiagDesbloqueio'); return {existe: !!c, botoes: c ? [...c.querySelectorAll('button')].map(b => b.textContent) : [], resumo: (document.getElementById('apDiagResumo') || {}).textContent || ''}; });
  conferir('cartão no fim da tela Mais com 3 botões', cartao.existe && cartao.botoes.length === 3, JSON.stringify(cartao));
  conferir('resumo mostra 3 medições', /3 medições/.test(cartao.resumo), cartao.resumo);
  if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.evaluate(() => document.getElementById('apDiagDesbloqueio').scrollIntoView()); await page.screenshot({path: path.join(telas, 'cartao.png')}); }
  const alvo = await page.evaluate(() => { const b = [...document.querySelectorAll('#apDiagDesbloqueio button')][0].getBoundingClientRect(); return {h: b.height}; });
  conferir('botões com altura de toque >= 44 px', alvo.h >= 44, String(alvo.h));

  // Copiar: sem permissão de área de transferência no teste, cai no campo de texto selecionável.
  await page.evaluate(() => { [...document.querySelectorAll('#apDiagDesbloqueio button')].find(b => /Copiar/.test(b.textContent)).click(); });
  await page.waitForTimeout(600);
  const rel = await page.evaluate(() => { const t = document.getElementById('apDiagTexto'); return {valor: t.value, oculto: t.hidden}; });
  conferir('relatório gerado com cabeçalho, banco e medições', /Diagnóstico do desbloqueio/.test(rel.valor) && /Banco: \d+ KB/.test(rel.valor) && /Medições: 3/.test(rel.valor) && /Mediana:/.test(rel.valor), rel.valor.slice(0, 300));
  conferir('relatório sem nomes de alunos', !/Aluno Teste/.test(rel.valor));

  // Apagar: remove só a chave de medições.
  const bancoAntesApagar = await page.evaluate(() => localStorage.getItem(DB_KEY));
  await page.evaluate(() => { [...document.querySelectorAll('#apDiagDesbloqueio button')].find(b => /Apagar/.test(b.textContent)).click(); });
  await page.waitForTimeout(300);
  const apos = await page.evaluate(() => ({chave: localStorage.getItem('ap-diag-desbloqueio-v1'), banco: localStorage.getItem(DB_KEY)}));
  conferir('Apagar medições remove só a chave de medições', apos.chave === null && apos.banco === bancoAntesApagar);

  // Medir o banco agora.
  await page.evaluate(() => { [...document.querySelectorAll('#apDiagDesbloqueio button')].find(b => /Medir/.test(b.textContent)).click(); });
  await page.waitForTimeout(300);
  conferir('Medir o banco agora grava a base', await page.evaluate(() => !!JSON.parse(localStorage.getItem('ap-diag-desbloqueio-v1') || '{}').base));

  // Custo do embrulho: chamadas repetidas de syncNativeAlarms com e sem embrulho, fora de janela de medição.
  const custo = await page.evaluate(() => {
    const emb = window.syncNativeAlarms; const orig = emb; const N = 300;
    const t0 = performance.now(); for (let i = 0; i < N; i++) emb(); const dt = (performance.now() - t0) / N;
    return dt;
  });
  conferir('chamada embrulhada fora da janela custa < 1 ms', custo < 1, String(custo));

  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const m = L.lerJson(path.join(root, 'equipe/canonico/manifesto.json')), base = L.referenciaEfetiva(m);
  const correcao = L.lerJson(correcaoArq), montado = L.aplicarCorrecao(base, correcao);
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Referência ' + base.version + '/' + base.sequence + ' + ' + correcao.id + ' ' + correcao.version);
    await roteiro(browser, montado.files['professor.html']);
    // Equivalência: a mesma sequência (dados fictícios, 3 desbloqueios) na referência e na página com a correção dá o mesmo banco e o mesmo Painel.
    const equiv = async html => {
      const {ctx, page} = await abrirPagina(browser, html);
      await page.evaluate(() => { state.students = Array.from({length: 40}, (_, i) => ({id: 'a' + i, name: 'Aluno Teste ' + i, studentType: 'presencial'})); save(); renderAll(); });
      for (let i = 0; i < 3; i++) { await desbloquear(page); await page.waitForTimeout(4600); }
      const r = await observavel(page); await ctx.close(); return r;
    };
    const comC = await equiv(montado.files['professor.html']), semC = await equiv(base.files['professor.html']);
    conferir('equivalência: o banco depois de 3 desbloqueios é igual ao da referência', comC.banco === semC.banco);
    conferir('equivalência: o Painel desenhado é igual ao da referência', comC.painel === semC.painel, comC.painel.length + ' x ' + semC.painel.length);
    conferir('equivalência: as chaves do armazenamento são as mesmas (fora a de medições)', JSON.stringify(comC.chaves) === JSON.stringify(semC.chaves));
    const reais = falhas; mudo = true; falhas = 0;
    try { await roteiro(browser, base.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor da referência ' + base.version + ' sem a correção');
    conferir('controle: sem a correção o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
