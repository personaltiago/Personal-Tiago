'use strict';
// "Importar treino por texto": cardio do dia sem os dois-pontos, depois do "Como fazer" e com "Cardio" como título, na página real do professor
// (Chromium, 360 px). Controle: a página só com as correções #453, #454 e #456. Só texto e aluna fictícios; sem rede nem aparelho.
// Uso: node equipe/testes/navegador/treino-texto-cardio-livre/treino-texto-cardio-livre-chrome.cjs [pasta-das-capturas]
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const L = require('../../../canonico/lib.cjs'), G = require('../../../../tools/treino-texto-cardio-livre/gerar.cjs'); process.chdir(L.RAIZ);
const TAB = '| Exercício | Séries | Repetições | Descanso |\n|---|---|---|---|\n| Supino Reto | 3 | 10 | 60 s |\n\n', dia = (l, x) => '### DIA ' + l + ' — X\n\n' + TAB + x + '\n\n';
const FIM = '### Orientações Gerais\n\n- Beba água.\n', GERAL = fs.readFileSync('equipe/testes/texto-prescricao/exemplo-ficticio.md', 'utf8');
const TEXTO = '### Maria Exemplo da Silva\n\n' + dia('A', 'Cardio 20 minutos') + dia('B', 'Como fazer e observações:\n\n- Supino Reto: desça devagar.\n\nCardio: esteira — 15 minutos') + dia('C', 'Aquecimento:\n- Esteira 5 minutos') + FIM;
const TITULOS = '### Maria Exemplo da Silva\n\n' + dia('A', 'Cardio\nEsteira 15 minutos') + dia('B', 'Cardio\nBicicleta 20 minutos') + FIM;
const base = ['Colunas', 'Cardio', 'Cabecalho'].reduce((p, n) => L.aplicarCorrecao(p, L.lerJson('AgendaPersonal-Professor-Treino-Texto-' + n + '-Para-Revisar.agenda.json')), L.lerJson('AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json'));
const PAGINAS = {'/antes': base.files['professor.html'], '/depois': L.aplicarCorrecao(base, G.montar()).files['professor.html']};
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
    const secao = await pg.evaluate(() => [...document.querySelectorAll('#apTextoCorpo .workout-import-section')].find(x => /^4\. Cardio/.test(x.textContent)).innerText.replace(/\s+/g, ' ').trim());
    const cabe = await pg.evaluate(() => document.getElementById('apTextoDialog').scrollWidth <= innerWidth);
    if (fotos) { await pg.evaluate(() => document.querySelector('.ap-texto-dia').scrollIntoView()); await pg.screenshot({path: path.join(fotos, rota.slice(1) + '-revisao.png')}); }
    await pg.click('[data-ap-texto="criar"]'); await pg.waitForTimeout(500);
    const dias = await pg.evaluate(() => state.workoutPlans.at(-1)?.days.map(d => d.exercises.map(e => APCardio.is(e) ? ['cardio', e.name, APCardio.duration(e), e.sets, !!e.catalogId, e.sourceNotes] : [e.name, e.sets, e.reps, e.rest])));
    await ctx.close(); return {secao, cabe, dias};
  };
  const [antes, depois, tA, tD, gA, gD] = await Promise.all([importar('/antes', TEXTO, FOTOS), importar('/depois', TEXTO, FOTOS), importar('/antes', TITULOS), importar('/depois', TITULOS), importar('/antes', GERAL), importar('/depois', GERAL)]);
  const cardio = r => r.dias.map(x => x.filter(e => e[0] === 'cardio').map(e => [e[1], e[2]])), resto = r => r.dias.map(x => x.filter(e => e[0] !== 'cardio'));
  conferir('controle: antes, o cardio dos dias A e B sumia', cardio(antes), [[], [], []]);
  conferir('sem os dois-pontos e depois do "Como fazer" viram card; aquecimento não', cardio(depois), [[['Cardio', 1200]], [['Cardio · Esteira', 900]], []]);
  conferir('o card é o último do dia', depois.dias.slice(0, 2).map(x => x.at(-1)[0]), ['cardio', 'cardio']);
  conferir('a musculação sai igual', [resto(depois), resto(tD)], [resto(antes), resto(tA)]);
  conferir('controle: antes, "Cardio" como título repetia o do Dia A em todos', cardio(tA), [[['Cardio · Esteira', 900]], [['Cardio · Esteira', 900]]]);
  conferir('"Cardio" como título: cada dia com o seu', cardio(tD), [[['Cardio · Esteira', 900]], [['Cardio · Bicicleta', 1200]]]);
  conferir('texto com seção geral de cardio: revisão e ficha iguais às de antes', gD, gA);
  conferir('a janela cabe em 360 px', depois.cabe, true);
  conferir('nenhum erro de página', erros, []);
  await nav.close(); s.close(); console.log(ok + ' certas, ' + falhas + ' falhas'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
