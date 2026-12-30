'use strict';
// "Importar treino por texto" com Séries e Repetições em colunas separadas, na página real do professor (Chromium, 360 px).
// Controle: a mesma página sem a correção perde as séries. Só texto e aluna fictícios; sem rede nem aparelho.
// Uso: node equipe/testes/navegador/treino-texto-colunas/treino-texto-colunas-chrome.cjs [pasta-das-capturas]
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const L = require('../../../canonico/lib.cjs'); process.chdir(L.RAIZ);
const ler = f => fs.readFileSync('equipe/testes/texto-prescricao/' + f, 'utf8'), TEXTO = ler('colunas-separadas.md'), JUNTAS = ler('exemplo-ficticio.md');
const patch = L.lerJson('AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json');
// Base = o pacote completo 1.12.429, fixo: o controle continua valendo depois que a correção entrar na referência.
const base = L.lerJson('AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json');
const PAGINAS = {'/antes': base.files['professor.html'], '/depois': L.aplicarCorrecao(base, patch).files['professor.html']};
const FOTOS = process.argv[2]; if (FOTOS) fs.mkdirSync(FOTOS, {recursive: true});
let ok = 0, falhas = 0;
const conferir = (nome, obtido, esperado) => { const c = JSON.stringify(obtido) === JSON.stringify(esperado); c ? ok++ : falhas++; console.log((c ? 'OK    ' : 'FALHA ') + nome + (c ? '' : '\n  obtido   ' + JSON.stringify(obtido) + '\n  esperado ' + JSON.stringify(esperado))); };
(async () => {
  const s = http.createServer((q, r) => { const h = PAGINAS[q.url]; r.writeHead(h ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}); r.end(h || ''); });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch(), erros = [];
  const importar = async (rota, texto, fotos) => {
    const ctx = await nav.newContext({viewport: {width: 360, height: 800}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
    const pg = await ctx.newPage(); pg.on('pageerror', e => erros.push(rota + ': ' + e.message));
    await pg.goto('http://127.0.0.1:' + s.address().port + rota); await pg.waitForTimeout(800);
    await pg.evaluate(() => { state.students.push({id: 's1', name: 'Maria Exemplo da Silva', studentType: 'presencial', trainingDocuments: []}); state.workoutPlans = []; showScreen('workouts'); openWorkoutStudent('s1'); APTreinoTexto.abrir(); });
    await pg.fill('#apTextoEntrada', texto); await pg.click('#apTextoLer'); await pg.waitForTimeout(250);
    const linhas = await pg.$$eval('#apTextoCorpo li[data-ex] > small', x => x.map(e => e.textContent)), avisos = await pg.$$eval('#apTextoCorpo .workout-import-list .warn', x => x.length);
    const cabe = await pg.evaluate(() => document.getElementById('apTextoDialog').scrollWidth <= innerWidth);
    if (fotos) { await pg.evaluate(() => document.querySelector('.ap-texto-dia').scrollIntoView()); await pg.screenshot({path: path.join(fotos, rota.slice(1) + '-revisao.png')}); }
    await pg.click('[data-ap-texto="criar"]'); await pg.waitForTimeout(500);
    const ficha = await pg.evaluate(() => state.workoutPlans.at(-1)?.days.flatMap(d => d.exercises.filter(e => e.category !== 'Cardio').map(e => [e.sets, e.reps, e.rest])));
    const oculta = await pg.evaluate(() => state.workoutPlans.at(-1)?.visibility);
    if (fotos) await pg.screenshot({path: path.join(fotos, rota.slice(1) + '-ficha.png')});
    await ctx.close(); return {linhas, avisos, cabe, ficha, oculta};
  };
  const antes = await importar('/antes', TEXTO, FOTOS), depois = await importar('/depois', TEXTO, FOTOS);
  conferir('controle: sem a correção, nenhum exercício tem séries', antes.ficha.map(e => e[0]), ['', '', '', '', '']);
  conferir('revisão mostra séries × repetições · descanso', depois.linhas, ['4 × 8-12 · 1 min 15 s', '3 × 10-15 · 1 min', '1 × 12-20 por lado · 45 s', '2 × 8-12 · 1 min 15 s', '2 × 12-15 · 1 min']);
  conferir('nenhum aviso de leitura (antes: ' + antes.avisos + ')', depois.avisos, 0);
  conferir('a ficha criada guarda os três valores', depois.ficha, [['4', '8-12', '75 s'], ['3', '10-15', '60 s'], ['1', '12-20 por lado', '45 s'], ['2', '8-12', '75 s'], ['2', '12-15', '60 s']]);
  conferir('a ficha nova continua oculta e a janela cabe em 360 px', [depois.oculta, depois.cabe], ['hidden', true]);
  const a = await importar('/antes', JUNTAS), d = await importar('/depois', JUNTAS);
  conferir('coluna única "Séries × repetições": revisão e ficha iguais às de antes', d, a);
  conferir('nenhum erro de página', erros, []);
  await nav.close(); s.close(); console.log(ok + ' certas, ' + falhas + ' falhas'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
