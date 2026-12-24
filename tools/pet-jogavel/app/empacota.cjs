'use strict';
// Junta motor, esqueletos e figuras num só arquivo e guarda a versão comprimida (dados/pet-jogo-runtime.b85), que vai para o bloco
// ap-pet-jogo-runtime de cadastro.html. A versão comprimida fica no repositório para o pacote sair igual em qualquer máquina: o zlib de cada
// versão do Node comprime de um jeito. `texto()` é sempre refeito das fontes, e `comprimido()` confere que os dois são o mesmo conteúdo.
// Uso: node tools/pet-jogavel/app/empacota.cjs   (grava o .b85)
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), assert = require('node:assert/strict');
const D = path.join(__dirname, '..'), ALVO = path.join(D, 'dados/pet-jogo-runtime.b85'), ORDEM = ['motor', 'gl', 'vestir', 'costura', 'objetos', 'camada', 'pintores', 'caras', 'mexe', 'traje', 'corpo', 'bicho', 'cena', 'tela'];
const enxuga = t => t.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).join('\n');
function texto() {
  const json = n => JSON.stringify(JSON.parse(fs.readFileSync(path.join(D, 'dados', n), 'utf8')));
  return '(function(){"use strict";\n' + ORDEM.map(n => enxuga(fs.readFileSync(path.join(D, 'motor', n + '.js'), 'utf8'))).join('\n') +
    '\nwindow.AP_PET_BRINCAR=Object.freeze({jogo:AP_PET_JOGO,camada:AP_PET_CAMADA,carrega:AP_PET_OBJETOS.carrega,objetos:AP_PET_OBJETOS,rigs:' + json('rigs.json') + ',figuras:' + json('figuras.json') + '});\n})();';
}
function codec(pagina) { const t = /<script id="ap-mascot-asset-codec">([\s\S]*?)<\/script>/.exec(pagina)[1], m = {exports: {}}; new Function('module', 'globalThis', t)(m, {}); return m.exports; }
function comprimido(pagina) { // pagina: index.html, de onde vem o mesmo decodificador que o aplicativo usa
  const b = fs.readFileSync(ALVO, 'utf8').trim(), t = zlib.gunzipSync(Buffer.from(codec(pagina).decode(b))).toString('utf8'); assert.equal(t, texto(), 'dados/pet-jogo-runtime.b85 não corresponde às fontes: rode node tools/pet-jogavel/app/empacota.cjs'); return b;
}
module.exports = {texto, comprimido, ORDEM};
if (require.main === module) {
  const t = texto(); new (require('node:vm').Script)(t); const {pagina} = require('../prova/artes.cjs'), z = zlib.gzipSync(Buffer.from(t), {level: 9, memLevel: 9}); z[9] = 255; // sistema "desconhecido" no cabeçalho
  fs.writeFileSync(ALVO, codec(pagina('index.html')).encode(new Uint8Array(z)) + '\n'); comprimido(pagina('index.html')); console.log('fonte', t.length, 'gzip', z.length, 'base85', fs.statSync(ALVO).size);
}
