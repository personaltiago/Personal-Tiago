'use strict';
// "Importar treino por texto": dados do cabeçalho na mesma linha, nome com a fase no título e aviso de texto de outro aluno, na página real
// do professor (Chromium, 360 px). Controle: a página só com as correções #453 e #454. Só texto e aluna fictícios; sem rede nem aparelho.
// Uso: node equipe/testes/navegador/treino-texto-cabecalho/treino-texto-cabecalho-chrome.cjs [pasta-das-capturas]
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const L = require('../../../canonico/lib.cjs'), G = require('../../../../tools/treino-texto-cabecalho/gerar.cjs'); process.chdir(L.RAIZ);
const TEXTO = `### Maria Exemplo da Silva — FASE 2

Objetivo: emagrecimento, preservando a qualidade muscular. Nível operacional: iniciante — sedentária. Idade: 30 anos. Peso: 70,5 kg. Altura: 1,65 m. Frequência: 3 dias por semana. Cardio informado: 10–15 minutos.

### DIA A — Pernas

| Exercício | Séries | Repetições | Descanso |
|---|---|---|---|
| Agachamento Livre | 3 | 10 | 60 s |

Cardio: esteira — 15 minutos

### DIA B — Costas

| Exercício | Séries | Repetições | Descanso |
|---|---|---|---|
| Puxada Frontal | 3 | 12 | 60 s |

### Orientações Gerais

- Beba água.
`;
const LINHAS = TEXTO.replace(' — FASE 2', '').replace(/ Cardio informado:[^\n]*/, '').replace(/\. (?=(?:Nível operacional|Idade|Peso|Altura|Frequência):)/g, '\n');
const base = [ 'AgendaPersonal-Professor-Treino-Texto-Colunas-Para-Revisar.agenda.json', G.CARDIO].reduce((p, f) => L.aplicarCorrecao(p, L.lerJson(f)), L.lerJson('AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json'));
const PAGINAS = {'/antes': base.files['professor.html'], '/depois': L.aplicarCorrecao(base, G.montar()).files['professor.html']};
const FOTOS = process.argv[2]; if (FOTOS) fs.mkdirSync(FOTOS, {recursive: true});
let ok = 0, falhas = 0;
const conferir = (nome, obtido, esperado) => { const c = JSON.stringify(obtido) === JSON.stringify(esperado); c ? ok++ : falhas++; console.log((c ? 'OK    ' : 'FALHA ') + nome + (c ? '' : '\n  obtido   ' + JSON.stringify(obtido) + '\n  esperado ' + JSON.stringify(esperado))); };
(async () => {
  const s = http.createServer((q, r) => { const h = PAGINAS[q.url]; r.writeHead(h ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}); r.end(h || ''); });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch(), erros = [];
  const importar = async (rota, texto, aluno, foto) => {
    const ctx = await nav.newContext({viewport: {width: 360, height: 800}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'});
    const pg = await ctx.newPage(); pg.on('pageerror', e => erros.push(rota + ': ' + e.message));
    await pg.goto('http://127.0.0.1:' + s.address().port + rota); await pg.waitForTimeout(800);
    await pg.evaluate(name => { state.students.push({id: 's1', name, studentType: 'presencial', trainingDocuments: []}); state.workoutPlans = []; showScreen('workouts'); openWorkoutStudent('s1'); APTreinoTexto.abrir(); }, aluno);
    await pg.fill('#apTextoEntrada', texto); await pg.click('#apTextoLer'); await pg.waitForTimeout(250);
    const campos = await pg.evaluate(() => [...document.querySelectorAll('.workout-import-profile p')].map(p => p.innerText.trim()));
    const cabe = await pg.evaluate(() => document.getElementById('apTextoDialog').scrollWidth <= innerWidth);
    if (foto) await pg.screenshot({path: path.join(foto, rota.slice(1) + '-cabecalho.png')});
    const outro = await pg.evaluate(() => { const c = document.querySelector('[data-ap-texto="nome"]'), b = document.querySelector('[data-ap-texto="criar"]'); return {pede: !!c, travado: b.disabled}; });
    if (outro.pede) { await pg.click('[data-ap-texto="nome"]'); await pg.waitForTimeout(150); }
    await pg.click('[data-ap-texto="criar"]'); await pg.waitForTimeout(500);
    const ficha = await pg.evaluate(() => { const p = state.workoutPlans.at(-1); return p && {goal: p.goal, level: p.level, age: p.age, weight: p.weight, height: p.height, dias: p.days.map(d => d.exercises.map(e => e.name)), notas: p.days.map(d => d.notes)}; });
    await ctx.close(); return {campos, cabe, outro, ficha};
  };
  const M = 'Maria Exemplo da Silva', [antes, depois, a2, d2, aL, dL] = await Promise.all([importar('/antes', TEXTO, M, FOTOS), importar('/depois', TEXTO, M, FOTOS),
    importar('/antes', TEXTO, 'Joana Teste Souza'), importar('/depois', TEXTO, 'Joana Teste Souza'), importar('/antes', LINHAS, M), importar('/depois', LINHAS, M)]);
  conferir('controle: antes, um campo só, com tudo no Objetivo', [antes.campos.length, antes.ficha.level, antes.ficha.age, /Frequência/.test(antes.ficha.goal)], [1, '', '', true]);
  conferir('revisão: cada dado no seu campo', depois.campos, ['Objetivo: emagrecimento, preservando a qualidade muscular', 'Nível operacional: iniciante — sedentária', 'Idade: 30 anos', 'Peso: 70,5 kg', 'Altura: 1,65 m', 'Frequência: 3 dias por semana', 'Cardio informado: 10–15 minutos']);
  const f = depois.ficha; conferir('ficha criada: objetivo, nível, idade, peso e altura', [f.goal, f.level, f.age, f.weight, f.height], ['emagrecimento, preservando a qualidade muscular', 'Iniciante', '30', '70.5', '1.65']);
  conferir('os treinos saem iguais; "Cardio informado" não cria card no dia sem cardio', f.dias, antes.ficha.dias);
  conferir('controle: antes, texto de outra pessoa passava sem aviso', a2.outro, {pede: false, travado: false});
  conferir('agora pede confirmação e trava o botão até confirmar', d2.outro, {pede: true, travado: true});
  conferir('mesma pessoa, com a fase no título: não pede nada', depois.outro, {pede: false, travado: false});
  conferir('um dado por linha: ficha igual à de antes', dL, aL);
  conferir('a janela cabe em 360 px', depois.cabe, true);
  conferir('nenhum erro de página', erros, []);
  if (process.env.VER) console.log(JSON.stringify(f, null, 1));
  await nav.close(); s.close(); console.log(ok + ' certas, ' + falhas + ' falhas'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
