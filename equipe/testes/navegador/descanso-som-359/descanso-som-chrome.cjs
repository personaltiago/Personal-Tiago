'use strict';
// Teste no Chrome do 1.12.359 (som do fim do descanso sem atraso), com o 1.12.358 como comparação. Lê os pacotes da raiz e serve
// a página real do aluno num servidor local. Aluno e som FICTÍCIOS: um WAV de 20 s gerado aqui e gravado no armazenamento do
// aparelho (IndexedDB) como o som personalizado do descanso. Para imitar o celular, decodificar um áudio leva 2,5 s a mais
// (decodeAudioData atrasado de propósito). Mede o tempo entre o fim do descanso (restUntil) e o início do som.
// O toque com a tela bloqueada só se confere no aparelho.
// Uso: node equipe/testes/navegador/descanso-som-359/descanso-som-chrome.cjs
const {chromium} = require(process.env.PLAYWRIGHT_CORE || '/tmp/pwc/node_modules/playwright-core');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const RAIZ = path.resolve(__dirname, '../../../..');
const P = {
  '358': 'AgendaPersonal-1.12.358-Guia-Professor-Letra-Maior-Para-Revisar.agenda.json',
  '359': 'AgendaPersonal-1.12.359-Som-Do-Descanso-Sem-Atraso-Para-Revisar.agenda.json'
};
const ATRASO_DECODIFICAR = 2500, DESCANSO = 6000;
let ok = 0, falhas = 0;
const conferir = (nome, cond, detalhe = '') => { if (cond) ok++; else falhas++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + nome + (detalhe ? ' — ' + detalhe : '')); };

function wav(segundos) {
  const taxa = 8000, n = taxa * segundos, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(taxa, 24); b.writeUInt32LE(taxa * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(i / 8)), 44 + i * 2);
  return b;
}
const AREA = {enabled: true, plans: [{id: 'p1', name: 'Ficha', organization: 'week', days: [{id: 'd0', name: 'Glúteo', weekday: 1,
  exercises: [{id: 'e0', name: 'Agachamento', muscles: 'Glúteo', rows: [{reps: '12', load: null, rest: 60}]}]}]}]};

(async () => {
  const pac = Object.fromEntries(Object.entries(P).map(([v, f]) => [v, JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'))]));
  conferir('versão e sequência do 1.12.359', pac['359'].version === '1.12.359' && pac['359'].sequence === 465 && !('agendaSignature' in pac['359']));
  const som = wav(20);
  const servidor = http.createServer((req, res) => {
    const v = req.url.split('?')[0].slice(1, 4), f = pac[v]?.files['index.html'];
    if (f === undefined) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(f);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + servidor.address().port;
  const navegador = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']});
  const resultado = {};
  for (const v of ['358', '359']) {
    const ctx = await navegador.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true, locale: 'pt-BR'});
    const pg = await ctx.newPage(); const erros = [];
    pg.on('pageerror', e => erros.push(e.message));
    await pg.addInitScript(atraso => {
      window.__sons = []; window.__decodificacoes = 0;
      const decodificar = BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData = function (dados) {
        window.__decodificacoes++; const r = decodificar.call(this, dados);
        return r.then(b => new Promise(ok => setTimeout(() => ok(b), atraso)));
      };
      const iniciar = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function () { window.__sons.push({quando: Date.now(), duracao: this.buffer?.duration}); return iniciar.apply(this, arguments); };
    }, ATRASO_DECODIFICAR);
    await pg.goto(BASE + '/' + v + '.html'); await pg.waitForTimeout(800);
    // som personalizado do descanso gravado no aparelho do aluno (como depois de baixado do professor)
    await pg.evaluate(async bytes => {
      const dados = new Uint8Array(bytes).buffer;
      const db = await new Promise((ok, erro) => { const r = indexedDB.open('agenda_workout_audio_v1', 1); r.onupgradeneeded = () => r.result.createObjectStore('records'); r.onsuccess = () => ok(r.result); r.onerror = erro; });
      await new Promise((ok, erro) => { const tx = db.transaction('records', 'readwrite');
        tx.objectStore('records').put({kind: 'rest', professorId: 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', revision: 'revisaoficticia0001', custom: true, name: 'Som fictício',
          bytes: dados.byteLength, type: 'audio/wav', sha256: 'a'.repeat(64), data: dados, pending: false}, 'student:aluno-teste:rest');
        tx.oncomplete = ok; tx.onerror = erro; });
      db.close();
    }, [...som]);
    const r = await pg.evaluate(async ([area, descanso]) => {
      window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'aluno-teste', area};
      window.dispatchEvent(new Event('ap-student-ready'));
      await APWorkoutAudio.ready();
      const temSom = APWorkoutAudio.status().kinds.rest.custom;
      const id = APStudentModel.workouts(area)[0].id; exActiveId = id; exIndex = 0;
      const store = exStore(); store.active[id] = {startedAt: Date.now(), loads: {}, done: {}, lastExercise: null, id};
      const fim = Date.now() + descanso; store.active[id].restUntil = fim; exSave(store);
      await new Promise(ok => setTimeout(ok, descanso + 5000));
      return {temSom, fim, sons: window.__sons, decodificacoes: window.__decodificacoes};
    }, [AREA, DESCANSO]);
    const toque = r.sons.find(s => s.duracao > 19);
    resultado[v] = {atraso: toque ? toque.quando - r.fim : null, toques: r.sons.filter(s => s.duracao > 19).length, decodificacoes: r.decodificacoes, temSom: r.temSom, erros};
    console.log(v + ': ' + JSON.stringify(resultado[v]));
    await ctx.close();
  }
  await navegador.close(); servidor.close();
  const a = resultado['358'], b = resultado['359'];
  conferir('o som personalizado do teste foi carregado nos dois', a.temSom && b.temSom);
  conferir('1.12.358 reproduz o defeito: toca com atraso de pelo menos 2,5 s', a.atraso >= ATRASO_DECODIFICAR, a.atraso + ' ms');
  conferir('1.12.359: toca até 0,6 s depois do fim do descanso (a conferência roda a cada 0,5 s)', b.atraso !== null && b.atraso >= 0 && b.atraso <= 600, b.atraso + ' ms');
  conferir('1.12.359: toca uma vez só', b.toques === 1, String(b.toques));
  conferir('1.12.359: o som é decodificado uma vez só (pronto no início do descanso)', b.decodificacoes === 1, String(b.decodificacoes));
  conferir('sem erros na página', !a.erros.length && !b.erros.length, [...a.erros, ...b.erros].join(' | '));
  console.log(`\n${ok} ok, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
