'use strict';
// Teste no Chromium do 1.12.381 (Exercícios: vídeo repetido não salva). Página real do professor, sem dado de aluno, sem rede.
// Uso: node equipe/testes/navegador/video-repetido-381/video-repetido-chrome.cjs [pacote] [--telas <pasta>]
// CONTROLE: no 1.12.380 (fixo) o mesmo vídeo é salvo no segundo exercício e o roteiro precisa reprovar.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..');
const L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const pacoteArq = args.find(a => a.endsWith('.agenda.json')) || path.join(root, 'AgendaPersonal-1.12.381-Video-Repetido-Nao-Salva-Para-Revisar.agenda.json');
const telas = opt('--telas');
// Link do print do Tiago (vídeo público do YouTube) e a mesma demonstração escrita de outro jeito.
const VIDEO = 'https://youtube.com/shorts/chBOn8p7g7U?is=R4YQVPCcj3h0C5hb', MESMO = 'https://youtu.be/chBOn8p7g7U', OUTRO = 'https://youtube.com/shorts/aaaaaaaaaaa';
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
    window.__avisos = []; const t = toast; toast = function (m, ...r) { window.__avisos.push(String(m)); return t(m, ...r); };
    const it = workoutCatalogItems(); showScreen('workouts');
    return {a: it.find(e => e.name === 'Abdominal Máquina').id, b: it.find(e => e.name === 'Abdominal Crunches Máquina').id};
  });
  const abrir = (id, foco) => page.evaluate(([id, foco]) => { closeDialog('workoutExerciseDialog'); openCatalogExerciseEditor(id, foco); }, [id, foco]);
  const salvar = () => page.evaluate(() => { window.__avisos.length = 0; document.getElementById('workoutExerciseForm').requestSubmit(); });
  const video = id => page.evaluate(id => workoutCatalogItems().find(e => e.id === id)?.video || '', id);
  const quadro = () => page.evaluate(() => {
    const box = document.getElementById('workoutVideoDuplicateWarning'), r = box.getBoundingClientRect();
    const ponto = y => { const e = r.height ? document.elementFromPoint(r.x + 24, y) : null; return !!e && box.contains(e); };
    return {visivel: !box.hidden && r.height > 0, naTela: ponto(r.top + 8) && ponto(r.bottom - 8) && ponto(r.top + r.height / 2), texto: box.innerText, aberto: document.getElementById('workoutExerciseDialog').open ?? !document.getElementById('workoutExerciseDialog').hidden, avisos: window.__avisos.slice()};
  });

  // 1. Primeiro exercício recebe o vídeo normalmente.
  await abrir(ids.a, 'video'); await page.fill('#workoutExerciseVideo', VIDEO); await salvar(); await page.waitForTimeout(400);
  conferir('primeiro exercício salva o vídeo', /chBOn8p7g7U/.test(await video(ids.a)));

  // 2. Segundo exercício, mesmo vídeo com outro formato de link: não salva.
  await abrir(ids.b, 'video'); await page.fill('#workoutExerciseVideo', MESMO); await page.waitForTimeout(200); await salvar(); await page.waitForTimeout(400);
  const q = await quadro();
  conferir('mesmo vídeo em outro exercício do catálogo: não salva', !(await video(ids.b)), await video(ids.b));
  conferir('aviso visível e na tela, dizendo onde o vídeo já está', q.visivel && q.naTela && /Abdominal Máquina/.test(q.texto) && /Não dá para salvar/.test(q.texto), JSON.stringify(q));
  conferir('aviso inteiro à vista: nada por cima (barra de baixo ou mensagem)', q.naTela, JSON.stringify(q));
  if (telas && !mudo) { fs.mkdirSync(telas, {recursive: true}); await page.screenshot({path: path.join(telas, 'bloqueado.png')}); }

  // 3. Outro vídeo no segundo exercício: salva.
  await page.fill('#workoutExerciseVideo', OUTRO); await salvar(); await page.waitForTimeout(400);
  conferir('vídeo diferente: salva', /aaaaaaaaaaa/.test(await video(ids.b)), await video(ids.b));

  // 4. Exercício novo (Criar exercício) com o vídeo já usado: não salva.
  const antes = await page.evaluate(() => state.exerciseCatalog.length);
  await abrir('', ''); await page.fill('#workoutExerciseName', 'Exercício De Teste'); await page.fill('#workoutExerciseVideo', VIDEO); await salvar(); await page.waitForTimeout(400);
  conferir('exercício novo com vídeo já usado: não salva', (await page.evaluate(() => state.exerciseCatalog.length)) === antes);

  // 5. Duplicata antiga (de antes desta versão): editar outro campo continua possível.
  await page.evaluate(([b, v]) => { closeDialog('workoutExerciseDialog'); state.exerciseCatalogOverrides = {...state.exerciseCatalogOverrides, [b]: {...state.exerciseCatalogOverrides[b], video: v}}; save(); }, [ids.b, VIDEO]);
  await abrir(ids.b, ''); await page.fill('#workoutExerciseObservations', 'Observação nova'); await salvar(); await page.waitForTimeout(400);
  conferir('duplicata antiga: editar a observação salva', await page.evaluate(b => workoutCatalogItems().find(e => e.id === b).observations === 'Observação nova', ids.b));

  // 6. Opção "Aviso de vídeo repetido" desligada na Central de atualizações: não bloqueia.
  await page.evaluate(() => { state.teacherFeatures = {...(state.teacherFeatures || {}), version: 1, duplicateVideoWarning: false}; save(); });
  conferir('opção do aviso desligada (como a Central grava)', await page.evaluate(() => APTeacherFeatures.enabled('duplicateVideoWarning') === false));
  const n = await page.evaluate(() => state.exerciseCatalog.length);
  await abrir('', ''); await page.fill('#workoutExerciseName', 'Outro Exercício De Teste'); await page.fill('#workoutExerciseVideo', MESMO); await salvar(); await page.waitForTimeout(400);
  conferir('com o aviso desligado na Central: salva', (await page.evaluate(() => state.exerciseCatalog.length)) === n + 1);
  conferir('sem erro de JavaScript', erros.length === 0, erros.join(' | '));
  await ctx.close();
}

(async () => {
  const pacote = JSON.parse(fs.readFileSync(pacoteArq, 'utf8'));
  const anterior = L.lerJson(path.join(root, 'AgendaPersonal-1.12.380-Foto-Do-Aluno-Encaixada-Para-Revisar.agenda.json'));
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox'], ...(process.env.CHROME ? {executablePath: process.env.CHROME} : {})});
  try {
    console.log('Pacote ' + pacote.version + ' (' + path.basename(pacoteArq) + ')');
    await professor(browser, pacote.files['professor.html']);
    const reais = falhas; mudo = true; falhas = 0;
    try { await professor(browser, anterior.files['professor.html']); } catch (_) { falhas++; }
    const ctl = falhas; mudo = false; falhas = reais;
    console.log('Controle: página do professor do ' + anterior.version + ' (anterior à mudança)');
    conferir('controle: no ' + anterior.version + ' o roteiro reprova (' + ctl + ' verificações)', ctl > 0);
  } finally { await browser.close(); }
  console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
