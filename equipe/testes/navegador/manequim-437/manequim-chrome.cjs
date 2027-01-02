'use strict';
// 1.12.437: o manequim segue o sexo do cadastro ou da ficha. Páginas reais, dados FICTÍCIOS, sem rede; a referência 1.12.436 é o controle.
// Uso: node equipe/testes/navegador/manequim-437/manequim-chrome.cjs [parte do nome do caso]   (TELAS=<pasta> salva as fotos)
const path = require('node:path'), A = require('../musculos-partes-436/ajuda.cjs'), G = require('../../../../tools/gerar-437.cjs'), {rodar, TELAS, T} = A;
const serie = {reps: '12', load: 20, rest: 45}, ex = (id, name, muscles) => ({id, name, muscles, rows: [serie]});
const area = (gender, mapas = {}) => ({version: 2, professorId: T, studentUid: 'uid-ficticio', studentId: 's1', enabled: true, profile: {name: 'Pessoa Fictícia', gender}, muscleMaps: mapas, plans: [{id: 'f1', name: 'Ficha', organization: 'week', days: [{id: 'd1', name: 'Quadríceps e glúteos', weekday: 1, exercises: [ex('e0', 'Agachamento', 'Quadríceps'), ex('e1', 'Supino', 'Peito')]}, {id: 'd2', name: 'Peito + Tríceps', weekday: 3, exercises: [ex('e2', 'Supino', 'Peito')]}]}]});
// corpo dos cartões e da aba Músculos: o sexo de cada um e o que está aceso
const ver3 = async (pacote, cadastro, escolha, {perfil, foto} = {}) => {
  const s = await A.siteDoAluno(pacote, area(cadastro, {Supino: 'chest:peitoCima|triceps'}), {sexo: escolha, modo: 'claro', cor: '#fad75c', dpr: TELAS ? 2 : 1}), p = s.p;
  if (perfil) await p.evaluate(g => { __AP_STUDENT_CONTEXT.profile.gender = g; }, perfil);
  const texto = await s.musculos(1), aba = await p.evaluate(() => { const svg = document.querySelector('#exTabContent figure svg'), h = svg.querySelector('image').getAttribute('href'); return {corpo: Object.keys(APWorkoutMuscleArt.images).find(k => APWorkoutMuscleArt.images[k] === h).split('-')[0], aceso: [...new Set([...document.querySelectorAll('#exTabContent clipPath path')].map(x => x.dataset.muscle))].join()}; });
  if (foto && TELAS) await p.screenshot({path: path.join(TELAS, foto + '-aba.png')});
  await p.evaluate(() => { exGetSession?.() && APstudentStorage.removeItem('agenda_demo_sessao'); route('workouts'); }); await p.waitForTimeout(300);
  const cartoes = await p.evaluate(() => { const l = [...document.querySelectorAll('#workoutsScreen .ap-muscle-preview')]; return {corpo: [...new Set(l.flatMap(x => [...x.querySelectorAll('svg')].map(s => s.dataset.bodyGender)))].join(), aceso: l.map(x => x.getAttribute('aria-label')).join(' | '), n: l.length}; });
  if (foto && TELAS) await p.screenshot({path: path.join(TELAS, foto + '-cartoes.png')});
  const r = {aba, cartoes, texto, escolha: await p.evaluate(() => currentProfileGender()), erros: s.erros}; await s.b.close(); return r;
};
const todos = (r, c) => r.aba.corpo === c && r.cartoes.corpo === c && r.cartoes.n > 0 && !r.erros.length;
const DE = [['cadastro Feminino, app escolhido Masculino', 'Feminino', 'Masculino', 'female'], ['cadastro Masculino, app escolhido Feminino', 'Masculino', 'Feminino', 'male']];
rodar([
  ...DE.map(([n, c, e, quer]) => [n, async ver => {
    const [novo, antes] = await Promise.all([ver3(G.pacote, c, e, {foto: quer}), ver3(G.base, c, e)]);
    ver('cartões e aba seguem o cadastro', todos(novo, quer), novo); ver('controle: a 1.12.436 seguia a escolha do app', antes.aba.corpo === (quer === 'male' ? 'female' : 'male') && antes.cartoes.corpo === antes.aba.corpo, antes);
    ver('os músculos e o texto são os mesmos', novo.aba.aceso === antes.aba.aceso && novo.texto === antes.texto && novo.cartoes.aceso === antes.cartoes.aceso, [novo, antes]); ver('a aparência escolhida não muda', novo.escolha === e); }]),
  ['sem sexo enviado: vale o do cadastro do site; sem nenhum, a escolha do app', async ver => {
    const [a, b, c, d] = await Promise.all([ver3(G.pacote, '', 'Masculino', {perfil: 'Feminino'}), ver3(G.pacote, '', 'Masculino'), ver3(G.pacote, 'Prefiro não informar', 'Feminino'), ver3(G.pacote, 'Masculino', 'Feminino', {perfil: 'Feminino'})]);
    ver('cadastro do site', todos(a, 'female'), a); ver('escolha do app (homem)', todos(b, 'male'), b); ver('prefere não informar: escolha do app', todos(c, 'female'), c); ver('o enviado pelo professor vem primeiro', todos(d, 'male'), d); }],
  ['professor: o que vai na área do aluno', async ver => {
    const casos = [['', '', ['feminino', 'feminino'], 'Feminino'], ['', 'masculino', ['feminino'], 'Masculino'], ['', '', ['feminino', 'masculino'], ''], ['', '', [], ''], ['', '', ['outro'], ''], ['Feminino', 'masculino', ['masculino'], 'Feminino'], ['Prefiro não informar', 'masculino', ['masculino'], 'Prefiro não informar']];
    const r = {}; for (const [n, pac] of [['novo', G.pacote], ['antes', G.base]]) { const c = await A.professor(pac); r[n] = await c.p.evaluate(casos => casos.map(([g, pdf, fichas]) => { const s = state.students[0], base = state.workoutPlans[0], h = {pixKey: '', video: workoutExerciseVideoUrl, visible: workoutPlanVisible, groups: window.workoutBisetGroups, shared: window.workoutBisetExercisePrescription, prescription: window.workoutTechniqueRoundPrescription};
      const e = {...state, students: [{...s, gender: g, importedTrainingProfile: pdf ? {sex: pdf} : null}], workoutPlans: (fichas.length ? fichas : ['']).map((sex, i) => ({...base, id: 'q' + i, sex}))}, a = APStudentModel.makeArea(e, e.students[0], h); APStudentModel.assertArea(JSON.parse(JSON.stringify(a))); const {profile: {gender, ...resto}, ...area} = a; return [gender, JSON.stringify([resto, area])]; }), casos); ver('sem erro: ' + n, !c.erros.length, c.erros); await c.b.close(); }
    ver('preenche só quando o cadastro está vazio', r.novo.every(([g], i) => g === casos[i][3]), r.novo.map(x => x[0])); ver('o resto do envio é idêntico', r.novo.every((x, i) => x[1] === r.antes[i][1])); }],
]);
