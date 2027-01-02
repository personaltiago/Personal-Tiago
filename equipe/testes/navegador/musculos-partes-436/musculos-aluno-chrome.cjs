'use strict';
// 1.12.436 no site do aluno: a marca do professor chegando na aba Músculos. Uso: node equipe/testes/navegador/musculos-partes-436/musculos-aluno-chrome.cjs [pacote.agenda.json]   (TELAS=<pasta> salva as fotos)
const path = require('node:path'), {novo, hoje, TELAS, T, siteDoAluno, rodar} = require('./ajuda.cjs');
const serie = {reps: '12', load: 20, rest: 45}, ex = (id, name, muscles, m = {}) => ({id, name, muscles, rows: [serie, serie], ...m});
const area = (extra = {}) => ({version: 2, professorId: T, studentUid: 'uid-ficticio', studentId: 's1', enabled: true, profile: {name: 'Aluno Fictício'}, plans: [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: [
  ex('e0', 'Supino do professor', 'Peito'), ex('e1', 'Rosca do professor', 'Bíceps', {pair: 'p1', technique: 'Bi-set'}), ex('e2', 'Tríceps do professor', 'Tríceps', {pair: 'p1', technique: 'Bi-set'}), ex('e3', 'Crucifixo Inclinado com Halteres', 'Peito'), ex('e4', 'Sem músculo', '')]}]}], ...extra});
const MAPAS = {'Supino do professor': 'chest|triceps,shoulders:ombroFrente', 'Rosca do professor': 'biceps|forearms', 'Tríceps do professor': 'triceps:tricepsLonga|chest,biceps', 'Sem músculo': 'glutes|hamstrings'};
// o que acende forte e o que acende mais claro, por vista
const acesos = p => p.evaluate(() => [...document.querySelectorAll('#exTabContent figure svg')].map(s => { const l = q => [...new Set([...s.querySelectorAll(q)].map(x => x.dataset.muscle))].join(); return {forte: l(':scope>clipPath path'), claro: l(':scope>g[opacity] clipPath path')}; }));
const foto = (p, n) => TELAS ? p.screenshot({path: path.join(TELAS, n + '.png')}) : null;
rodar([
  ['mulher, tema claro: marca, bi-set e exercício sem marca', async ver => {
    const A = await siteDoAluno(novo, area({muscleMaps: MAPAS}), {cor: '#f52283', dpr: TELAS ? 2 : 1});
    let t = await A.musculos(0), r = await acesos(A.p); await foto(A.p, 'aluna-supino');
    ver('texto', t === 'Músculo trabalhado Peito Também trabalha: tríceps e ombros (parte da frente) Frente Costas', t);
    ver('peito forte, ombro e tríceps mais claros', r[0].forte === 'chest' && r[0].claro.includes('shoulders') && r[1].forte === '' && r[1].claro === 'triceps', r);
    t = await A.musculos(1); r = await acesos(A.p); await foto(A.p, 'aluna-biset');
    ver('bi-set: cada exercício com a sua marca', /^Músculos do bi-set Rosca do professor ?Bíceps Também trabalha: antebraço Tríceps do professor ?Tríceps ?Cabeça longa Também trabalha: peito e bíceps Frente Costas$/.test(t), t);
    ver('bi-set: o principal de um não fica claro por causa do outro', r[0].forte.includes('biceps') && !r[0].claro.includes('biceps') && r[0].claro.includes('chest') && r[0].claro.includes('forearms'), r);
    t = await A.musculos(3); ver('sem marca: igual à 1.12.429, pelo nome', t === 'Músculo trabalhado Peito mais a parte de cima Frente Costas', t);
    t = await A.musculos(4); ver('sem músculo no cadastro, com marca: mostra a marca', t === 'Músculo trabalhado Glúteos Também trabalha: posterior de coxa Frente Costas', t);
    ver('sem erro de página', !A.erros.length, A.erros); await A.b.close(); }],
  ['homem, escuro, 320 px: cabe na tela', async ver => {
    const A = await siteDoAluno(novo, area({muscleMaps: MAPAS}), {sexo: 'Masculino', modo: 'escuro', cor: '#138cff', tam: [320, 568]}); await A.musculos(0);
    const r = await A.p.evaluate(() => { const c = document.querySelector('.ap-corpo').getBoundingClientRect(); return {lateral: document.documentElement.scrollWidth - innerWidth, dentro: [...document.querySelectorAll('.ap-corpo *')].filter(e => !e.closest('svg')).every(e => { const b = e.getBoundingClientRect(); return b.left >= c.left - 1 && b.right <= c.right + 1; }), junto: /ombros\u00a0\(parte\u00a0da\u00a0frente\)/.test(document.querySelector('.ap-corpo').textContent)}; });
    ver('sem rolagem lateral nem corte, e a parte não se separa do músculo', r.lateral === 0 && r.dentro && r.junto, r); ver('sem erro de página', !A.erros.length, A.erros); await A.b.close(); }],
  ...['Feminino', 'Masculino'].map(sexo => ['partes, ' + sexo.toLowerCase() + ': texto e o que acende', async ver => {
    const P = {'Supino do professor': 'chest:peitoCima+peitoMeio|shoulders:ombroFrente', 'Rosca do professor': 'quads:quadsReto+quadsMedial', 'Tríceps do professor': 'quads:quadsLateral|adutores', 'Crucifixo Inclinado com Halteres': 'chest|serratil', 'Sem músculo': 'tibial|calves:soleo'};
    const A = await siteDoAluno(novo, area({muscleMaps: P}), {sexo, dpr: TELAS ? 2 : 1}), t = {}; for (const i of [0, 1, 3, 4]) { t[i] = await A.musculos(i); await foto(A.p, `partes-${sexo}-${i}`); }
    ver('duas fibras do peito', t[0] === 'Músculo trabalhado Peito Parte de cima e parte do meio Também trabalha: ombros (parte da frente) Frente Costas', t[0]); ver('bi-set', /Reto femoral e vasto medial Tríceps do professor ?Vasto lateral Também trabalha: adutores/.test(t[1]), t[1]);
    ver('inteiro escolhido na mão: sem parte no texto', t[3] === 'Músculo trabalhado Peito Também trabalha: serrátil Frente Costas', t[3]); ver('canela', t[4] === 'Músculo trabalhado Tibial anterior Também trabalha: sóleo Frente Costas', t[4]);
    const r = await A.p.evaluate(s => { const M = APMusculos, sem = [], dup = []; for (const g of Object.keys(M.REGIOES)) for (const p of ['', ...M.partesDe(g)]) if (!['front', 'back'].some(v => M.formas(s, v, g, p ? [p] : []).length)) sem.push(g + ':' + p); const ids = [...document.querySelectorAll('[id]')].map(e => e.id).filter(x => /^apCorpo/.test(x)); if (new Set(ids).size !== ids.length) dup.push(ids.length); return {sem, dup}; }, sexo === 'Feminino' ? 'female' : 'male');
    ver('toda região e parte tem desenho, sem id repetido', !r.sem.length && !r.dup.length, r); ver('sem erro de página', !A.erros.length, A.erros); await A.b.close(); }]),
  ['controle: a 1.12.435 recebe as partes novas sem quebrar', async ver => {
    const A = await siteDoAluno(hoje, area({muscleMaps: MAPAS}), {sexo: 'Masculino'}), t = []; for (const i of [0, 1, 3]) t.push(await A.musculos(i));
    ver('aproveita o que conhece', /Peito/.test(t[0]) && /Bíceps/.test(t[1]) && /mais a parte de cima/.test(t[2]), t);
    const ok = await A.p.evaluate(a => JSON.stringify(APStudentAccess.accept(APStudentModel.assertArea(JSON.parse(JSON.stringify(a)), 'uid-ficticio'), 'uid-ficticio', false)) === JSON.stringify(a), area({muscleMaps: MAPAS}));
    ver('aceita a área com o campo novo', ok); ver('sem erro de página', !A.erros.length, A.erros); await A.b.close(); }],
  ['trocar o desenho não avisa "Treino atualizado"', async ver => {
    const outra = area({muscleMaps: MAPAS}); outra.plans[0].days[0].exercises[0].rows = [serie, serie, serie];
    const A = await siteDoAluno(novo, area()), r = await A.p.evaluate(l => l.map(x => { APnotifications.receiveWorkout(APStudentAccess.accept(APStudentModel.assertArea(x, 'uid-ficticio'), 'uid-ficticio', false), false); return (JSON.parse(localStorage.getItem('agenda_student_notifications_v1_uid-ficticio') || 'null')?.items || []).filter(n => n.kind === 'workout').map(n => n.title); }), [area(), area({muscleMaps: MAPAS}), area(), area({muscleMaps: MAPAS}), outra]);
    const n = r[0].length; ver('pôr, tirar e pôr a marca: nenhum aviso', [1, 2, 3].every(i => r[i].length === n), r); ver('controle: mudar a ficha avisa', r[4].length === n + 1 && r[4][0] === 'Treino atualizado pelo professor', r); await A.b.close(); }],
  ['marca estragada não quebra a aba', async ver => {
    const A = await siteDoAluno(novo, area({muscleMaps: {'Supino do professor': 'nada:disso|xx', 'Rosca do professor': {a: 1}, 'Tríceps do professor': '', 'Crucifixo Inclinado com Halteres': 'chest:ombroFrente|__proto__,constructor,biceps:peitoCima', 'Sem músculo': 'x'.repeat(900)}}), {sexo: 'Masculino', modo: 'escuro'}), t = {};
    for (const i of [0, 1, 3, 4]) t[i] = await A.musculos(i); ver('ignora e desenha pelo cadastro', t[0] === 'Músculo trabalhado Peito Frente Costas' && !t[1].includes('Também') && t[4] === 'Músculo trabalhado Não informado', t); ver('aproveita só o que existe', t[3] === 'Músculo trabalhado Peito Também trabalha: bíceps Frente Costas', t[3]);
    for (const m of [null, [], 'texto', 5]) { await A.p.evaluate(m => { __AP_STUDENT_CONTEXT.area.muscleMaps = m; }, m); const x = await A.musculos(0); ver('campo ' + JSON.stringify(m), x === 'Músculo trabalhado Peito Frente Costas', x); }
    ver('sem erro de página', !A.erros.length, A.erros); await A.b.close(); }],
]);
