'use strict';
// 1.12.420: encerrar o treino, completo ou parcial, exige a intensidade, e o aviso de que ela falta é visível. Site do aluno montado como na publicação
// (site-aluno/montar.cjs), aluno fictício, sem rede. O registro salvo passa depois pelo servidor de feedback REAL do pacote (professor.html), com banco simulado.
// Controle: a 1.12.419, onde o parcial sem nota é salvo e não chega aos feedbacks do professor.
// Uso: node equipe/testes/navegador/avaliar-treino-420/avaliar-treino-chrome.cjs [pacote.agenda.json] [--telas=<pasta>]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), L = require(path.join(root, 'equipe/canonico/lib.cjs')), args = process.argv.slice(2);
const TELAS = args.find(a => a.startsWith('--telas='))?.slice(8); if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const VELHO = pacote(419), NOVO = path.resolve(args.find(a => a.endsWith('.agenda.json')) || pacote(420));
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 700))); };
const FICHA = [{id: 'f1', name: 'Ficha fictícia', organization: 'sequence', days: [{id: 'd1', name: 'Treino A', weekday: 1, exercises: ['Agachamento', 'Remada'].map((name, i) => ({id: 'e' + i, name, muscles: 'Geral', rows: [{reps: '10', load: 20, rest: 60}]}))}]}];

async function abrir(br, dir, viewport = {width: 390, height: 844}) {
  const ctx = await br.newContext({viewport, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', deviceScaleFactor: TELAS ? 2 : 1}), page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 200)));
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'localhost') return r.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000});
  await page.evaluate(plans => {
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', profile: {name: 'Aluno Fictício'}, plans}};
    window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'})}; APstudentUI.activate();
  }, FICHA);
  return {ctx, page, erros};
}
// feitos: quantos dos dois exercícios ficam concluídos
const treina = (page, feitos) => page.evaluate(feitos => { openExerciseHub(workoutsForProfile()[0].id); beginExerciseWorkout(); const d = exStore(), s = d.active[exActiveId]; s.startedAt -= 30 * 60000; s.done = {0: [feitos > 0], 1: [feitos > 1]}; exSave(d); finishExerciseWorkout(); }, feitos);
const olha = page => page.evaluate(() => { const h = exStore().history || [], $ = id => document.getElementById(id), visivel = e => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); if (!r.width || r.top < 0 || r.bottom > innerHeight) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); };
  return {n: h.length, r: h[0], ativos: Object.keys(exStore().active || {}).length, aberta: !!$('exFinishModal') && !$('exFinishModal').hidden, titulo: $('exFinishHeading')?.textContent, rotulo: $('exFinishIntensityLabel')?.textContent, comentario: $('exFinishCommentLabel')?.textContent, aviso: visivel($('exFinishIntensityError')) ? $('exFinishIntensityError').textContent : '', toast: visivel($('toast')), campo: visivel($('exFinishIntensity')), invalido: $('exFinishIntensity')?.getAttribute('aria-invalid'), foco: document.activeElement?.id}; });
const salva = async page => { await page.tap('#exFinishConfirm'); await page.waitForTimeout(250); };
const foto = async (page, nome) => { if (TELAS) await page.screenshot({path: path.join(TELAS, nome + '.png')}); };

// O registro do aluno no servidor de feedback do professor: a função de listagem é extraída do pacote, sem cópia aqui.
function servidor(p) {
  const html = L.lerJson(p).files['professor.html'], fim = html.indexOf("return resposta({uid:alvo,items,cursor:page.next?'online:'+page.next:null});"); if (fim < 0) throw Error('listagem de feedback online não encontrada');
  const ini = html.lastIndexOf('const page=await db.listar(', fim), corpo = html.slice(ini, fim);
  const n0 = html.lastIndexOf('function normalizedWorkout(', ini); if (n0 < 0) throw Error('normalizedWorkout não encontrada');
  return {corpo, html, n0};
}
async function chega(page, p, registro) {
  const {corpo, html, n0} = servidor(p);
  // funções de que normalizedWorkout depende, no mesmo módulo
  const bloco = html.slice(html.lastIndexOf('<script', n0), n0), modulo = html.slice(html.indexOf('>', html.lastIndexOf('<script', n0)) + 1, html.indexOf('</script>', n0));
  return page.evaluate(async ({corpo, modulo, registro}) => {
    const i = modulo.indexOf('function normalizedWorkout('); let prof = 0, f = modulo.indexOf('{', modulo.indexOf(')', i)); const c0 = f; for (; f < modulo.length; f++) { if (modulo[f] === '{') prof++; else if (modulo[f] === '}' && !--prof) break; }
    const fn = modulo.slice(i, f + 1), auxiliar = [...new Set([...fn.matchAll(/\b([a-zA-Z_]\w*)\(/g)].map(x => x[1]))].map(nome => modulo.match(new RegExp('^.*(?:function ' + nome + '\\(|const ' + nome + '=).*$', 'm'))?.[0]).filter(l => l && !l.includes('function normalizedWorkout('));
    const T = 'prof', monta = new Function('db', 'alvo', 'data', 'TEACHER', 'sha256', auxiliar.join('\n') + '\n' + fn + '\nreturn (async()=>{' + corpo + 'return items})()');
    return monta({listar: async () => ({docs: [{id: 'a'.repeat(64), uid: 'u', professorId: T, receivedAt: 1, json: JSON.stringify({workout: registro})}]})}, 'u', {cursor: 'online:'}, T, async () => 'b'.repeat(64));
  }, {corpo, modulo, registro});
}

(async () => {
  const velho = site(VELHO), novo = site(NOVO), br = await chromium.launch({args: ['--no-sandbox']}), indice = d => L.lerJson(path.join(d, 'versao.json')).indice;
  ver('a página inicial muda: o site avisa os alunos da versão nova', indice(velho) !== indice(novo));
  { const {ctx, page} = await abrir(br, velho); await treina(page, 1); await salva(page); const u = await olha(page);
    ver('controle, 1.12.419: o parcial sem nota é salvo', u.n === 1 && u.r.intensity === '', u); ver('controle, 1.12.419: esse treino não chega aos feedbacks do professor', (await chega(page, VELHO, u.r)).length === 0);
    await treina(page, 2); await salva(page); const c = await olha(page); ver('controle, 1.12.419: no treino completo sem nota, o aviso não é visto (fica atrás da janela)', c.aberta && c.n === 1 && !c.toast && !c.aviso, c); await foto(page, '0-antes-completo-sem-nota'); await ctx.close(); }
  const {ctx, page, erros} = await abrir(br, novo);
  for (const [nome, feitos, titulo] of [['parcial com 0 de 2', 0, 'Encerrar treino antes do fim?'], ['parcial com 1 de 2', 1, 'Encerrar treino antes do fim?'], ['completo', 2, 'Finalizar treino']]) {
    const n = (await olha(page)).n; await treina(page, feitos); let u = await olha(page);
    ver(nome + ': a janela abre sem dizer que a intensidade é opcional, e sem aviso', u.aberta && u.titulo === titulo && u.rotulo === 'Selecione a intensidade do treino' && !u.aviso && !u.invalido, u); await foto(page, feitos + '-a-abre');
    await salva(page); u = await olha(page);
    ver(nome + ', sem nota: não salva, o treino segue em andamento e a janela continua aberta', u.n === n && u.ativos === 1 && u.aberta, u); ver(nome + ', sem nota: o aviso é visto, com o campo marcado e em foco', u.aviso === 'Escolha a intensidade para salvar o treino.' && u.campo && u.invalido === 'true' && u.foco === 'exFinishIntensity', u); await foto(page, feitos + '-b-sem-nota');
    await page.fill('#exFinishComment', 'Só o comentário'); await salva(page); ver(nome + ', só com comentário: também não salva', (await olha(page)).n === n); await page.fill('#exFinishComment', '');
    await page.tap('.ex-finish-cancel'); u = await olha(page); ver(nome + ': "Voltar ao treino" continua livre, sem nota', !u.aberta && u.ativos === 1 && u.n === n, u);
    await page.evaluate(() => finishExerciseWorkout()); u = await olha(page); ver(nome + ': ao reabrir, o aviso anterior não aparece', u.aberta && !u.aviso && !u.invalido, u);
    await salva(page); await page.selectOption('#exFinishIntensity', 'Muito Leve'); u = await olha(page); ver(nome + ': ao escolher a nota, o aviso some', !u.aviso && !u.invalido, u); await foto(page, feitos + '-c-com-nota');
    await salva(page); u = await olha(page); ver(nome + ', com nota e sem comentário: salva', u.n === n + 1 && u.ativos === 0 && !u.aberta && u.r.intensity === 'Muito Leve' && u.r.comment === '' && u.r.incomplete === (feitos < 2), u);
    const f = await chega(page, NOVO, u.r); ver(nome + ': chega aos feedbacks do professor, com a nota', f.length === 1 && f[0].response.intensity === 'Muito Leve', f);
  }
  ver('nenhum erro de JavaScript', !erros.length, erros); await ctx.close();
  { const {ctx, page} = await abrir(br, novo, {width: 320, height: 568}); await treina(page, 0); await salva(page); const u = await olha(page); ver('celular pequeno (320 x 568): o aviso e o campo aparecem na tela', !!u.aviso && u.campo, u); await foto(page, '3-pequeno'); await ctx.close(); }
  await br.close(); for (const d of [velho, novo]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
