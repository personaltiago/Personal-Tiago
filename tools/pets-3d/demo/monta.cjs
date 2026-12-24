// Monta a demonstração num arquivo só, que abre sem internet: node demo/monta.cjs  →  demo/pets-3d.html
const fs = require('fs'), path = require('path'), z = require('zlib'), R = path.join(__dirname, '..'), le = f => fs.readFileSync(path.join(R, f));
const PETS = {capivara: 'capybara_adult', lobo: 'wolf_adult', gato: 'kitten_teen'}, MOTOR = ['corpo', 'pintores', 'caras', 'mexe', 'luz', 'alma', 'palco'];
// pacote de cada pet: [tamanho do json][json][enchimento até 4][binário], comprimido
const pacote = n => { const j = le(`dados/corpos/${n}.json`), b = le(`dados/corpos/${n}.bin`), t = Buffer.alloc(4); t.writeUInt32LE(j.length); return z.gzipSync(Buffer.concat([t, j, Buffer.alloc((4 - j.length % 4) % 4), b]), {level: 9, mtime: 0}); };
const dados = Object.entries(PETS).map(([k, n]) => { const g = pacote(n); console.log(k.padEnd(9), (g.length / 1024).toFixed(0) + ' KB'); return `<script type="text/plain" id="dados-${k}">${g.toString('base64')}</script>`; }).join('\n');
const codigo = MOTOR.map(m => le(`motor/${m}.js`).toString()).join('\n'); if (/<\/script/i.test(codigo)) throw Error('fim de script dentro do código');
const p = le('demo/pagina.html').toString().replace('<!--DADOS-->', () => dados).replace('<!--CODIGO-->', () => `<script>\n${codigo}\n</script>`), s = path.join(__dirname, 'pets-3d.html'); fs.writeFileSync(s, p); console.log('motor'.padEnd(9), (codigo.length / 1024).toFixed(0) + ' KB\npágina'.padEnd(10), (p.length / 1024).toFixed(0) + ' KB');
