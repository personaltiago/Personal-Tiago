'use strict';
// Grava as quatro páginas já com o jogo numa pasta, para abrir no navegador: node prova/paginas.cjs pasta
const fs = require('node:fs'), path = require('node:path'), {pagina, RAIZ} = require('./artes.cjs'), L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs')), A = require('../app/aplica.cjs');
function paginas() {
  const p = {}; for (const n of L.PAGINAS) p[n] = pagina(n);
  for (const [n, blocos] of Object.entries(A.BLOCOS)) for (const [id, f] of Object.entries(blocos)) { const b = L.blocos(p[n]).get(id); p[n] = p[n].slice(0, b.inicio) + f(p[n].slice(b.inicio, b.fim)) + p[n].slice(b.fim); }
  for (const [n, q] of Object.entries(A.NOVOS)) p[n] = A.novo(p[n], q.abre, q.conteudo(p)); return p;
}
module.exports = paginas;
if (require.main === module) { const d = process.argv[2]; fs.mkdirSync(d, {recursive: true}); for (const [n, t] of Object.entries(paginas())) { fs.writeFileSync(path.join(d, n), t); console.log(n, t.length); } }
