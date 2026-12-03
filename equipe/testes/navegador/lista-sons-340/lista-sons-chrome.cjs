'use strict';
// Teste do 1.12.340: lista de sons do professor (vários arquivos, lista ao tocar no aviso, ▶, ✕, tocar no nome para usar).
// Página real do professor, arquivos de áudio FICTÍCIOS (WAV gerado), sem rede. Uso: node equipe/testes/navegador/lista-sons-340/lista-sons-chrome.cjs [pasta]
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..'), SHOTS = process.argv[2] || '/tmp/t340';
const P340 = 'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json', P339 = 'AgendaPersonal-1.12.339-Sons-Firebase-Para-Revisar.agenda.json';
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };
function wav(ms, freq) { const sr = 8000, n = Math.round(sr * ms / 1000), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / sr) * 8000), 44 + i * 2); return b; }
(async () => {
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, P340), 'utf8')), velho = JSON.parse(fs.readFileSync(path.join(RAIZ, P339), 'utf8'));
  fs.mkdirSync(SHOTS, {recursive: true});
  conferir('versão e sequência', novo.version === '1.12.340' && novo.sequence === 446 && !('agendaSignature' in novo));
  const h = novo.files['professor.html'], i = h.indexOf('<script id="ap-sons-biblioteca">');
  conferir('só um bloco novo no professor.html; resto igual', Object.keys(velho.files).every(f => f === 'professor.html' || novo.files[f] === velho.files[f]) && h.slice(0, i) + h.slice(h.indexOf('</script>', i) + 9) === velho.files['professor.html']);
  const srv = http.createServer((q, r) => { r.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); r.end(h); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const nav = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const erros = [];
  const c = await nav.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR'});
  const pg = await c.newPage(); pg.on('pageerror', e => erros.push(e.message)); await pg.route(/^https:/, r => r.abort());
  await pg.goto('http://127.0.0.1:' + srv.address().port + '/'); await pg.waitForTimeout(900);
  await pg.evaluate(() => {
    window.__salvos = []; window.__nativos = [];
    window.Android = Object.assign(window.Android || {}, {getCustomSoundStatus: () => JSON.stringify({restSupported: true}), saveCustomSound: (k, n, t, b) => { window.__nativos.push(k + ':' + n); return JSON.stringify({ok: true, name: n}); }});
    for (const id of ['pauseAudioInput', 'restSoundInput', 'cardioSoundInput']) document.getElementById(id)?.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) window.__salvos.push(id + ':' + f.name); });
  });
  const arquivos = [['2fish-descanso Cris.wav', 440], ['4fish-descanso.wav', 523], ['6fish-descanso Gil.wav', 660]].map(([name, f]) => ({name, mimeType: 'audio/wav', buffer: wav(300, f)}));
  // Escolher áudio (pausa) abre seletor de VÁRIOS e guarda todos.
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.getElementById('pauseAudioFileChoose').click())]);
  conferir('"Escolher áudio" abre seletor de vários arquivos', fc.isMultiple());
  await fc.setFiles(arquivos); await pg.waitForTimeout(600);
  const lista = () => pg.evaluate(() => { const f = document.getElementById('apSonsBiblioteca'); return {aberta: f && !f.hidden, titulo: f?.querySelector('h3')?.textContent, itens: [...(f?.querySelectorAll('li:not(.ap-sb-vazio)') || [])].map(li => li.querySelector('.ap-sb-nome span').textContent + (li.classList.contains('ap-sb-em-uso') ? ' [em uso]' : ''))}; });
  let l = await lista();
  conferir('lista abre com os 3 sons, com nome', l.aberta && l.titulo === 'Som do início da pausa' && l.itens.length === 3 && l.itens[0] === '2fish-descanso Cris.wav', JSON.stringify(l));
  await pg.screenshot({path: SHOTS + '/340-lista.png'});
  // ▶ ouve
  await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-ouvir')[1].click()); await pg.waitForTimeout(150);
  conferir('▶ toca (vira ■) e toca de novo para parar', await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-ouvir')[1].getAttribute('aria-pressed') === 'true'));
  await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-ouvir')[1].click());
  // tocar no nome = usar (vai para o mesmo campo de antes)
  await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-nome')[1].click()); await pg.waitForTimeout(500);
  l = await lista();
  conferir('tocar no nome usa o som pelo mesmo campo do app (pauseAudioInput) e marca "em uso"', (await pg.evaluate(() => window.__salvos)).includes('pauseAudioInput:4fish-descanso.wav') && l.itens[1] === '4fish-descanso.wav [em uso]', JSON.stringify(l));
  await pg.screenshot({path: SHOTS + '/340-em-uso.png'});
  // ✕ apaga
  await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-apagar')[0].click()); await pg.waitForTimeout(400);
  l = await lista();
  conferir('✕ apaga da lista', l.itens.length === 2 && !l.itens.some(n => n.startsWith('2fish')), JSON.stringify(l));
  await pg.evaluate(() => APSonsBiblioteca.fechar());
  // quadradinho abre a lista (não o seletor)
  let abriuSeletor = false; pg.once('filechooser', () => { abriuSeletor = true; });
  await pg.evaluate(() => document.getElementById('pauseAudioChoose').click()); await pg.waitForTimeout(400);
  l = await lista();
  conferir('quadradinho do aviso abre a lista guardada (sem abrir arquivos)', l.aberta && l.itens.length === 2 && !abriuSeletor, JSON.stringify(l));
  await pg.evaluate(() => APSonsBiblioteca.fechar());
  // descanso: lista própria; usar passa pelo caminho nativo de sempre (restSoundInput → Android.saveCustomSound)
  const [fc2] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.querySelector('[data-audio-file="rest"]').click())]);
  await fc2.setFiles(arquivos.slice(0, 2)); await pg.waitForTimeout(600);
  l = await lista();
  conferir('descanso tem lista própria (2 sons)', l.titulo === 'Som do descanso do treino' && l.itens.length === 2, JSON.stringify(l));
  await pg.evaluate(() => document.querySelectorAll('#apSonsBiblioteca .ap-sb-nome')[0].click()); await pg.waitForTimeout(800);
  const nat = await pg.evaluate(() => ({salvos: window.__salvos, nativos: window.__nativos}));
  conferir('usar no descanso entrega ao campo de sempre (restSoundInput)', nat.salvos.includes('restSoundInput:2fish-descanso Cris.wav'), JSON.stringify(nat));
  // Um arquivo só: usa direto (como antes) e guarda na lista.
  await pg.evaluate(() => APSonsBiblioteca.fechar());
  const [fc3] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => document.querySelector('.sound-source-actions [data-cardio-sound-choose]').click())]);
  await fc3.setFiles([arquivos[2]]); await pg.waitForTimeout(600);
  conferir('um arquivo só: usa direto, como antes, e guarda na lista', (await pg.evaluate(() => window.__salvos)).includes('cardioSoundInput:6fish-descanso Gil.wav') && (await pg.evaluate(() => APSonsBiblioteca.listar('cardio'))).length === 1);
  await c.close();
  conferir('nenhum erro de página', erros.length === 0, erros.join(' | '));
  await nav.close(); srv.close();
  console.log(`\n${ok} ok, ${falhas} falha(s). Capturas em ${SHOTS}`); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
