'use strict';
// Teste no Chromium do 1.12.378 (Financeiro: aba "Sem mensalidade"). Página real do professor, dados fictícios, sem rede, relógio
// simulado. Uso: node equipe/testes/navegador/financeiro-sem-mensalidade-378/financeiro-sem-mensalidade-chrome.cjs [pacote] [--telas <pasta>]
// CONTROLE: o mesmo roteiro no 1.12.377 (anterior à mudança, fixo) precisa reprovar: lá não há a aba.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.378-Financeiro-Sem-Mensalidade-Para-Revisar.agenda.json');
const telas = opt('--telas');
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function abrir(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR', deviceScaleFactor: telas ? 2 : 1});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.clock.install({time: new Date('2026-12-16T12:00:00Z')});
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.clock.runFor(1500);
  return {ctx, page, erros};
}
const foto = async (page, nome) => { if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, nome + '.png')}); } };

async function professor(browser, html) {
  const {ctx, page, erros} = await abrir(browser, html);
  await page.evaluate(() => {
    const aluno = (id, name, extra) => ({id, name, studentType: 'presencial', phone: '', location: '', notes: '', financeEnabled: false, startDate: '', photoDataUrl: '', workoutInactive: false, trainingDocuments: [], ...extra});
    state.students.push(
      aluno('s1', 'Bruno Fictício'),                                                                                  // financeiro desligado
      aluno('s2', 'Ana Fictícia', {financeEnabled: true, startDate: '2026-11-01', dueDate: '2026-12-20', monthlyValue: ''}), // sem valor
      aluno('s3', 'Carla Fictícia', {financeEnabled: true, startDate: '2026-11-01', dueDate: '2026-12-22', monthlyValue: '200'}), // completo
      aluno('s4', 'Davi Arquivado', {archived: true}),                                                                // arquivado: fora
      aluno('s5', 'Elisa Fictícia', {financeEnabled: false, startDate: '2026-10-05', dueDate: '2026-12-05', monthlyValue: '180', paymentOverdue: true, overdueDueDate: '2026-12-05'}));
    save(); showScreen('finance');
  });
  await page.clock.runFor(400);
  const aba = await page.evaluate(() => { const b = document.querySelector('.finance-tabs [data-finance-view="missing"]'); return b ? {texto: b.textContent.trim(), n: document.getElementById('financeMissingTabCount')?.textContent, alerta: b.classList.contains('has-missing')} : null; });
  conferir('aba "Sem mensalidade" no Financeiro com 3 alunos (destacada)', aba && /Sem mensalidade/.test(aba.texto) && aba.n === '3' && aba.alerta, JSON.stringify(aba));
  const aviso = await page.evaluate(() => { const a = document.querySelector('.finance-missing-alert'); return a && !a.hidden ? a.textContent : null; });
  conferir('aviso "3 alunos sem mensalidade · Ver" logo abaixo das abas', /3 alunos sem mensalidade/.test(aviso || ''), String(aviso));
  await page.evaluate(() => document.querySelector('.finance-tabs').scrollIntoView({block: 'start'})); await page.evaluate(() => scrollBy(0, -90));
  await foto(page, 'financeiro-abas');
  await page.click('.finance-missing-alert'); await page.clock.runFor(300);
  conferir('tocar no aviso abre a aba e o aviso some', await page.evaluate(() => financeView === 'missing' && document.querySelector('.finance-missing-alert').hidden));
  const lista = await page.evaluate(() => ({titulo: document.getElementById('financeListTitle').textContent, ativa: document.querySelector('[data-finance-view="missing"]').classList.contains('active'),
    outras: [...document.querySelectorAll('.finance-tabs [data-finance-view]:not([data-finance-view="missing"]).active')].length,
    cartoes: [...document.querySelectorAll('#financeList .finance-missing-card')].map(c => c.querySelector('.finance-profile').textContent + '=' + c.querySelector('.finance-state').textContent.trim())}));
  conferir('lista: Ana (sem valor), Bruno e Elisa (sem mensalidade cadastrada), em ordem; Carla e o arquivado fora',
    JSON.stringify(lista.cartoes) === JSON.stringify(['Ana Fictícia=Sem valor da mensalidade', 'Bruno Fictício=Sem mensalidade cadastrada', 'Elisa Fictícia=Sem mensalidade cadastrada']), JSON.stringify(lista));
  conferir('título "Alunos sem mensalidade" e só esta aba ativa', lista.titulo === 'Alunos sem mensalidade' && lista.ativa && lista.outras === 0, JSON.stringify(lista));
  await foto(page, 'sem-mensalidade-lista');
  // Bruno: abre o formulário, erros de validação, salva.
  const card = n => '#financeList .finance-missing-card[data-student-id="' + n + '"]';
  await page.click(card('s1') + ' .finance-actions [data-missing-open]'); await page.clock.runFor(200);
  conferir('tocar abre vencimento e valor no próprio cartão', await page.locator(card('s1') + ' [data-missing-form]').count() === 1);
  await page.click(card('s1') + ' button[type=submit]'); await page.clock.runFor(100);
  const e1 = await page.textContent(card('s1') + ' .finance-missing-error');
  await page.fill(card('s1') + ' input[name=due]', '2026-12-28'); await page.fill(card('s1') + ' input[name=value]', 'abc');
  await page.click(card('s1') + ' button[type=submit]'); await page.clock.runFor(100);
  const e2 = await page.textContent(card('s1') + ' .finance-missing-error');
  await page.fill(card('s1') + ' input[name=value]', '15');
  const limpa = await page.locator(card('s1') + ' .finance-missing-error').isHidden();
  conferir('ao corrigir o campo, a mensagem de erro some', limpa);
  conferir('sem data: pede o vencimento; valor inválido: pede o valor', /vencimento/.test(e1) && /valor da mensalidade/.test(e2), e1 + ' | ' + e2);
  const naoSalvou = await page.evaluate(() => state.students.find(s => s.id === 's1').financeEnabled);
  conferir('com erro nada é gravado', naoSalvou === false);
  await page.fill(card('s1') + ' input[name=value]', '150,00');
  await foto(page, 'sem-mensalidade-formulario');
  await page.click(card('s1') + ' button[type=submit]'); await page.clock.runFor(400);
  const b = await page.evaluate(() => { const s = state.students.find(x => x.id === 's1'); const g = JSON.parse(localStorage.getItem(DB_KEY)).students.find(x => x.id === 's1');
    return {s: {f: s.financeEnabled, d: s.dueDate, v: s.monthlyValue, i: s.startDate, r: s.paymentReminderDays}, gravado: g.financeEnabled === true && g.dueDate === '2026-12-28', hist: state.history[0]?.text,
      n: document.getElementById('financeMissingTabCount').textContent, nomes: [...document.querySelectorAll('#financeList .finance-profile')].map(x => x.textContent)}; });
  conferir('salvar: financeiro ligado, vence 28/12, R$ 150,00, início hoje, lembrete 3 dias, gravado', JSON.stringify(b.s) === JSON.stringify({f: true, d: '2026-12-28', v: '150,00', i: '2026-12-16', r: 3}) && b.gravado, JSON.stringify(b));
  conferir('Bruno sai da lista (2 restantes) e fica no histórico', b.n === '2' && !b.nomes.includes('Bruno Fictício') && /Mensalidade cadastrada · Bruno/.test(b.hist || ''), JSON.stringify(b));
  // Elisa: tinha dados antigos (início, vencimento, valor, atraso marcado) com o financeiro desligado: preenche com o que já havia.
  await page.click(card('s5') + ' .finance-actions [data-missing-open]'); await page.clock.runFor(200);
  const pre = await page.evaluate(n => ({d: document.querySelector(n + ' input[name=due]').value, v: document.querySelector(n + ' input[name=value]').value}), card('s5'));
  conferir('formulário já vem com o vencimento e o valor que existiam', pre.d === '2026-12-05' && pre.v === '180', JSON.stringify(pre));
  await page.fill(card('s5') + ' input[name=due]', '2027-01-05'); await page.click(card('s5') + ' button[type=submit]'); await page.clock.runFor(400);
  const el = await page.evaluate(() => { const s = state.students.find(x => x.id === 's5'); return {i: s.startDate, atraso: s.paymentOverdue, od: s.overdueDueDate}; });
  conferir('Elisa: mantém o início antigo e zera o atraso antigo', el.i === '2026-10-05' && el.atraso === false && el.od === '', JSON.stringify(el));
  // Cancelar e busca.
  await page.click(card('s2') + ' .finance-actions [data-missing-open]'); await page.clock.runFor(100);
  await page.click(card('s2') + ' [data-missing-cancel]'); await page.clock.runFor(100);
  conferir('Cancelar fecha sem gravar', await page.locator('#financeList [data-missing-form]').count() === 0 && await page.evaluate(() => state.students.find(x => x.id === 's2').monthlyValue === ''));
  await page.fill('#financeSearch', 'zzz'); await page.dispatchEvent('#financeSearch', 'input'); await page.clock.runFor(300);
  const vazio = await page.textContent('#financeList');
  await page.fill('#financeSearch', ''); await page.dispatchEvent('#financeSearch', 'input'); await page.clock.runFor(300);
  conferir('busca filtra a lista', /Nenhum aluno encontrado/.test(vazio), vazio.slice(0, 120));
  // Todos: Bruno e Elisa agora aparecem; volta para outra aba sem resto da lista nova.
  await page.click('.finance-tabs [data-finance-view="all"]'); await page.clock.runFor(300);
  const todos = await page.evaluate(() => ({nomes: [...document.querySelectorAll('#financeList .finance-card')].map(c => c.textContent), nova: document.querySelectorAll('#financeList .finance-missing-card').length, titulo: document.getElementById('financeListTitle').textContent}));
  conferir('aba Todos mostra Bruno e Elisa e não traz cartões da aba nova', todos.nova === 0 && todos.nomes.some(t => /Bruno/.test(t)) && todos.nomes.some(t => /Elisa/.test(t)) && todos.titulo !== 'Alunos sem mensalidade', JSON.stringify(todos));
  // Ana completa: lista vazia.
  await page.click('.finance-tabs [data-finance-view="missing"]'); await page.clock.runFor(200);
  await page.click(card('s2') + ' .finance-actions [data-missing-open]'); await page.clock.runFor(100);
  await page.fill(card('s2') + ' input[name=value]', '120'); await page.click(card('s2') + ' button[type=submit]'); await page.clock.runFor(400);
  const fim = await page.evaluate(() => ({n: document.getElementById('financeMissingTabCount').textContent, alerta: document.querySelector('[data-finance-view="missing"]').classList.contains('has-missing'), t: document.getElementById('financeList').textContent}));
  conferir('todos completos: "Todos os alunos têm mensalidade." e aba sem destaque', fim.n === '0' && !fim.alerta && /Todos os alunos têm mensalidade/.test(fim.t), JSON.stringify(fim));
  await foto(page, 'sem-mensalidade-vazia');
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.377-Tempo-Do-Cardio-Na-Evolucao-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await professor(browser, pacote.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await professor(browser, anterior.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor do ' + anterior.version + ' (anterior à mudança)');
    conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
