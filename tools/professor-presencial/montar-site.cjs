'use strict';
// Monta a página publicada do app do professor presencial: a página de montar.cjs + conta do professor (conta-presencial.js,
// autorizada pelo Tiago em 21/12/2026: "não travou, pode ligar na minha conta") + descanso na tela bloqueada
// (descanso-presencial.js) + manifesto e ícone roxo próprios, para instalar na tela inicial ao lado do APK.
// Vai para um SITE PRÓPRIO do Firebase Hosting, agenda-personal-presencial.web.app (.github/workflows/publicar-site-presencial.yml);
// o site dos alunos não muda.
// A página publicada não tem dado de aluno nenhum: eles só chegam depois da entrada com a conta do professor.
// Uso (da raiz): node tools/professor-presencial/montar-site.cjs <pasta de saída>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {montar, bloco} = require('./montar.cjs');
const ler = n => fs.readFileSync(path.join(__dirname, n), 'utf8');

// Pontos da sincronização do app avisam conta-presencial.js, e receber da conta deixa de esperar que a ficha e o treino
// (aqui só de leitura) sejam fechados: só treino em andamento e janela de edição adiam. Cada trecho tem de existir uma única vez.
const GANCHOS = {'ap-teacher-sync-core': [
  ['async function I(o=null){if(d||l||!r())return;', 'if(!o&&window.APPresencialConta?.pular())return;', 'depois'],
  ['S=(e,a="info")=>{', 'window.APPresencialConta?.aviso(e,a);', 'depois'],
  ['document.querySelector(".dialog.open', ':not(#workoutStudentDialog):not(#workoutDayDialog)', 'depois'],
  ['o.oncomplete=()=>{c=e,', 'window.APPresencialConta?.sincronizou(e.revision),', 'depois']
],
// Painel de feedbacks: a atualização automática pergunta antes, para não pesar no treino.
'ap-feedback-teacher': [
  // Desde a 1.12.400 a E tem uma linha própria para quando já está buscando (repetir); o adiamento entra depois dela.
  ['async function E(t=!0){if(!n()||!o())return;if(r)return void(repetir=repetir||t);', 'if(!t&&window.APPresencialConta?.adiarFeedback())return;', 'depois']
],
// Etiqueta e ordem pela aula de hoje: as aulas de quem não pagou estão em pausa, como no APK.
'ap-student-lesson-priority': [
  ['if(!student||student.archived===true||', 'window.APPresencialConta?.naoPagou(student)||', 'depois']
]};
// Lista de alunos: quem não pagou conta como inativo (conta-presencial.js), no ponto em que a lista separa quem foi desativado nos
// treinos; e o arquivado por atraso não fica escondido. É o código principal da página, sem id.
const LISTA = [
  ['const students=state.students.filter(s=>s.archived!==true&&', 'const students=state.students.filter(s=>(s.archived!==true||window.APPresencialConta?.porAtraso(s)===true)&&'],
  ["(!status||(status==='inactive')===(s.workoutInactive===true", "(!status||(status==='inactive')===(s.workoutInactive===true||window.APPresencialConta?.naoPagou(s)===true"]
];
function ganchos(html) {
  for (const [id, pontos] of Object.entries(GANCHOS)) {
    const b = bloco(html, id); let t = b.texto;
    for (const [onde, texto] of pontos) { if (t.split(onde).length !== 2) throw new Error(id + ' mudou: ' + onde); t = t.replace(onde, () => onde + texto); }
    html = html.slice(0, b.ini) + t + html.slice(b.fim);
  }
  for (const [de, para] of LISTA) { if (html.split(de).length !== 2) throw new Error('renderWorkouts mudou: ' + de); html = html.replace(de, () => para); }
  return html;
}

const MANIFESTO = {
  id: '/', name: 'Agenda Personal Presencial', short_name: 'Presencial', lang: 'pt-BR', start_url: '/', scope: '/', display: 'standalone',
  background_color: '#08070c', theme_color: '#08070c',
  icons: [192, 512].flatMap(n => [
    {src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any'},
    {src: `/icon-maskable-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable'}])
};

// Cortina de abertura: vale desde a primeira linha da página, antes de qualquer conteúdo. Mesmo fundo do manifesto e mesmo logo, no
// tamanho e no lugar medidos no vídeo do Xiaomi do Tiago (imagem de 274 px, círculo de 222 px, no centro da tela inteira; a página
// começa abaixo da barra de status, daí os 10 px). Ao sair, o logo cresce de leve enquanto a tela de treino aparece. abertura-presencial.js a retira; se ele não rodar, ela some sozinha em 30 s.
const CORTINA = '<style id="ap-presencial-cortina">html[data-ap-abrindo]{background:#08070c;overflow:hidden!important;scrollbar-width:none}html[data-ap-abrindo]::-webkit-scrollbar{display:none}'
  + 'html[data-ap-abrindo]::before,html[data-ap-abrindo]::after{content:"";position:fixed;z-index:2147483647;animation:ap-cortina 1ms linear 30s forwards}'
  + 'html[data-ap-abrindo]::before{inset:0;background:#08070c}'
  + 'html[data-ap-abrindo]::after{left:50%;top:calc(50% - 10px);width:274px;height:274px;margin:-137px 0 0 -137px;clip-path:circle(111px);background:url(data:image/webp;base64,'
  + fs.readFileSync(path.join(__dirname, 'abertura.webp')).toString('base64') + ') center/100% 100%}'
  + 'html[data-ap-abrindo=saindo]::before,html[data-ap-abrindo=saindo]::after{opacity:0;transition:opacity .28s ease-out,transform .28s ease-out;pointer-events:none}'
  + '@media (prefers-reduced-motion:no-preference){html[data-ap-abrindo=saindo]::after{transform:scale(1.18)}}'
  + '@keyframes ap-cortina{to{visibility:hidden}}</style><script>document.documentElement.setAttribute("data-ap-abrindo","")</script>';

function pagina() {
  const {html, versao, inicio} = montar();
  const cabeca = CORTINA + '<meta name="robots" content="noindex,nofollow"><link rel="manifest" href="/manifest.webmanifest">'
    + '<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png">'
    + '<script id="ap-presencial-site">window.__AP_PRESENCIAL_SITE={conta:true}</script>';
  // O mesmo SDK do Firebase que o aplicativo leva dentro dele (nada baixado de fora).
  const sdk = '<script id="ap-firebase-packed" type="application/octet-stream">' + bloco(inicio, 'ap-firebase-packed', ' type="application/octet-stream"').texto + '</script>'
    + '<script id="ap-firebase-loader">' + bloco(inicio, 'ap-firebase-loader').texto + '</script>';
  const trechos = [['ap-presencial-descanso', 'descanso-presencial.js'], ['ap-presencial-conta', 'conta-presencial.js'], ['ap-presencial-abertura', 'abertura-presencial.js']].map(([id, n]) => {
    const t = ler(n); if (t.includes('</script')) throw new Error(n + ' não pode conter </script'); return `<script id="${id}">${t}</script>`; }).join('');
  let p = ganchos(html); const i = p.indexOf('<head>') + 6; p = p.slice(0, i) + cabeca + p.slice(i);
  const fim = p.lastIndexOf('</body>'); p = p.slice(0, fim) + sdk + trechos + p.slice(fim);
  return {versao, html: p.replace(/<title>[^<]*<\/title>/, '<title>Agenda Personal Presencial</title>')};
}

module.exports = {pagina, MANIFESTO};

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
