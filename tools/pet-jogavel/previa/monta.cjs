'use strict';
// Monta a prévia jogável (página solta, fora do aplicativo) em previa/site: o mesmo motor e a arte do pacote de referência. node previa/monta.cjs
const fs = require('fs'), path = require('path'), A = require('../prova/artes.cjs'), D = path.join(__dirname, '..'), S = path.join(__dirname, 'site'), J = JSON.stringify;
fs.rmSync(S, {recursive: true, force: true}); fs.mkdirSync(S); const le = f => fs.readFileSync(path.join(D, f), 'utf8'), grava = (f, t) => fs.writeFileSync(path.join(S, f), t);
for (const f of require('../app/empacota.cjs').ORDEM) grava(f + '.js', le('motor/' + f + '.js'));
const {corpo} = require('../prova/cena.cjs'); for (const e in A.ORDEM) grava(`corpo-${e}.js`, `// corpo 3D (${e})\n(window.CORPOS = window.CORPOS || {}).${e} = {\n${['baby', 'teen', 'adult'].map(f => `  ${J(f)}: ${J(corpo(e, f))}`).join(',\n')}\n};\n`);
for (const f of ['index.html', 'pagina.js']) grava(f, le('previa/' + f));
grava('modelo.js', require('../app/modelo.cjs')(A.bloco('index.html', 'ap-student-mascot-model').texto));
for (const e in A.ORDEM) { const o = []; for (const f of ['baby', 'teen', 'adult']) for (const c of ['original', ...A.ORDEM[e].filter(Boolean)]) o.push(`  ${J(f + '/' + c)}: ${J(A.retrato(`${e}/${f}/${c}`))}`); grava(`arte-${e}.js`, `// ilustrações do aplicativo (${e})\n(window.ARTE = window.ARTE || {}).${e} = {\n${o.join(',\n')}\n};\n`); }
grava('lugares.js', '// cenários do aplicativo\nwindow.LUGAR_FOTO = {\n' + ['yard', 'bamboo', 'forest', 'lake', 'cabin', 'night'].map(k => `  ${J('home-' + k)}: ${J(A.casa('home-' + k))}`).join(',\n') + '\n};\n');
grava('esqueletos.js', 'window.ESQUELETOS = ' + le('dados/rigs.json') + ';\n'); grava('figuras.js', 'window.FIGURAS = ' + le('dados/figuras.json') + ';\n');
let t = 0; for (const f of fs.readdirSync(S)) { const n = fs.statSync(path.join(S, f)).size; t += n; console.log(String(n).padStart(9), f); } console.log(t, 'bytes');
