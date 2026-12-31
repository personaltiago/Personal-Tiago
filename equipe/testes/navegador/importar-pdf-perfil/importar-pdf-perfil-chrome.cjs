'use strict';
// "Importar treino por PDF": dados do aluno preenchidos, com PDFs de verdade (gerados aqui) na página real do professor (Chromium, 360 px).
// Controle: a 1.12.433, sem a correção. Só aluna fictícia; sem rede nem aparelho.
// Uso: node equipe/testes/navegador/importar-pdf-perfil/importar-pdf-perfil-chrome.cjs [pasta-das-capturas]
const {chromium} = require('playwright'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const L = require('../../../canonico/lib.cjs'), G = require('../../../../tools/importar-pdf-perfil/gerar.cjs'); process.chdir(L.RAIZ);
const ref = ['Colunas', 'Cardio', 'Cabecalho', 'Cardio-Livre'].reduce((p, n) => L.aplicarCorrecao(p, L.lerJson('AgendaPersonal-Professor-Treino-Texto-' + n + '-Para-Revisar.agenda.json')), L.lerJson('AgendaPersonal-1.12.429-Partes-Do-Musculo-Para-Revisar.agenda.json'));
const depois = L.aplicarCorrecao(ref, G.montar());
const PAGINAS = {'/antes/professor.html': ref.files['professor.html'], '/depois/professor.html': depois.files['professor.html'], '/antes/avaliacoes.html': ref.files['avaliacoes.html'], '/depois/avaliacoes.html': ref.files['avaliacoes.html']};
const FOTOS = process.argv[2]; if (FOTOS) fs.mkdirSync(FOTOS, {recursive: true});
const NUM = ['MARIA EXEMPLO', 'FICHA DE TREINAMENTO'], cheio = {age: '30', sex: 'feminino', weight: '70.5', height: '165'};
const treinoNum = nota => `<h2>TREINO A / SEGUNDA-FEIRA</h2><p>Inferiores — quadríceps</p><p>1. Agachamento Livre</p><p>Séries e repetições: 3 x 10 | Intervalo: 60 s</p><p>Como fazer: ${nota}</p>`;
const treinoDia = `<h2>DIA A - Inferiores</h2><p>Agachamento Livre</p><p>Séries: 3 x 10</p><p>Carga: 20 kg</p><p>Intervalo: 60 s</p>`;
// Formas de escrever: todas têm de dar 30, feminino, 70.5 e 165.
const FORMAS = {
  'um por linha, Estatura': ['Idade: 30 anos', 'Sexo: Feminino', 'Peso: 70,5 kg', 'Estatura: 165 cm'],
  'um por linha, Altura': ['Idade: 30 anos', 'Sexo: Feminino', 'Peso: 70,5 kg', 'Altura: 165 cm'],
  'metros e Gênero': ['Idade: 30', 'Gênero: feminino', 'Peso: 70.5', 'Altura: 1,65 m'], '1m65 e F': ['Idade: 30', 'Sexo: F', 'Peso: 70,5kg', 'Altura: 1m65'],
  'mesma linha com |': ['Idade: 30 anos | Sexo: Feminino | Peso: 70,5 kg | Altura: 1,65 m'], 'mesma linha com ponto': ['Idade: 30 anos. Sexo: Feminino. Peso: 70,5 kg. Altura: 165 cm.'],
  'linha com ·': ['Feminino · 30 anos · 70,5 kg · 165 cm'], 'linha com · e metros': ['30 anos · Feminino · 1,65 m · 70,5 kg'],
  'sem dois-pontos': ['Idade 30 anos', 'Sexo Feminino', 'Peso 70,5 kg', 'Altura 1,65 m'], 'rótulo em cima': ['Idade', '30 anos', 'Sexo', 'Feminino', 'Peso (kg)', '70,5', 'Altura (m)', '1,65'],
  'linha de títulos e de valores': ['Idade Sexo Peso Altura', '30 anos Feminino 70,5 kg 1,65 m']};
let ok = 0, falhas = 0;
const conferir = (nome, obtido, esperado) => { const c = JSON.stringify(obtido) === JSON.stringify(esperado); c ? ok++ : falhas++; console.log((c ? 'OK    ' : 'FALHA ') + nome + (c ? '' : '\n  obtido   ' + JSON.stringify(obtido) + '\n  esperado ' + JSON.stringify(esperado))); };
(async () => {
  const s = http.createServer((q, r) => { const h = PAGINAS[q.url.split('?')[0]]; r.writeHead(h ? 200 : 404, {'Content-Type': 'text/html; charset=utf-8'}); r.end(h || ''); });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch(), erros = [];
  const pdf = async (linhas, treino) => { const g = await nav.newPage(); await g.setContent('<meta charset="utf-8"><body style="font:14px Arial">' + linhas.map(x => `<p>${x}</p>`).join('') + treino); const b = await g.pdf({format: 'A4'}); await g.close(); return b; };
  const abrir = async v => { const c = await nav.newContext({viewport: {width: 360, height: 800}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba'}); const pg = await c.newPage(); pg.on('pageerror', e => erros.push(v + ': ' + e.message)); await pg.goto('http://127.0.0.1:' + s.address().port + '/' + v + '/professor.html'); await pg.waitForTimeout(900); return pg; };
  const ler = async (pg, b) => pg.evaluate(async b64 => { try { const d = await workoutImportReadPdf(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 't.pdf', {type: 'application/pdf'})); return {...d.profile, dias: d.days.map(x => [x.name, x.exercises.map(e => [e.name, e.sets, e.reps, e.rest, e.load])])}; } catch (e) { return {erro: e.message}; } }, b.toString('base64'));
  const quatro = p => ({age: p.age, sex: p.sex, weight: p.weight, height: p.height});
  const [A, D] = await Promise.all([abrir('antes'), abrir('depois')]);
  let vaziasAntes = 0;
  for (const [nome, linhas] of Object.entries(FORMAS)) for (const [modelo, l, t] of [['numerado', [...NUM, ...linhas], treinoNum('desça devagar.')], ['por dia', ['Nome: Maria Exemplo', ...linhas], treinoDia]]) {
    const b = await pdf(l, t), a = await ler(A, b), d = await ler(D, b);
    if (JSON.stringify(quatro(a)) !== JSON.stringify(cheio)) vaziasAntes++;
    conferir(nome + ' (' + modelo + ')', [quatro(d), d.name.toLowerCase(), JSON.stringify(d.dias) === JSON.stringify(a.dias)], [cheio, 'maria exemplo', true]);
  }
  conferir('controle: antes, a maioria das formas deixava algum campo vazio', vaziasAntes > Object.keys(FORMAS).length, true);
  const caso = async (linhas, treino) => { const b = await pdf(linhas, treino); return [await ler(A, b), await ler(D, b)]; };
  let [a, d] = await caso([...NUM, 'Objetivo: Emagrecimento', 'Nível operacional: iniciante — sedentária', 'Feminino · 30 anos · 70,5 kg · 165 cm'], treinoNum('faixa de hipertrofia, desça devagar.'));
  conferir('controle: antes, "hipertrofia" numa instrução tomava o lugar do Objetivo', a.goal, 'Hipertrofia');
  conferir('vale o que está em "Objetivo:" e "Nível:"', [d.goal, d.level], ['Emagrecimento', 'Iniciante']);
  [a, d] = await caso(['Rotina: Maria Exemplo, 30 anos, feminino, 70,5 kg, 165 cm, Iniciante'], treinoDia);
  conferir('linha "Rotina:" continua valendo, sem o treino colado no nível', [quatro(d), d.name, d.level, d.currentLevel], [cheio, 'Maria Exemplo', 'Iniciante', 'Iniciante']);
  [a, d] = await caso([...NUM, 'Meta: perder 5 kg em 2 anos', 'Peso meta: 60 kg', 'Frequência: 3 dias por semana', 'Altura do banco: 45 cm'], treinoNum('altura do banco: 100 cm. Peso: 40 kg.'));
  conferir('não inventa: meta, peso desejado, altura do banco e carga ficam de fora', quatro(d), {age: '', sex: '', weight: '', height: ''});
  [a, d] = await caso([...NUM, 'Idade: 300', 'Altura: 16 cm', 'Peso: 5 kg'], treinoNum('desça.')); conferir('estatura impossível fica vazia', d.height, '');
  // Pela tela: escolher o arquivo, conferir os campos e salvar.
  for (const [v, pg] of [['antes', A], ['depois', D]]) {
    await pg.evaluate(() => { state.students.push({id: 's1', name: 'Maria Exemplo', studentType: 'presencial', trainingDocuments: []}); state.workoutPlans = []; showScreen('workouts'); openWorkoutStudent('s1'); workoutPdfImportContextStudentId = 's1'; });
    await pg.setInputFiles('#workoutPdfImportFile', {name: 'ficha.pdf', mimeType: 'application/pdf', buffer: await pdf([...NUM, ...FORMAS['um por linha, Altura'], 'Objetivo: Emagrecimento', 'Nível: Iniciante'], treinoNum('desça devagar.'))});
    await pg.waitForSelector('#workoutImportName', {timeout: 15000});
    const campos = await pg.evaluate(() => [...document.querySelectorAll('#workoutPdfImportContent .workout-import-grid .field')].map(f => [f.querySelector('span').textContent, f.querySelector('input,select').value]));
    if (FOTOS) { await pg.evaluate(() => document.getElementById('workoutImportName').scrollIntoView({block: 'start'})); await pg.screenshot({path: path.join(FOTOS, v + '-pdf.png')}); }
    const val = Object.fromEntries(campos);
    if (v === 'antes') conferir('controle: na tela, Sexo e Estatura vazios', [val.Sexo, val['Estatura (cm)']], ['', '']);
    else conferir('na tela, todos os campos preenchidos', val, {'Nome reconhecido no PDF': 'MARIA EXEMPLO', Idade: '30', Sexo: 'feminino', 'Peso (kg)': '70.5', 'Estatura (cm)': '165', Objetivo: 'Emagrecimento', 'Nível': 'Iniciante'});
  }
  conferir('nenhum erro de página', erros, []);
  await nav.close(); s.close(); console.log(ok + ' certas, ' + falhas + ' falhas'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
