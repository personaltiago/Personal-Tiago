'use strict';
// O que muda em cada página para o pet ficar jogável. Cada trecho trocado precisa aparecer exatamente uma vez no bloco da referência; se a
// referência mudou, a troca falha aqui em vez de sobrescrever em silêncio. Usado por tools/gerar-412.cjs e pelos testes.
const fs = require('node:fs'), path = require('node:path'), modelo = require('./modelo.cjs'), {comprimido} = require('./empacota.cjs');
function troca(t, de, para) { const n = t.split(de).length - 1; if (n !== 1) throw Error(`trecho aparece ${n}x: ${de.slice(0, 110)}`); return t.replace(de, () => para); }
const trocas = l => t => l.reduce((a, [de, para]) => troca(a, de, para), t);

const arte = trocas([['e.APMascotHomes?.hydrate(c);', 'e.APMascotHomes?.hydrate(c),e.APPetJogo?.hydrate(c);']]);

const mascote = trocas([
  ["      if (event.target.closest('[data-mascot-choose]')) R();\n", "      if (event.target.closest('[data-mascot-choose]')) R();\n      else if (event.target.closest('.ap-habitat-play')) {\n        APMascotPetting.cancel(card);\n        window.APPetJogo?.abrir(card);\n      }\n"],
  ["    if (APMascotPetting.preserve?.(card, state)) {\n", "    if (APMascotPetting.preserve?.(card, state)) {\n      window.APPetJogo?.cartao(card, state);\n"],
  ["    '<button type=\"button\" class=\"ap-habitat-house\" aria-label=\"Abrir a loja e personalizar o mascote\">' +\n", "    (window.APPetJogo && !APMascotArt.error() ? '<button type=\"button\" class=\"ap-habitat-house ap-habitat-play\" aria-label=\"Brincar com ' + p(state.name) + '\">' + APPetJogo.icone + '<span>Brincar</span></button>' : '') +\n    '<button type=\"button\" class=\"ap-habitat-house\" aria-label=\"Abrir a loja e personalizar o mascote\">' +\n"],
  ["  APMascotPetting.bind(card, () => g(), () => !!d() && !f() && w());\n", "  window.APPetJogo?.cartao(card, state);\n  APMascotPetting.bind(card, () => g(), () => !!d() && !f() && w());\n"],
  ['APMascotHomes.decorate(a("apMascotArt").closest(".ap-mascot-stage"),t),', 'APMascotHomes.decorate(a("apMascotArt").closest(".ap-mascot-stage"),t),window.APPetJogo?.cartao(a("apMascotArt").closest(".ap-mascot-stage"),t),'],
  ['As opções acompanham a fase do seu mascote.</p>', 'As opções acompanham a fase do seu mascote. Roupas, comida e brinquedos ficam no botão Brincar.</p>'],
  ['a("apWorkoutMotivationArt").innerHTML=A(c,!0),', 'a("apWorkoutMotivationArt").innerHTML=A(c,!0),window.APPetJogo?.cartao(a("apWorkoutMotivationArt"),c),']
]);

const professor = trocas([
  ['"<strong data-mascot-name>"+r(e.name)+"</strong>")+', '"<strong data-mascot-name>"+r(e.name)+"</strong>").replace(\'<button type="button" class="ap-habitat-house"\',t=>window.APPetJogo?\'<button type="button" class="ap-habitat-house ap-habitat-play" aria-label="Brincar com o pet" onclick="window.parent.postMessage({kind:\\\'AP_OPEN_TEACHER_MASCOT\\\',tab:\\\'play\\\'},\\\'*\\\')">\'+APPetJogo.icone+"<span>Brincar</span></button>"+t:t)+'],
  ['}(n,l,c(e,l))}catch(e){}}', '}(n,l,c(e,l)),window.APPetJogo?.cartao(a,l)}catch(e){}}'],
  ['window.APmascot.open(a),!0}window.addEventListener("message"', '"play"===a?window.APPetJogo.abrir(r):window.APmascot.open(a),!0}window.addEventListener("message"'],
  ['p("house"===e.data.tab?"house":"colors")', 'p("house"===e.data.tab||"play"===e.data.tab&&window.APPetJogo?e.data.tab:"colors")']
]);

// "Brincar" é a ação principal do cartão: mesma altura e raio da "Casa", na cor do aplicativo. escala: tamanho de texto escolhido pelo professor
const css = escala => t => troca(t, 'bottom:8px;max-width:calc(100% - 84px);', 'bottom:8px;max-width:calc(100% - 152px);') +
  '.ap-habitat .ap-habitat-play{right:64px;width:60px;border-color:#ffffff47!important;background:var(--pet-play,var(--mascot-accent,#b5ed43))!important;color:var(--pet-play-ink,#161d10)!important;font:700 ' + (escala ? 'calc(10px * var(--ap-ts,1))' : '10px') + '/.99 Arial,sans-serif!important}' +
  '.ap-habitat[data-mascot-species=none] .ap-habitat-play{display:none}.ap-habitat-play[aria-busy=true] svg{animation:ap-pet-chama .55s ease-in-out infinite alternate}@keyframes ap-pet-chama{to{transform:scale(.7);opacity:.6}}@media(prefers-reduced-motion:reduce){.ap-habitat-play[aria-busy=true] svg{animation:none;opacity:.6}}' +
  'svg[data-mascot-pose=petting] [data-pet-roupa],svg[data-mascot-pose=reaction] [data-pet-roupa]{display:none}';

const FIM = '</script></body></html>\n';
const novo = (html, abre, conteudo) => { if (!html.endsWith(FIM)) throw Error('fim de página inesperado'); return html.slice(0, -'</body></html>\n'.length) + abre + conteudo + '</script></body></html>\n'; };
// página → {bloco: função(texto antigo) → texto novo}
const BLOCOS = {
  'index.html': {'ap-student-mascot-css': css(false), 'ap-student-mascot-model': modelo, 'ap-student-mascot-art': arte, 'ap-teacher-mascot': professor, 'ap-student-mascot': mascote},
  'professor.html': {'ap-teacher-mascot-card-css': css(true)}
};
const NOVOS = {
  'index.html': {id: 'ap-pet-jogo', abre: '<script id="ap-pet-jogo">', conteudo: () => fs.readFileSync(path.join(__dirname, 'ap-pet-jogo.js'), 'utf8')},
  'cadastro.html': {id: 'ap-pet-jogo-runtime', abre: '<script type="application/octet-stream" id="ap-pet-jogo-runtime">', conteudo: paginas => comprimido(paginas['index.html'])}
};
module.exports = {BLOCOS, NOVOS, novo, troca};
