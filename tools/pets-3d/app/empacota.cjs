'use strict';
// O que o pet leva para cadastro.html, já comprimido, em três blocos inertes (gzip + base85, o mesmo formato das ilustrações que já moram lá):
//   ap-pet-jogo-runtime  motor do jogo em 3D, figuras da loja e a camada de roupa do cartão da tela inicial (dados/pet-jogo-runtime.b85)
//   ap-pet-corpos        os nove corpos 3D, um por linha: "especie/fase <base85>" (dados/pet-corpos.b85). Cada um é comprimido sozinho, para o
//                        aplicativo abrir só o que vai entrar em cena. Por dentro: tamanho da ficha (4 bytes), ficha em JSON, malha (motor/malha.js).
//   ap-mascot-home-assets as ilustrações das nove casas, as seis da referência e as três de dados/ambientes (dados/pet-casas.b85)
// As versões comprimidas ficam no repositório para o pacote sair igual em qualquer máquina. Quem comprime é o zopfli: procura por mais tempo e devolve o mesmo gzip, menor. Sem ele
// o pacote passa de 24 MiB. `runtime()`, `corpos()` e `casas()` conferem que elas são o conteúdo das fontes.
// Uso: node tools/pets-3d/app/empacota.cjs   (grava os três .b85 em um minuto; pede o Python com zopfli: pip install zopfli)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib'), assert = require('node:assert/strict'), {execFileSync} = require('node:child_process'), MALHA = require('../motor/malha.js'), CASAS = require('./casas.cjs');
const D = path.join(__dirname, '..'), CARTAO = path.join(D, '../pet-jogavel'), RUNTIME = path.join(D, 'dados/pet-jogo-runtime.b85'), CORPOS = path.join(D, 'dados/pet-corpos.b85'), FOTOS = path.join(D, 'dados/pet-casas.b85');
// a roupa do cartão (ilustração parada) usa o recorte e os esqueletos da 1.12.412 (tools/pet-jogavel) e a costura desta versão (cartao/): cor por peça, regata, capa e meias; o jogo é o motor desta pasta
const ROUPA = ['motor', 'gl', '../../pets-3d/cartao/tinta', '../../pets-3d/cartao/vestir', '../../pets-3d/cartao/costura', 'objetos', '../../pets-3d/cartao/novas', '../../pets-3d/cartao/camada'], JOGO = ['malha', 'corpo', 'pintores', 'caras', 'mexe', 'luz', 'lugar', 'traje', 'comida', 'brinquedo', 'prato', 'bola', 'abajur', 'casinha', 'cisco', 'alma', 'palco', 'som', 'tela'];
const QUAIS = ['kitten', 'wolf', 'capybara'].flatMap(e => ['baby', 'teen', 'adult'].map(f => e + '/' + f));
const enxuga = t => t.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).join('\n'), json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// figuras das roupas: as da 1.12.412, as novas, a máscara do pano de cada uma e, para os óculos da capivara, que têm um desenho por ilustração, o rosto dela em cada pelagem. Os óculos antigos da capivara (vistas c e p) não vão mais
function figuras() { const a = json(path.join(CARTAO, 'dados/figuras.json')), b = json(path.join(D, 'dados/roupas.json')); const {c, p, ...shades} = a.pecas.shades, pecas = {...a.pecas, shades}; for (const k in b.pecas) pecas[k] = {...pecas[k], ...b.pecas[k]}; return {pecas, avulsas: {...a.avulsas, ...b.avulsas}, mascaras: b.mascaras, oculos: json(path.join(D, 'dados/oculos.json'))}; }
// esqueletos das ilustrações: os 48 da pose original, da 1.12.412, e os 166 das outras poses, do carinho e da pata erguida (arte/poses.py)
const rigs = () => ({...json(path.join(CARTAO, 'dados/rigs.json')), ...json(path.join(D, 'dados/rigs-poses.json'))});
function texto() {
  const le = (raiz, l) => l.map(n => enxuga(fs.readFileSync(path.join(raiz, 'motor', n + '.js'), 'utf8'))).join('\n');
  return '(function(){"use strict";\n' + le(CARTAO, ROUPA) + '\n' + le(D, JOGO) + '\nAP_PET_CASINHA.recebe(' + JSON.stringify(json(path.join(D, 'dados/casinhas.json'))) + ');\nAP_PET_LUGAR.recebe(' + JSON.stringify(CASAS.lugares()) + ');\nwindow.AP_PET_BRINCAR=Object.freeze({jogo:AP_PET_JOGO,camada:AP_PET_CAMADA,carrega:AP_PET_OBJETOS.carrega,rigs:' + JSON.stringify(rigs()) +
    ',figuras:' + JSON.stringify(figuras()) + ',vitrine:' + JSON.stringify(json(path.join(D, 'dados/vitrine.json')).itens) + '});\n})();';
}
function corpo(qual) { // a malha começa num múltiplo de 4 bytes, como os campos dela pedem
  const n = path.join(D, 'dados/corpos', qual.replace('/', '_')), ficha = {...json(n + '.json'), difere: 1}, crua = new Uint8Array(fs.readFileSync(n + '.bin')), malha = MALHA.guarda(ficha.campos, crua);
  assert(Buffer.from(MALHA.desfaz(ficha.campos, malha)).equals(Buffer.from(crua)), qual + ': a malha não voltou igual'); let f = JSON.stringify(ficha); while (Buffer.byteLength(f) % 4) f += ' ';
  const t = Buffer.alloc(4); t.writeUInt32LE(Buffer.byteLength(f)); return Buffer.concat([t, Buffer.from(f), Buffer.from(malha)]);
}
// pagina: index.html, de onde vem o mesmo decodificador que o aplicativo usa
function codec(pagina) { const t = /<script id="ap-mascot-asset-codec">([\s\S]*?)<\/script>/.exec(pagina)[1], m = {exports: {}}; new Function('module', 'globalThis', t)(m, {}); return m.exports; }
const abre = (C, t) => zlib.gunzipSync(Buffer.from(C.decode(t))), VELHO = n => `dados/${path.basename(n)} não corresponde às fontes: rode node tools/pets-3d/app/empacota.cjs`;
function runtime(pagina) { const t = fs.readFileSync(RUNTIME, 'utf8').trim(); assert.equal(abre(codec(pagina), t).toString('utf8'), texto(), VELHO(RUNTIME)); return t; }
function corpos(pagina) {
  const C = codec(pagina), t = fs.readFileSync(CORPOS, 'utf8'), l = t.split('\n').filter(Boolean).map(l => l.split(' ')); assert.deepEqual(l.map(q => q[0]), QUAIS, VELHO(CORPOS));
  for (const [k, z] of l) assert(abre(C, z).equals(corpo(k)), VELHO(CORPOS) + ' (' + k + ')'); return '\n' + t; // começa e termina com quebra de linha: é por ela que o aplicativo acha cada corpo
}
// velhas: o que a referência tem em ap-mascot-home-assets
function casas(pagina, velhas) { const t = fs.readFileSync(FOTOS, 'utf8').trim(); assert.equal(abre(codec(pagina), t).toString('utf8'), CASAS.fotos(velhas), VELHO(FOTOS)); return t; }
module.exports = {texto, rigs, figuras, corpo, codec, runtime, corpos, casas, ROUPA, JOGO, QUAIS};
if (require.main === module) {
  const A = require('../prova/artes.cjs'), pagina = A.pagina('index.html'), velhas = A.bloco('cadastro.html', 'ap-mascot-home-assets').texto, C = codec(pagina), t = texto(); new (require('node:vm').Script)(t);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-')), partes = [Buffer.from(t), Buffer.from(CASAS.fotos(velhas)), ...QUAIS.map(corpo)], f = partes.map((b, i) => { const q = path.join(d, String(i)); fs.writeFileSync(q, b); return q; }); let z;
  try { execFileSync('python3', ['-I', '-c', 'import sys, zopfli.gzip as z\nfrom concurrent.futures import ThreadPoolExecutor as X\ndef f(p): d = open(p, "rb").read(); open(p + ".gz", "wb").write(z.compress(d, numiterations=15))\nlist(X(3).map(f, sys.argv[1:]))', ...f]); z = f.map(q => C.encode(new Uint8Array(fs.readFileSync(q + '.gz')))); } finally { fs.rmSync(d, {recursive: true}); }
  const [m, c, ...K] = z; fs.writeFileSync(RUNTIME, m + '\n'); fs.writeFileSync(FOTOS, c + '\n'); fs.writeFileSync(CORPOS, QUAIS.map((q, i) => q + ' ' + K[i] + '\n').join(''));
  runtime(pagina); corpos(pagina); casas(pagina, velhas); const n = q => fs.statSync(q).size; console.log('motor', partes[0].length, '→', n(RUNTIME), '| casas', partes[1].length, '→', n(FOTOS), '| corpos', partes.slice(2).reduce((a, b) => a + b.length, 0), '→', n(CORPOS));
}
