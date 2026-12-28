'use strict';
// Põe o pet em 3D nas páginas da referência, a 1.12.412 (que já tem o botão Brincar, a loja e a roupa no cartão): troca o conteúdo dos dois blocos dele, acrescenta à lista do pet as peças,
// as cores, as casinhas e os ambientes novos (modelo.cjs e casas.cjs) e cria o bloco dos corpos 3D. Nenhum outro bloco muda. Usado por tools/gerar-418.cjs e pelos testes.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), L = require('../../../equipe/canonico/lib.cjs'), {runtime, corpos, casas} = require('./empacota.cjs');
const BLOCOS = [
  {pagina: 'index.html', id: 'ap-student-mascot-model', conteudo: (_, velho) => require('./modelo.cjs')(velho)},
  {pagina: 'index.html', id: 'ap-mascot-homes', conteudo: (_, velho) => require('./casas.cjs').bloco(velho)},
  {pagina: 'index.html', id: 'ap-pet-jogo', conteudo: () => fs.readFileSync(path.join(__dirname, 'ap-pet-jogo.js'), 'utf8')},
  {pagina: 'cadastro.html', id: 'ap-mascot-home-assets', conteudo: casas, marca: ' data-ap-gzip data-ap-base85'},
  {pagina: 'cadastro.html', id: 'ap-pet-jogo-runtime', conteudo: runtime},
  {pagina: 'cadastro.html', id: 'ap-pet-corpos', conteudo: corpos, abre: '<script type="application/octet-stream" id="ap-pet-corpos">'}
];
const FIM = '</body></html>\n';
// páginas da referência → {files, alteracoes: [{pagina, id, antes, depois}]}; `abre` só existe em bloco novo, e `marca` no que passa a vir comprimido, como as outras ilustrações do pet
function aplica(antes) {
  const files = {...antes}, alteracoes = [];
  for (const {pagina, id, conteudo, abre, marca} of BLOCOS) {
    const p = files[pagina], b = L.blocos(p).get(id), novo = conteudo(antes['index.html'], b && p.slice(b.inicio, b.fim));
    if (abre) { assert(!b, id + ' já existe'); assert(p.endsWith('</script>' + FIM), 'fim de página inesperado'); files[pagina] = p.slice(0, -FIM.length) + abre + novo + '</script>' + FIM; }
    else { assert.equal(b?.vezes, 1, id); if (marca) assert(p.slice(0, b.inicio).endsWith(` id="${id}">`), 'abertura inesperada em ' + id); files[pagina] = p.slice(0, marca ? b.inicio - 1 : b.inicio) + (marca ? marca + '>' : '') + novo + p.slice(b.fim); }
    assert.equal(L.blocos(files[pagina]).get(id).hash, L.sha256(novo)); alteracoes.push({pagina, id, antes: b ? b.hash : null, depois: L.sha256(novo)});
  }
  return {files, alteracoes};
}
module.exports = {BLOCOS, aplica};
