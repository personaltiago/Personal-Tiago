'use strict';
// Lê as ilustrações do próprio pacote de referência (cadastro.html): os testes e a prévia não dependem de arquivo solto.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const RAIZ = path.resolve(__dirname, '../../..'), REF = path.join(RAIZ, process.env.PET_REF || 'AgendaPersonal-1.12.411-Sincronizacao-Sem-Travar-Para-Revisar.agenda.json');
const ORDEM = {kitten: ['black', 'white', 'ginger', 'tabby', 'calico'], wolf: ['black', 'white', 'sand', null, 'brown'], capybara: [null, 'chocolate', 'sand', 'ash', 'ivory']};
let pacote = null; const pagina = n => (pacote || (pacote = JSON.parse(fs.readFileSync(REF, 'utf8')))).files[n];
const bloco = (p, id) => { const m = new RegExp('<(script|style)\\b[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(pagina(p)); if (!m) throw Error('bloco ' + id); return {abre: m[0].slice(0, m[0].indexOf('>') + 1), texto: m[2]}; };
let codec = null; function decodifica(t) { if (!codec) { const m = {exports: {}}; new Function('module', 'globalThis', bloco('index.html', 'ap-mascot-asset-codec').texto)(m, {}); codec = m.exports; } return codec.decode(t); }
const memo = {}, json = id => memo[id] || (memo[id] = (() => { const b = bloco('cadastro.html', id); if (!/data-ap-gzip/.test(b.abre)) return JSON.parse(b.texto); return JSON.parse(zlib.gunzipSync(/data-ap-base85/.test(b.abre) ? Buffer.from(decodifica(b.texto)) : Buffer.from(b.texto, 'base64')).toString('utf8')); })());
// chave: especie/fase/pelagem → data URI
function retrato(chave) { const [e, f, c] = chave.split('/'); if (c === 'original') return json('ap-mascot-image-assets')[e][f]; const i = ORDEM[e].indexOf(c); if (i < 0) throw Error('pelagem ' + chave); return json('ap-mascot-coat-assets')[e][i][f]; }
const casa = id => json('ap-mascot-home-assets')[id];
module.exports = {RAIZ, REF, ORDEM, pagina, bloco, json, retrato, casa, decodifica};
