'use strict';
// "Importar treino por texto": o cardio escrito em cada dia vira card, na página real do professor (Chromium, 360 px).
// Controle: a página só com a correção das colunas (#453). Só texto e aluna fictícios; sem rede nem aparelho.
// Uso: node equipe/testes/navegador/treino-texto-cardio/treino-texto-cardio-chrome.cjs [pasta-das-capturas]
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const L = require('../../../canonico/lib.cjs'), G = require('../../../../tools/treino-texto-cardio/gerar.cjs'); process.chdir(L.RAIZ);
const ler = f => fs.readFileSync('equipe/testes/texto-prescricao/' + f, 'utf8');
const TEXTO = ler('colunas-separadas.md') + '\nCardio: bicicleta — 10 a 20 minutos, ritmo leve. Tempo estimado: 40 minutos.\n', GERAL = ler('exemplo-ficticio.md');
const base = L.aplicarCorrecao(L.lerJson('AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json'), L.lerJson(G.COLUNAS));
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
  const [antes, depois, a, d] = await Promise.all([importar('/antes', TEXTO, FOTOS), importar('/depois', TEXTO, FOTOS), importar('/antes', GERAL), importar('/depois', GERAL)]);
  const cardio = r => r.dias.map(x => x.filter(e => e[0] === 'cardio')), resto = r => r.dias.map(x => x.filter(e => e[0] !== 'cardio'));
  conferir('controle: antes, nenhum card, e a revisão diz que o texto não prevê cardio', [cardio(antes), /não prevê cardio/.test(antes.secao)], [[[], []], true]);
  conferir('cada dia ganha o seu card, com o cronômetro no tempo do texto e ligado à galeria', cardio(depois), [[['cardio', 'Cardio · Esteira', 900, '1', true, '']], [['cardio', 'Cardio · Bicicleta', 600, '1', true, 'Ritmo leve.']]]);
  conferir('o card é o último do dia', depois.dias.map(x => x.at(-1)[0]), ['cardio', 'cardio']);
  conferir('a musculação sai igual', resto(depois), resto(antes));
  conferir('a revisão lista o cardio de cada dia', depois.secao, '4. Cardio previsto no texto Entra no fim do treino, com o cronômetro no tempo do texto (na faixa, o menor): Dia A · Esteira · 15 min Dia B · Bicicleta · 10 min a 20 min');
  conferir('a janela cabe em 360 px', depois.cabe, true);
  conferir('texto com seção geral de cardio: revisão e ficha iguais às de antes', d, a);
  conferir('nenhum erro de página', erros, []);
  await nav.close(); s.close(); console.log(ok + ' certas, ' + falhas + ' falhas'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
