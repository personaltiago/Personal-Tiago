'use strict';
// Teste no Chromium da correção professor-copiar-ficha-e-treino, com dados 100% fictícios e sem rede.
// Uso: node tools/copiar-ficha-e-treino/gerar.cjs <pasta> && WIDTH=360 node tools/copiar-ficha-e-treino/testar-painel.cjs <pasta>
//      CAPTURAS=<pasta> grava as telas de cada passo (para a prévia do PR).
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), a = require('node:assert/strict');
const {chromium} = require('playwright');
const dir = process.argv[2]; if (!dir) throw Error('Informe a pasta com as páginas montadas.');
const WIDTH = Number(process.env.WIDTH || 390), CAP = process.env.CAPTURAS;
let passos = 0; const ok = m => { passos++; console.log('ok  ' + m); };

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.basename(req.url.split('?')[0]) || 'professor.html';
    if (!['index.html', 'professor.html', 'cadastro.html', 'avaliacoes.html'].includes(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); fs.createReadStream(path.join(dir, f)).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    const p = await br.newPage({viewport: {width: WIDTH, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
    const erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    // Conta toda abertura do seletor de arquivos (input.click) sem abrir nada de verdade.
    await p.addInitScript(() => { window.__seletor = []; HTMLInputElement.prototype.click = function () { window.__seletor.push(this.id || this.type); }; });
    await p.goto(base + '/professor.html', {waitUntil: 'domcontentloaded'}); await p.waitForTimeout(1200);
    const cap = async n => { if (CAP) { fs.mkdirSync(CAP, {recursive: true}); await p.screenshot({path: path.join(CAP, `${WIDTH}-${n}.png`)}); } };
    const ev = (f, x) => p.evaluate(f, x);

    await ev(() => {
      const s = (id, name) => ({id, name, studentType: 'presencial', phone: '', location: 'Academia', notes: '', photoDataUrl: '', workoutInactive: false, trainingDocuments: []});
      const ex = (id, name, extra = {}) => ({id, catalogId: '', name, muscle: '', category: '', sets: '4', reps: '8-12', rest: '60s', load: '50', video: '', notes: 'Nota de Ana Origem', observations: 'Obs de Ana Origem', ...extra});
      const ficha = (id, studentId, name, visibility, days) => ({id, studentId, name, goal: 'Meta de Ana Origem', notes: 'Orientação de Ana Origem', organization: 'week', archived: false, visibility,
        startDate: '2026-12-01', endDate: '', autoArchive: false, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', days});
      state.students = [s('ana', 'Ana Origem Fictícia'), s('bia', 'Bia Destino Fictícia'), s('caio', 'Caio Sem Ficha'), {...s('davi', 'Davi Arquivado'), archived: true}];
      state.workoutPlans = [
        ficha('fa1', 'ana', 'Ficha A da Ana', 'always', [
          {id: 'ad1', name: 'PEITO + TRÍCEPS', weekday: 1, notes: 'Orientação do treino', exercises: [ex('ae1', 'Supino reto')], bisets: []},
          {id: 'ad2', name: 'QUADRÍCEPS + PANTURRILHA', weekday: 2, notes: 'Orientação do treino', exercises: [
            ex('ae2', 'Agachamento livre', {technique: {version: 1, presetId: '', name: 'Drop set', rows: [{sets: 1, reps: '10', load: '60', restSeconds: 0}, {sets: 1, reps: '8', load: '45', restSeconds: 90}], observations: 'Obs técnica'}}),
            ex('ae3', 'Leg press 45°'), ex('ae4', 'Cadeira extensora'), ex('ae5', 'Panturrilha em pé'), ex('ae6', 'Bicicleta', {category: 'Cardio', sets: '1', reps: '10 min', durationSeconds: 600, load: ''})],
            bisets: [{id: 'ag1', exerciseIds: ['ae3', 'ae4'], rounds: 3, restSeconds: 60}]}]),
        ficha('fa2', 'ana', 'Ficha B da Ana', 'always', [{id: 'ad3', name: 'COSTAS', weekday: 3, notes: '', exercises: [ex('ae7', 'Remada baixa')], bisets: []}]),
        ficha('fb1', 'bia', 'Ficha visível da Bia', 'always', [{id: 'bd1', name: 'Treino A', weekday: 1, notes: 'Dela', exercises: [ex('be1', 'Puxada alta')], bisets: []}]),
        ficha('fb2', 'bia', 'Ficha oculta da Bia', 'hidden', [{id: 'bd2', name: 'Treino B', weekday: 4, notes: '', exercises: [ex('be2', 'Rosca direta')], bisets: []}]),
      ];
      save(); showScreen('workouts'); renderWorkouts();
    });
    const plano = id => ev(i => JSON.stringify(state.workoutPlans.find(x => x.id === i)), id);
    const seletor = () => ev(() => window.__seletor.splice(0));
    const sobra = () => ev(() => document.documentElement.scrollWidth - innerWidth);

    // 1. Tela Treinos: só a lista; botão da ficha completa em linha própria; nenhum seletor aberto.
    a.equal(await p.locator('#apCopyFull').count(), 1); a.equal(await p.locator('#apCopyFull').innerText(), 'Copiar ficha completa');
    a.ok(await p.locator('#apCopyFull').isVisible()); a.ok(!(await p.locator('#apCopyBanner').isVisible()));
    const larg = await ev(() => { const b = document.getElementById('apCopyFull').getBoundingClientRect(), r = document.querySelector('#screen-workouts .workout-actions').getBoundingClientRect(); return [Math.round(b.width), Math.round(r.width)]; });
    a.ok(Math.abs(larg[0] - larg[1]) <= 1, 'botão com a largura da linha de ações: ' + larg);
    a.ok(await sobra() <= 0, 'sem rolagem horizontal'); a.deepEqual(await seletor(), []);
    await cap('1-treinos'); ok('Treinos abre a lista, com "Copiar ficha completa" em linha própria');

    // 2. Entradas do menu: "Treinos" nunca abre o seletor; "Importar PDF" leva à tela e indica o botão, sem abrir o seletor.
    for (const sel of ['#screen-more .more-function[data-screen="workouts"]', '.pro-menu-row[data-screen="workouts"]']) {
      await ev(s => { showScreen('more'); document.querySelector(s).onclick(); }, sel);
      a.equal(await ev(() => currentScreen), 'workouts'); a.deepEqual(await seletor(), [], sel);
    }
    for (const sel of ['#screen-more .more-function[data-panel-action="pdf"]', '.pro-menu-row[data-panel-action="pdf"]']) {
      await ev(s => { showScreen('more'); document.querySelector(s).onclick(); }, sel); await p.waitForTimeout(150);
      a.equal(await ev(() => currentScreen), 'workouts'); a.deepEqual(await seletor(), [], sel + ' abriu o seletor sozinho');
      a.ok(await ev(() => document.querySelector('#screen-workouts .workout-actions .ap-cp-destaque')?.textContent.includes('PDF')));
    }
    await cap('2-importar-indicado');
    await p.locator('#screen-workouts .workout-actions button', {hasText: 'PDF'}).click();
    a.deepEqual(await seletor(), ['workoutPdfImportFile'], 'o botão de importação continua abrindo o seletor quando tocado');
    ok('Treinos não abre o seletor; "Importar PDF" do menu só indica o botão; o botão continua funcionando');

    // 3. Menu ⋮ do treino: "Copiar treino" entre "Orientações do treino" e "Excluir treino", sem duplicar.
    await ev(() => openWorkoutStudent('ana')); await p.waitForTimeout(250);
    const menu = p.locator('#workoutStudentDialog details.workout-day-menu').nth(1);
    for (let i = 0; i < 2; i++) { await menu.locator('summary').click(); await p.waitForTimeout(120); if (i === 0) { await menu.locator('summary').click(); await p.waitForTimeout(120); } }
    a.deepEqual(await menu.locator('.workout-day-menu-items .btn').allInnerTexts(), ['Orientações do treino', 'Copiar treino', 'Excluir treino']);
    await cap('3-menu'); ok('menu ⋮ com Orientações / Copiar treino / Excluir treino');

    // 4. Copiar treino → volta à lista em modo de escolha do destinatário.
    const antesFonte = await plano('fa1'), antesVisivel = await plano('fb1'), antesOculta = await plano('fb2');
    await menu.locator('.ap-cp-dia').click(); await p.waitForTimeout(400);
    a.equal(await ev(() => currentScreen), 'workouts'); a.ok(!(await p.locator('#workoutStudentDialog').evaluate(d => d.classList.contains('open'))));
    a.ok(await p.locator('#apCopyBanner').isVisible()); a.ok(!(await p.locator('#apCopyFull').isVisible()));
    a.match(await p.locator('#apCopyBanner').innerText(), /QUADRÍCEPS \+ PANTURRILHA[\s\S]*Ana Origem Fictícia · 5 exercícios/);
    const pill = sid => p.locator(`.workout-student-choice[data-student-id="${sid}"] .ap-cp-pill`).innerText();
    a.equal(await pill('ana'), 'Origem'); a.equal(await pill('bia'), 'Selecionar'); a.equal(await pill('caio'), 'Selecionar');
    a.equal(await p.locator('.workout-student-choice[data-student-id="davi"]').count(), 0, 'arquivado não aparece');
    await p.locator('.workout-student-choice[data-student-id="ana"]').click({force: true}); await p.waitForTimeout(150);
    a.ok(!(await p.locator('#apCopyDialog').evaluate(d => d.classList.contains('open'))), 'tocar na origem não faz nada');
    a.ok(await sobra() <= 0); await cap('4-destino'); ok('lista em modo de destino; origem bloqueada');

    // 5. Revisão: exercícios na ordem; o treino vai para a ficha de quem recebe (visível primeiro), ou numa ficha nova oculta.
    await p.locator('.workout-student-choice[data-student-id="bia"]').click(); await p.waitForTimeout(250);
    a.ok(await p.locator('#apCopyDialog').evaluate(d => d.classList.contains('open')));
    a.deepEqual(await p.locator('.ap-cp-exercicios li strong').allInnerTexts(), ['Agachamento livre', 'Leg press 45°', 'Cadeira extensora', 'Panturrilha em pé', 'Bicicleta']);
    const opcoes = p.locator('.ap-cp-opcao');
    a.deepEqual((await opcoes.locator('strong').allInnerTexts()), ['Na ficha “Ficha visível da Bia”', 'Na ficha “Ficha oculta da Bia”', 'Numa ficha nova, oculta']);
    a.ok(await opcoes.nth(0).locator('input').isChecked()); a.equal(await p.locator('#apCopyFoot .btn.primary').innerText(), 'Salvar e mostrar ao aluno');
    a.ok(!/Ana Origem|Nota de|Obs de|Orientação/.test(await p.locator('#apCopyBody .ap-cp-revisao').innerText()), 'revisão sem textos da origem');
    a.ok(await ev(() => { const s = document.querySelector('#apCopyDialog .sheet'); return s.scrollWidth <= s.clientWidth + 1; }), 'janela sem rolagem horizontal');
    await cap('5-revisao');
    await opcoes.nth(1).click(); a.equal(await p.locator('#apCopyFoot .btn.primary').innerText(), 'Salvar cópia');
    await opcoes.nth(2).click(); a.equal(await p.locator('#apCopyFoot .btn.primary').innerText(), 'Salvar cópia');
    ok('revisão com exercícios; padrão = ficha de quem recebe, com aviso quando ela é visível; ficha nova oculta como opção');

    // 6. Salvar em ficha nova oculta.
    const qtd = await ev(() => state.workoutPlans.length);
    await p.locator('#apCopyFoot .btn.primary').click(); await p.waitForTimeout(400);
    const nova = JSON.parse(await ev(() => JSON.stringify(state.workoutPlans.at(-1))));
    a.equal(await ev(() => state.workoutPlans.length), qtd + 1); a.equal(nova.studentId, 'bia'); a.equal(nova.visibility, 'hidden'); a.equal(nova.days.length, 1);
    const d = nova.days[0];
    a.equal(d.name, 'QUADRÍCEPS + PANTURRILHA'); a.equal(d.notes, ''); a.equal(d.weekday, 2);
    a.deepEqual(d.exercises.map(e => [e.name, e.sets, e.reps, e.rest, e.load]), [['Agachamento livre', '4', '8-12', '60s', ''], ['Leg press 45°', '4', '8-12', '60s', ''], ['Cadeira extensora', '4', '8-12', '60s', ''], ['Panturrilha em pé', '4', '8-12', '60s', ''], ['Bicicleta', '1', '10 min', '60s', '']]);
    a.deepEqual(d.exercises[0].technique.rows.map(r => r.load), ['', '']); a.equal(d.exercises[4].durationSeconds, 600); a.equal(d.bisets.length, 1);
    a.ok(!/Ana Origem|Nota de|Obs de|Orientação|"50"|"60"|"45"/.test(JSON.stringify(nova)));
    a.equal(await plano('fa1'), antesFonte); a.equal(await plano('fb1'), antesVisivel); a.equal(await plano('fb2'), antesOculta);
    a.ok(await ev(() => document.getElementById('workoutStudentDialog').classList.contains('open') && workoutStudentId === 'bia' && workoutPlanId === state.workoutPlans.at(-1).id));
    a.ok(!(await p.locator('#apCopyBanner').evaluate(b => !b.hidden)), 'modo encerrado');
    await cap('6-salvo'); ok('salvo em ficha nova oculta; origem e fichas da Bia intactas; abre a cópia para revisar');

    // 6b. Ficha selecionada: botão Ocultar do aluno / Mostrar ao aluno.
    const vis = p.locator('#workoutStudentDialog .ap-cp-visivel'), idNova = nova.id;
    // "Ficha selecionada" é recolhível (fechada por padrão): abre antes de cada conferência.
    const abrir = () => ev(() => { const d = document.querySelector('#workoutStudentDialog .workout-plan-selector details'); if (d) d.open = true; });
    await abrir();
    a.match(await vis.innerText(), /Oculta: o aluno não vê esta ficha/); a.equal(await vis.locator('.btn').innerText(), 'Mostrar ao aluno');
    a.equal(await p.locator('#workoutStudentDialog .workout-plan-selector summary .ap-cp-chip').innerText(), 'Oculta');
    a.match(await p.locator('#workoutStudentDialog .workout-plan-selected span').innerText(), / · Oculta$/);
    await vis.locator('.btn').click(); await p.waitForTimeout(250); await abrir();
    a.equal(await ev(i => state.workoutPlans.find(x => x.id === i).visibility, idNova), 'always'); a.ok(await ev(i => workoutPlanVisible(state.workoutPlans.find(x => x.id === i)), idNova));
    a.match(await vis.innerText(), /Visível para o aluno/); a.equal(await vis.locator('.btn').innerText(), 'Ocultar do aluno');
    a.equal(await p.locator('#workoutStudentDialog .workout-plan-selector summary .ap-cp-chip').count(), 0);
    a.doesNotMatch(await p.locator('#workoutStudentDialog .workout-plan-selected span').innerText(), /Oculta/);
    await cap('6b-visivel');
    await vis.locator('.btn').click(); await p.waitForTimeout(250); await abrir();
    a.equal(await ev(i => state.workoutPlans.find(x => x.id === i).visibility, idNova), 'hidden'); a.equal(await vis.locator('.btn').innerText(), 'Mostrar ao aluno');
    a.equal(await p.locator('#workoutStudentDialog .ap-cp-visivel').count(), 1, 'um botão só');
    // Ficha "Durante o período": ocultar e mostrar de novo volta para "Durante o período".
    await ev(() => { const f = state.workoutPlans.find(x => x.id === 'fb1'); commitWorkoutChange({workoutPlans: state.workoutPlans.map(x => x.id === 'fb1' ? {...f, visibility: 'period', startDate: '2026-01-01', endDate: '2030-12-31'} : x)}, '', false); selectWorkoutPlan('fb1'); });
    await p.waitForTimeout(200); await abrir(); await vis.locator('.btn').click(); await p.waitForTimeout(200); await abrir(); await vis.locator('.btn').click(); await p.waitForTimeout(200);
    a.equal(await ev(() => state.workoutPlans.find(x => x.id === 'fb1').visibility), 'period');
    await ev(() => { const f = state.workoutPlans.find(x => x.id === 'fb1'); commitWorkoutChange({workoutPlans: state.workoutPlans.map(x => x.id === 'fb1' ? {...f, visibility: 'always'} : x)}, '', false); });
    ok('Ficha selecionada: Ocultar do aluno / Mostrar ao aluno (volta a "Durante o período" quando era assim)');

    // 7. Treino para o fim da ficha oculta existente.
    await ev(() => { closeDialog('workoutStudentDialog'); openWorkoutStudent('ana'); }); await p.waitForTimeout(200);
    await ev(() => APCopiarTreino.iniciarDia('ad1')); await p.waitForTimeout(250);
    await p.locator('.workout-student-choice[data-student-id="bia"]').click(); await p.waitForTimeout(200);
    await p.locator('.ap-cp-opcao', {hasText: 'Ficha oculta da Bia'}).click(); await p.locator('#apCopyFoot .btn.primary').click(); await p.waitForTimeout(300);
    const oculta = JSON.parse(await plano('fb2')), antes = JSON.parse(antesOculta);
    a.equal(oculta.days.length, 2); a.deepEqual(oculta.days[0], antes.days[0]); a.equal(oculta.days[1].name, 'PEITO + TRÍCEPS'); a.equal(oculta.days[1].weekday, 1, 'dia da semana preservado');
    for (const k of ['name', 'visibility', 'goal', 'notes', 'startDate']) a.equal(oculta[k], antes[k]);
    ok('treino entra no fim da ficha escolhida sem mudar o que já estava nela');

    // 8. Ficha mudou durante a revisão → não salva.
    await ev(() => { closeDialog('workoutStudentDialog'); openWorkoutStudent('ana'); APCopiarTreino.iniciarDia('ad2'); }); await p.waitForTimeout(250);
    await p.locator('.workout-student-choice[data-student-id="caio"]').click(); await p.waitForTimeout(200);
    const n8 = await ev(() => state.workoutPlans.length);
    await ev(() => { const f = state.workoutPlans.find(x => x.id === 'fa1'); commitWorkoutChange({workoutPlans: state.workoutPlans.map(x => x.id === 'fa1' ? {...f, days: f.days.map(dd => dd.id === 'ad2' ? {...dd, name: 'Mudou'} : dd)} : x)}, '', false); });
    await p.locator('#apCopyFoot .btn.primary').click(); await p.waitForTimeout(200);
    a.equal(await ev(() => state.workoutPlans.length), n8, 'não salvou cópia de ficha alterada');
    await ev(() => APCopiarTreino.sair()); ok('ficha alterada durante a revisão: nada é salvo');

    // 9. Ficha completa: origem com duas fichas → escolha → destino → ficha nova oculta com todos os treinos.
    await ev(() => { closeDialog('workoutStudentDialog'); showScreen('workouts'); }); await p.waitForTimeout(150);
    await p.locator('#apCopyFull').click(); await p.waitForTimeout(200);
    a.equal(await pill('ana'), 'Copiar daqui'); a.equal(await pill('caio'), 'Sem ficha'); await cap('7-origem');
    await p.locator('.workout-student-choice[data-student-id="caio"]').click({force: true}); await p.waitForTimeout(150);
    a.ok(!(await p.locator('#apCopyDialog').evaluate(d => d.classList.contains('open'))), 'sem ficha: não escolhe');
    await p.locator('.workout-student-choice[data-student-id="ana"]').click(); await p.waitForTimeout(200);
    await p.locator('#apCopyBody .ap-cp-escolhas .btn', {hasText: 'Ficha A da Ana'}).click(); await p.waitForTimeout(200);
    await p.locator('.workout-student-choice[data-student-id="caio"]').click(); await p.waitForTimeout(200);
    a.deepEqual(await p.locator('.ap-cp-exercicios li strong').allInnerTexts(), ['PEITO + TRÍCEPS', 'Mudou']);
    a.equal(await p.locator('.ap-cp-opcao').count(), 0, 'ficha completa sempre vira ficha nova'); await cap('8-revisao-ficha');
    await p.locator('#apCopyFoot .btn.primary').click(); await p.waitForTimeout(300);
    const caio = JSON.parse(await ev(() => JSON.stringify(state.workoutPlans.filter(x => x.studentId === 'caio'))));
    a.equal(caio.length, 1); a.equal(caio[0].visibility, 'hidden'); a.deepEqual(caio[0].days.map(x => x.name), ['PEITO + TRÍCEPS', 'Mudou']);
    ok('ficha completa copiada para ficha nova oculta');

    // 10. Sair da tela encerra o modo; nenhum seletor abriu no caminho; nenhum erro de JavaScript.
    await ev(() => { closeDialog('workoutStudentDialog'); showScreen('workouts'); APCopiarTreino.iniciarFicha(); showScreen('today'); showScreen('workouts'); });
    a.equal(await ev(() => APCopiarTreino.modo()), null); a.ok(await p.locator('#apCopyFull').isVisible());
    a.deepEqual(await seletor(), []); a.deepEqual(erros, []);
    ok('sair da tela encerra o modo; sem seletor de arquivos e sem erros de JavaScript');
    console.log(`\n${passos} verificações aprovadas a ${WIDTH} px.`);
  } finally { await br.close(); srv.close(); }
})().catch(e => { console.error('FALHA:', e.message); process.exit(1); });
