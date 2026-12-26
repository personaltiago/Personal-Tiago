'use strict';
// As quatro páginas da referência já com o pet em 3D, para abrir no navegador: node tools/pets-3d/app/paginas.cjs pasta
const fs = require('node:fs'), path = require('node:path'), {pagina, RAIZ} = require('../prova/artes.cjs'), {PAGINAS} = require(path.join(RAIZ, 'equipe/canonico/lib.cjs')), {aplica} = require('./aplica.cjs');
const paginas = () => aplica(Object.fromEntries(PAGINAS.map(n => [n, pagina(n)]))).files;
module.exports = paginas;
if (require.main === module) { const d = process.argv[2]; fs.mkdirSync(d, {recursive: true}); for (const [n, t] of Object.entries(paginas())) { fs.writeFileSync(path.join(d, n), t); console.log(n, t.length); } }
