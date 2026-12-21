'use strict';
// Teste no Chromium da correção "professor-video-apagado-libera": exercício apagado do catálogo libera o vídeo.
// Página real do professor (referência do manifesto + a correção, montada pela mesma regra do UpdateAreaPatch), sem dado de aluno,
// sem rede. A ficha usada é fictícia, criada só na memória da página.
// Uso: node equipe/testes/navegador/video-apagado-libera/video-apagado-chrome.cjs [correcao.agenda.json] [--telas <pasta>]
// CONTROLE: na referência sem a correção, o vídeo do apagado continua bloqueado e o roteiro precisa reprovar.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const correcaoArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json');
const telas = opt('--telas');
// O mesmo vídeo em dois formatos de link, e vídeos fictícios para os outros casos.
const VIDEO = 'https://youtube.com/shorts/chBOn8p7g7U', MESMO = 'https://youtu.be/chBOn8p7g7U';
const LIVRE = 'https://youtu.be/bbbbbbbbbbb', PROPRIO = 'https://youtu.be/ccccccccccc';
let falhas = 0, mudo = false;
const conferir = (nome, ok, detalhe = '') => { if (!mudo) console.log((ok ? 'OK ' : 'FALHOU ') + nome + (ok || !detalhe ? '' : ' :: ' + detalhe)); if (!ok) falhas++; return ok; };

async function professor(browser, html) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', deviceScaleFactor: 2});
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 300)));
  page.on('dialog', d => d.accept());
  await page.route('**/*', r => r.request().url() === 'http://agenda.test/' ? r.fulfill({contentType: 'text/html', body: html}) : r.abort());
  await page.goto('http://agenda.test/', {waitUntil: 'domcontentloaded', timeout: 90000});
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(() => {
    const it = workoutCatalogItems(); showScreen('workouts');
    return {a: it.find(e => e.name === 'Abdominal Máquina').id, b: it.find(e => e.name === 'Abdominal Crunches Máquina').id};
  });
  const abrir = (id, foco) => page.evaluate(([id, foco]) => { closeDialog('workoutExerciseDialog'); openCatalogExerciseEditor(id, foco); }, [id, foco]);
  const salvar = () => page.evaluate(() => document.getElementById('workoutExerciseForm').requestSubmit());
  const espera = () => page.waitForTimeout(400);
  const video = id => page.evaluate(id => workoutCatalogItems().find(e => e.id === id)?.video || '', id);
  const quadro = () => page.evaluate(() => { const box = document.getElementById('workoutVideoDuplicateWarning'); return {visivel: !!box && !box.hidden, texto: box ? box.innerText : ''}; });
  const ficha = exercises => page.evaluate(exercises => {
    closeDialog('workoutExerciseDialog');
    state.workoutPlans = [{id: 'plano-teste', studentId: 'aluno-teste', name: 'Ficha de teste', createdAt: Date.now(), updatedAt: Date.now(),
      days: [{id: 'dia-teste', name: 'Treino A', exercises}]}];
    save();
  }, exercises);
  const copiaNaFicha = id => page.evaluate(id => (state.workoutPlans.find(p => p.id === 'plano-teste')?.days[0].exercises || []).find(e => e.id === id)?.video || '', id);

  // 1. Exercício antigo com o vídeo, e uma cópia dele numa ficha (como no aparelho do Tiago).
  await abrir(ids.a, 'video'); await page.fill('#workoutExerciseVideo', VIDEO); await salvar(); await espera();
  conferir('exercício antigo salva o vídeo', /chBOn8p7g7U/.test(await video(ids.a)));
  await ficha([{id: 'copia-a', name: 'Abdominal Máquina', catalogId: ids.a, video: VIDEO, sets: '3', reps: '12'},
    {id: 'livre', name: 'Exercício Livre Da Ficha', catalogId: '', video: LIVRE, sets: '3', reps: '12'}]);

  // 2. Antes de apagar: o mesmo vídeo no exercício novo continua bloqueado (regra do 1.12.381).
  await abrir(ids.b, 'video'); await page.fill('#workoutExerciseVideo', MESMO); await page.waitForTimeout(200); await salvar(); await espera();
  conferir('antes de apagar: o mesmo vídeo no outro exercício não salva', !(await video(ids.b)), await video(ids.b));

  // 3. Apaga o antigo do catálogo. Está na ficha, então fica guardado como apagado e a ficha continua igual.
  await page.evaluate(a => { closeDialog('workoutExerciseDialog'); deleteCatalogExercise(a); }, ids.a);
  await espera();
  conferir('o antigo sai da lista de exercícios', await page.evaluate(a => !workoutCatalogItems().some(e => e.id === a), ids.a));
  conferir('a cópia na ficha continua com o vídeo', /chBOn8p7g7U/.test(await copiaNaFicha('copia-a')));

  // 4. Depois de apagar: o exercício novo aceita o vídeo, sem aviso.
  await abrir(ids.b, 'video'); await page.fill('#workoutExerciseVideo', MESMO); await page.waitForTimeout(200);
  const q = await quadro();
  conferir('depois de apagar: sem aviso de vídeo repetido', !q.visivel, JSON.stringify(q));
  if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, 'liberado.png')}); }
  await salvar(); await espera();
  conferir('depois de apagar: o exercício novo salva o vídeo', /chBOn8p7g7U/.test(await video(ids.b)), await video(ids.b));
  conferir('a ficha não mudou: a cópia do apagado continua com o vídeo', /chBOn8p7g7U/.test(await copiaNaFicha('copia-a')));

  // 5. O bloqueio continua para quem está vivo: o vídeo agora é do exercício novo.
  const n = await page.evaluate(() => state.exerciseCatalog.length);
  await abrir('', ''); await page.fill('#workoutExerciseName', 'Exercício De Teste'); await page.fill('#workoutExerciseVideo', VIDEO); await salvar(); await espera();
  conferir('outro exercício com o vídeo do novo: não salva', (await page.evaluate(() => state.exerciseCatalog.length)) === n);

  // 6. Exercício solto da ficha (sem ligação com o apagado) continua bloqueando o vídeo dele.
  await abrir(ids.b, 'video'); await page.fill('#workoutExerciseVideo', LIVRE); await salvar(); await espera();
  conferir('vídeo de exercício que continua na ficha: não salva', /chBOn8p7g7U/.test(await video(ids.b)), await video(ids.b));

  // 7. Exercício criado pelo professor, posto na ficha e apagado: também libera.
  await abrir('', ''); await page.fill('#workoutExerciseName', 'Remada Própria Antiga'); await page.fill('#workoutExerciseVideo', PROPRIO); await salvar(); await espera();
  const proprio = await page.evaluate(() => state.exerciseCatalog.find(e => e.name === 'Remada Própria Antiga')?.id || '');
  conferir('exercício próprio criado', !!proprio);
  await page.evaluate(([id, v]) => { const p = state.workoutPlans[0]; p.days[0].exercises.push({id: 'copia-propria', name: 'Remada Própria Antiga', catalogId: id, video: v, sets: '3', reps: '10'}); save(); }, [proprio, PROPRIO]);
  await page.evaluate(id => { closeDialog('workoutExerciseDialog'); deleteCatalogExercise(id); }, proprio); await espera();
  conferir('próprio apagado fica guardado como apagado (está na ficha)', await page.evaluate(id => state.exerciseCatalog.find(e => e.id === id)?.catalogRemoved === true, proprio));
  const m = await page.evaluate(() => state.exerciseCatalog.length);
  await abrir('', ''); await page.fill('#workoutExerciseName', 'Remada Técnica Nova'); await page.fill('#workoutExerciseVideo', PROPRIO); await salvar(); await espera();
  conferir('exercício novo com o vídeo do próprio apagado: salva', (await page.evaluate(() => state.exerciseCatalog.length)) === m + 1);
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const m = L.lerJson(path.join(root, 'equipe/canonico/manifesto.json')), base = L.referenciaEfetiva(m);
  const correcao = L.lerJson(correcaoArq), montado = L.aplicarCorrecao(base, correcao);
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Referência ' + base.version + '/' + base.sequence + ' + ' + correcao.id + ' ' + correcao.version);
    await professor(browser, montado.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await professor(browser, base.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor da referência ' + base.version + ' sem a correção');
    conferir('controle: sem a correção o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
