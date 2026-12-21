'use strict';
// Monta a VERSÃO DE TESTE publicada do modo presencial (autorizada pelo Tiago: "Pode publicar o protótipo para eu testar no Xiaomi"):
// a página de montar.cjs + alunos FICTÍCIOS + manifesto e ícone roxo próprios, para instalar na tela inicial ao lado do APK.
// Vai para um CANAL SEPARADO do Firebase Hosting (.github/workflows/publicar-prototipo-presencial.yml); o site dos alunos não muda.
// Sem conta, sem Firestore, sem dados de alunos.
// Uso (da raiz): node tools/professor-presencial/montar-site.cjs <pasta de saída>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {montar} = require('./montar.cjs');
const EXERCICIOS = require('./exercicios-exemplo.json');
const ALUNOS = 15, FICHAS = 10, DIAS = 10, POR_TREINO = 7; // o formato medido no relatório: 10 alunos com ficha de 10 treinos

function dados() {
  const students = Array.from({length: ALUNOS}, (_, a) => ({id: 'ex-s' + a, name: 'Exemplo ' + String(a + 1).padStart(2, '0'), studentType: 'presencial', phone: ''}));
  const workoutPlans = Array.from({length: FICHAS}, (_, a) => ({id: 'ex-p' + a, studentId: 'ex-s' + a, name: 'Ficha de exemplo', organization: 'week', visibility: 'always', startDate: '2026-12-01',
    days: Array.from({length: DIAS}, (_, d) => ({id: `ex-d${a}-${d}`, name: 'Treino ' + String.fromCharCode(65 + d), weekday: d % 7,
      exercises: Array.from({length: POR_TREINO}, (_, j) => { const e = EXERCICIOS[(a * 11 + d * POR_TREINO + j) % EXERCICIOS.length];
        return {id: `ex-x${a}-${d}-${j}`, name: e.name, catalogId: e.id, sets: '3', reps: '12', load: '20', rest: '60s'}; })}))}));
  return {students, lessons: [], occurrenceStatus: {}, payments: [], history: [], workoutExecutions: [], workoutDrafts: {}, workoutPlans};
}

const MANIFESTO = {
  id: '/', name: 'Agenda Personal Presencial', short_name: 'Presencial', lang: 'pt-BR', start_url: '/', scope: '/', display: 'standalone',
  background_color: '#08070c', theme_color: '#08070c',
  icons: [192, 512].flatMap(n => [
    {src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any'},
    {src: `/icon-maskable-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable'}])
};

function pagina() {
  const {html, versao} = montar();
  const cabeca = '<meta name="robots" content="noindex,nofollow"><link rel="manifest" href="/manifest.webmanifest">'
    + '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png">'
    + '<script id="ap-presencial-exemplo">window.__AP_PRESENCIAL_SITE=' + JSON.stringify({dados: dados()}).replace(/</g, '\\u003c') + '</script>';
  const i = html.indexOf('<head>') + 6;
  return {versao, html: (html.slice(0, i) + cabeca + html.slice(i)).replace(/<title>[^<]*<\/title>/, '<title>Agenda Personal Presencial</title>')};
}

module.exports = {pagina, dados, MANIFESTO};

if (require.main === module) {
  const saida = process.argv[2] && path.resolve(process.argv[2]);
  if (!saida) { console.error('Informe a pasta de saída.'); process.exit(2); }
  const {html, versao} = pagina();
  fs.mkdirSync(saida, {recursive: true});
  fs.writeFileSync(path.join(saida, 'index.html'), html);
  fs.writeFileSync(path.join(saida, 'manifest.webmanifest'), JSON.stringify(MANIFESTO, null, 1) + '\n');
  fs.writeFileSync(path.join(saida, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  for (const n of fs.readdirSync(path.join(__dirname, 'icones'))) fs.copyFileSync(path.join(__dirname, 'icones', n), path.join(saida, n));
  console.log('Referência ' + versao);
  console.log('index.html ' + crypto.createHash('sha256').update(html).digest('hex'));
}
