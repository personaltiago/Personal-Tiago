'use strict';
// Teste de fumaça de navegador: abre as páginas REAIS do professor e do aluno (referência assinada + correções por área da raiz,
// ver montar-paginas.cjs) em Chromium, com dados 100% fictícios e sem rede (qualquer requisição fora do servidor local é abortada).
// O que ele pega: página que não carrega, erro de JavaScript na inicialização, função ou dependência indefinida, ativação do aluno
// que não conclui, ficha que não desenha, módulo principal que não abre, meta de carga ausente, rolagem horizontal em telas
// estreitas, importação por texto e cópia de treino que deixaram de existir.
// NÃO altera nenhum arquivo do app nem grava dado. Uso:
//   node fumaca.cjs <pasta-com-as-4-paginas>           → suíte (0 = tudo passou)
//   node fumaca.cjs <pasta-com-as-4-paginas> --controle → controles negativos: cada defeito injetado TEM de ser detectado
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const {chromium} = require('playwright');

const dir = process.argv[2];
const MODO_CONTROLE = process.argv.includes('--controle');
if (!dir) { console.error('Informe a pasta com index.html, professor.html, cadastro.html e avaliacoes.html.'); process.exit(2); }
const RAIZ = path.resolve(__dirname, '../../../..');
const TEXTO = fs.readFileSync(path.join(RAIZ, 'equipe/testes/texto-prescricao/exemplo-ficticio.md'), 'utf8');
const PAGINAS = ['index.html', 'professor.html', 'cadastro.html', 'avaliacoes.html'];
const LARGURAS = [360, 390];
const TELAS = ['today', 'week', 'availability', 'followup', 'finance', 'dashboard', 'students', 'workouts', 'settings', 'waitlist', 'history', 'makeup', 'more', 'notices', 'feedback-settings', 'text-size'];
// Funções que o app chama em fluxos principais; "undefined" aqui é a falha que já aconteceu (exLoadGoalText, 1.12.367).
const FUNCOES_PROFESSOR = ['showScreen', 'save', 'renderWorkouts', 'openWorkoutStudent', 'occurrenceKey', 'workoutRestDuration'];
const FUNCOES_ALUNO = ['workoutsForProfile', 'openExerciseHub', 'beginExerciseWorkout', 'exGetSession', 'exSetRowsMarkup', 'route'];

function servir(pasta) {
  const srv = http.createServer((req, res) => {
    const f = path.basename(req.url.split('?')[0]) || 'index.html';
    const arq = path.join(pasta, f);
    if (!PAGINAS.includes(f) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({srv, base: 'http://127.0.0.1:' + srv.address().port})));
}

// Abre uma página com os ouvintes de erro. Só deixa passar o que vem do servidor local.
async function abrir(browser, base, pagina, largura) {
  const ctx = await browser.newContext({viewport: {width: largura, height: 844}, isMobile: true, hasTouch: true, timezoneId: 'America/Cuiaba', locale: 'pt-BR'});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push('pageerror: ' + e.message.slice(0, 220)));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|blocked|ERR_FAILED|invalid form control/i.test(m.text())) erros.push('console: ' + m.text().slice(0, 220)); });
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
  await page.addInitScript(() => { window.open = () => null; });
  await page.clock.install({time: new Date('2026-12-07T12:00:00Z')});
  const resp = await page.goto(base + '/' + pagina, {waitUntil: 'domcontentloaded', timeout: 60000});
  await page.waitForTimeout(1200);
  return {ctx, page, erros, status: resp && resp.status()};
}

const aluno = (id, nome) => ({id, name: nome, studentType: 'presencial', phone: '', location: 'Academia', notes: '', financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', paymentReminderDays: 3, photoDataUrl: '', workoutInactive: false, importedTrainingProfile: null, trainingDocuments: []});
const ficha = () => [{id: 'p1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [{id: 'e1', name: 'Exercício teste', muscles: 'Glúteo', rows: [50, 60, 70].map(load => ({reps: '8-12', load, rest: 60}))}]}]}];

// Cada verificação devolve [] (ok) ou a lista de problemas. A suíte e os controles negativos usam as mesmas funções.
const verificacoes = {
  async professorInicializa(browser, base, largura) {
    const {ctx, page, erros, status} = await abrir(browser, base, 'professor.html', largura);
    const p = [];
    if (status !== 200) p.push('HTTP ' + status);
    const indef = await page.evaluate(nomes => nomes.filter(n => typeof window[n] !== 'function'), FUNCOES_PROFESSOR);
    if (indef.length) p.push('funções indefinidas: ' + indef.join(', '));
    if (!(await page.evaluate(() => typeof state === 'object' && Array.isArray(state.students)))) p.push('state do professor ausente');
    await ctx.close();
    return p.concat(erros);
  },
  async professorTelas(browser, base, largura) {
    const {ctx, page, erros} = await abrir(browser, base, 'professor.html', largura);
    const p = [];
    await page.evaluate(() => {
      const iso = d => d.toISOString().slice(0, 10), hoje = new Date();
      for (let i = 0; i < 6; i++) {
        const id = 's' + i;
        state.students.push({id, name: 'Aluno Fictício ' + i, studentType: i % 3 ? 'regular' : 'online', phone: '65990000' + String(i).padStart(3, '0'), location: 'Academia', notes: '', financeEnabled: true, startDate: iso(new Date(hoje - 86400000 * 90))});
        state.lessons.push({id: 'l' + i, studentId: id, date: iso(hoje), time: String(7 + i).padStart(2, '0') + ':00', duration: 60, type: 'personal', location: 'Academia', lead: 30, repeat: 'weekly', repeatDays: [hoje.getDay()], notes: ''});
      }
      save();
    });
    for (const t of TELAS) {
      const r = await page.evaluate(t => { try { showScreen(t); const s = document.getElementById('screen-' + t); if (!s) return {ausente: true}; return {sobra: document.documentElement.scrollWidth - innerWidth, botoes: s.querySelectorAll('button').length}; } catch (e) { return {erro: e.message}; } }, t);
      await page.waitForTimeout(120);
      if (r.ausente) p.push('tela ausente: ' + t);
      else if (r.erro) p.push('tela ' + t + ': ' + r.erro);
      else { if (r.sobra > 1) p.push('rolagem horizontal da página em ' + t + ' (' + r.sobra + ' px a mais que a tela)'); }
    }
    await ctx.close();
    return p.concat(erros);
  },
  // Percorre os botões não destrutivos de cada tela: pega handler que lança erro ao clicar.
  async professorCliques(browser, base, largura) {
    const {ctx, page, erros} = await abrir(browser, base, 'professor.html', largura);
    const PERIGOSO = /exclu|apag|remov|delet|sair|logout|arquiv|encerr|cancelar aula|limpar|restaur|zerar|resetar|enviar|publicar|sincron|importar|backup|desinstal|bloquear|baixar|compartilh|whatsapp|ligar/i;
    await page.evaluate(() => { state.students.push({id: 's0', name: 'Aluno Fictício', studentType: 'regular', phone: '65990000000', location: 'Academia', notes: '', financeEnabled: true, startDate: '2026-09-01'}); save(); });
    let clicados = 0;
    for (const t of TELAS) {
      const lista = await page.evaluate(t => { showScreen(t); return [...document.getElementById('screen-' + t)?.querySelectorAll('button,[role=button]') || []].map((b, i) => ({i, txt: (b.textContent || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)})); }, t);
      for (const b of lista.slice(0, 25)) {
        if (PERIGOSO.test(b.txt)) continue;
        await page.evaluate(({t, i}) => { const el = [...document.getElementById('screen-' + t)?.querySelectorAll('button,[role=button]') || []][i]; if (el) el.click(); }, {t, i: b.i}).catch(() => {});
        await page.waitForTimeout(50);
        await page.keyboard.press('Escape');
        await page.evaluate(t => { document.querySelectorAll('dialog[open]').forEach(d => d.close && d.close()); try { showScreen(t); } catch (_) {} }, t);
        clicados++;
      }
    }
    await ctx.close();
    return (clicados < 40 ? ['poucos botões clicados (' + clicados + '): a varredura não está cobrindo as telas'] : []).concat(erros);
  },
  async professorCopiarTreino(browser, base, largura) {
    const {ctx, page, erros} = await abrir(browser, base, 'professor.html', largura);
    const p = [];
    await page.evaluate(([a, b]) => { state.students = [a, b]; state.workoutPlans = [{id: 'f1', studentId: 'origem', name: 'Ficha fictícia', visibility: 'always', organization: 'week', startDate: '2026-12-11', days: [{id: 'd', name: 'Dia', weekday: 1, notes: '', bisets: [], exercises: [{id: 'x', name: 'Agachamento', sets: '3', reps: '8-10', rest: '60 s', load: '70'}]}]}]; showScreen('workouts'); renderWorkouts(); }, [aluno('origem', 'Aluna Origem Fictícia'), aluno('destino', 'Aluno Destino Fictício')]);
    await page.waitForTimeout(200);
    if (await page.getByRole('button', {name: 'Copiar ficha completa', exact: true}).count() !== 1) p.push('botão "Copiar ficha completa" ausente na tela de treinos');
    // "Copiar treino" de um dia: entra no menu ⋮ do treino quando ele abre, entre "Orientações do treino" e "Excluir treino".
    await page.evaluate(() => openWorkoutStudent('origem')); await page.waitForTimeout(200);
    await page.locator('#workoutStudentDialog details.workout-day-menu summary').first().click(); await page.waitForTimeout(150);
    const itens = await page.locator('#workoutStudentDialog details.workout-day-menu .workout-day-menu-items .btn').allInnerTexts();
    if (itens.join('|') !== 'Orientações do treino|Copiar treino|Excluir treino') p.push('menu do treino sem "Copiar treino" no lugar certo: ' + itens.join(' / '));
    await ctx.close();
    return p.concat(erros);
  },
  async professorImportarTexto(browser, base, largura) {
    const {ctx, page, erros} = await abrir(browser, base, 'professor.html', largura);
    const p = [];
    if (await page.evaluate(() => typeof window.APTreinoTexto?.abrir) !== 'function') { await ctx.close(); return ['APTreinoTexto ausente'].concat(erros); }
    await page.evaluate(a => { state.students.push(a); state.workoutPlans = []; showScreen('workouts'); openWorkoutStudent('s1'); }, aluno('s1', 'Maria Exemplo da Silva'));
    await page.waitForTimeout(200);
    await page.evaluate(() => APTreinoTexto.abrir());
    await page.waitForTimeout(150);
    await page.fill('#apTextoEntrada', 'Olá, segue o combinado amanhã, até lá então.');
    await page.click('#apTextoLer'); await page.waitForTimeout(150);
    if (!(await page.evaluate(() => /Não encontrei os treinos por dia/.test(document.getElementById('apTextoAviso')?.textContent || '')))) p.push('texto sem treino não gerou o aviso esperado');
    await page.fill('#apTextoEntrada', TEXTO);
    await page.click('#apTextoLer'); await page.waitForTimeout(250);
    const rev = await page.evaluate(() => ({dias: document.querySelectorAll('.ap-texto-dia').length, cria: !!document.querySelector('[data-ap-texto="criar"]') && !document.querySelector('[data-ap-texto="criar"]').disabled, largura: document.getElementById('apTextoDialog').scrollWidth <= innerWidth + 1}));
    if (rev.dias !== 3) p.push('revisão: esperados 3 treinos, achou ' + rev.dias);
    if (!rev.cria) p.push('botão "Criar ficha" indisponível com texto válido');
    if (!rev.largura) p.push('janela de revisão excede a largura da tela');
    if (rev.cria) {
      await page.click('[data-ap-texto="criar"]'); await page.waitForTimeout(400);
      const f = await page.evaluate(() => { const x = state.workoutPlans.at(-1); return x && {aluno: x.studentId, dias: x.days.length}; });
      if (!f || f.aluno !== 's1' || f.dias !== 3) p.push('ficha criada fora do esperado: ' + JSON.stringify(f));
    }
    await ctx.close();
    return p.concat(erros);
  },
  async alunoInicializaEAtiva(browser, base, largura) {
    const {ctx, page, erros, status} = await abrir(browser, base, 'index.html', largura);
    const p = [];
    if (status !== 200) p.push('HTTP ' + status);
    if (await page.evaluate(() => typeof window.APstudentUI?.activate) !== 'function') { await ctx.close(); return ['APstudentUI.activate indefinida: a inicialização do aluno falhou'].concat(erros); }
    const r = await page.evaluate(plans => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'fumaca', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {enabled: true, plans}};
      window.APstudentUI.activate();
      const home = document.body.dataset.view;
      const w = workoutsForProfile();
      openExerciseHub(w[0].id);
      const lista = document.getElementById('exerciseScreen')?.innerText || '';
      beginExerciseWorkout();
      const s = exGetSession();
      return {home, fichas: w.length, lista: lista.includes('Exercício teste'), markup: exSetRowsMarkup(0, s, true)};
    }, ficha());
    if (r.home !== 'home') p.push('ativação não levou à home (view=' + r.home + ')');
    if (r.fichas !== 1) p.push('ficha não apareceu para o aluno (' + r.fichas + ')');
    if (!r.lista) p.push('lista do treino não mostra o exercício da ficha');
    for (const kg of [55, 65, 75]) if (!r.markup.includes('data-meta="' + kg + ' kg"')) p.push('meta de carga ' + kg + ' kg ausente nas séries');
    const indef = await page.evaluate(nomes => nomes.filter(n => typeof window[n] !== 'function'), FUNCOES_ALUNO);
    if (indef.length) p.push('funções indefinidas: ' + indef.join(', '));
    await ctx.close();
    return p.concat(erros);
  },
  async alunoModulos(browser, base, largura) {
    const {ctx, page, erros} = await abrir(browser, base, 'index.html', largura);
    const p = [];
    await page.evaluate(plans => { window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'fumaca2', profile: {name: 'Aluno Fictício', gender: 'Feminino'}, area: {version: 2, enabled: true, plans}}; dispatchEvent(new Event('ap-student-ready')); }, ficha());
    await page.waitForTimeout(1200);
    for (const [rota, id] of [['home', 'studentHome'], ['agenda', 'agendaScreen'], ['payments', 'paymentsScreen'], ['profile', 'profileScreen'], ['history', 'historyScreen']]) {
      const r = await page.evaluate(([rota, id]) => { try { route(rota); } catch (e) { return {erro: e.message}; } return {existe: !!document.getElementById(id), sobra: document.documentElement.scrollWidth - innerWidth}; }, [rota, id]);
      await page.waitForTimeout(150);
      if (r.erro) p.push('rota ' + rota + ': ' + r.erro);
      else { if (!r.existe) p.push('seção ausente: ' + id); if (r.sobra > 1) p.push('rolagem horizontal da página em ' + rota + ' (' + r.sobra + ' px)'); }
    }
    await ctx.close();
    return p.concat(erros);
  },
};

async function suite(pasta) {
  const {srv, base} = await servir(pasta);
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  const falhas = [];
  try {
    for (const [nome, fn] of Object.entries(verificacoes)) for (const w of LARGURAS) {
      let p;
      try { p = await fn(browser, base, w); } catch (e) { p = ['exceção do teste: ' + e.message.split('\n')[0]]; }
      console.log((p.length ? 'FALHA ' : 'ok    ') + nome + ' @' + w + (p.length ? '\n        - ' + p.join('\n        - ') : ''));
      if (p.length) falhas.push({nome, largura: w, problemas: p});
    }
  } finally { await browser.close(); srv.close(); }
  return falhas;
}

// Controles negativos: o defeito é injetado numa CÓPIA das páginas; a verificação correspondente precisa reprovar, e a mesma
// verificação precisa passar na página íntegra (senão o controle não prova nada).
const DEFEITOS = [
  {nome: 'erro de JavaScript na inicialização do professor', pagina: 'professor.html', quem: 'professorInicializa', mutar: h => h.replace('<script', '<script>throw new Error("defeito injetado");</script><script'), espera: /defeito injetado/},
  {nome: 'função do professor indefinida (showScreen renomeada)', pagina: 'professor.html', quem: 'professorInicializa', mutar: h => h.replace(/function showScreen\(/, 'function showScreenX('), espera: /showScreen/},
  {nome: 'auxiliar de meta de carga do aluno indefinido (falha real do 1.12.367)', pagina: 'index.html', quem: 'alunoInicializaEAtiva', mutar: h => h.replace('exLoadGoalText=function', 'exLoadGoalTextOff=function'), espera: /exLoadGoalText|ativa|meta de carga|indefinid/i},
  {nome: 'importação por texto removida do professor', pagina: 'professor.html', quem: 'professorImportarTexto', mutar: h => h.replace('window.APTreinoTexto=Object.freeze', 'window.APTreinoTextoOff=Object.freeze'), espera: /APTreinoTexto ausente/},
  {nome: 'botão Copiar treino removido', pagina: 'professor.html', quem: 'professorCopiarTreino', mutar: h => h.split("'Copiar treino'").join("'Copiar'"), espera: /Copiar treino/},
  {nome: 'botão Copiar ficha completa removido', pagina: 'professor.html', quem: 'professorCopiarTreino', mutar: h => h.split("'Copiar ficha completa'").join("'Copiar'"), espera: /Copiar ficha completa/},
];

async function controles(pasta) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fumaca-ctl-'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  let reprovados = 0;
  try {
    for (const d of DEFEITOS) {
      const mut = path.join(tmp, d.quem + String(DEFEITOS.indexOf(d)));
      fs.mkdirSync(mut);
      for (const f of PAGINAS) fs.copyFileSync(path.join(pasta, f), path.join(mut, f));
      const original = fs.readFileSync(path.join(pasta, d.pagina), 'utf8'), alterado = d.mutar(original);
      if (alterado === original) { console.log('FALHA controle "' + d.nome + '": o defeito não alterou a página (padrão não encontrado)'); reprovados++; continue; }
      fs.writeFileSync(path.join(mut, d.pagina), alterado);
      const bom = await servir(pasta), ruim = await servir(mut);
      try {
        const limpo = await verificacoes[d.quem](browser, bom.base, 390);
        const com = await verificacoes[d.quem](browser, ruim.base, 390);
        const detectou = com.length > 0 && com.some(x => d.espera.test(x));
        const ok = limpo.length === 0 && detectou;
        console.log((ok ? 'ok    ' : 'FALHA ') + 'controle negativo: ' + d.nome + ' → ' + (detectou ? 'detectado' : 'NÃO detectado') + '; página íntegra ' + (limpo.length ? 'REPROVOU: ' + limpo[0] : 'passa'));
        if (!ok) reprovados++;
      } finally { bom.srv.close(); ruim.srv.close(); }
    }
  } finally { await browser.close(); fs.rmSync(tmp, {recursive: true, force: true}); }
  return reprovados;
}

(async () => {
  const pasta = path.resolve(dir);
  for (const f of PAGINAS) if (!fs.existsSync(path.join(pasta, f))) { console.error('Falta ' + f + ' em ' + pasta); process.exit(2); }
  if (MODO_CONTROLE) {
    const n = await controles(pasta);
    console.log(n ? '\n' + n + ' controle(s) negativo(s) falharam' : '\nTodos os controles negativos detectaram o defeito injetado.');
    process.exit(n ? 1 : 0);
  }
  const falhas = await suite(pasta);
  console.log(falhas.length ? '\n' + falhas.length + ' verificação(ões) reprovada(s)' : '\nFumaça de navegador: tudo passou.');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
