'use strict';
// Lê as ilustrações do próprio pacote de referência (cadastro.html): os testes e a prévia não dependem de arquivo solto.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const RAIZ = path.resolve(__dirname, '../../..'), REF = 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json', ANTES = 'AgendaPersonal-1.12.411-Sincronizacao-Sem-Travar-Para-Revisar.agenda.json'; // a referência e a versão anterior ao jogo
const ORDEM = {kitten: ['black', 'white', 'ginger', 'tabby', 'calico'], wolf: ['black', 'white', 'sand', null, 'brown'], capybara: [null, 'chocolate', 'sand', 'ash', 'ivory']};
const pacotes = {}, pagina = (n, arquivo = REF) => (pacotes[arquivo] || (pacotes[arquivo] = JSON.parse(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8')))).files[n];
const bloco = (p, id, arquivo) => { const m = new RegExp('<(script|style)\\b[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(pagina(p, arquivo)); if (!m) throw Error('bloco ' + id); return {abre: m[0].slice(0, m[0].indexOf('>') + 1), texto: m[2]}; };
let codec = null; function decodifica(t) { if (!codec) { const m = {exports: {}}; new Function('module', 'globalThis', bloco('index.html', 'ap-mascot-asset-codec').texto)(m, {}); codec = m.exports; } return codec.decode(t); }
const memo = {}, json = id => memo[id] || (memo[id] = (() => { const b = bloco('cadastro.html', id); if (!/data-ap-gzip/.test(b.abre)) return JSON.parse(b.texto); return JSON.parse(zlib.gunzipSync(/data-ap-base85/.test(b.abre) ? Buffer.from(decodifica(b.texto)) : Buffer.from(b.texto, 'base64')).toString('utf8')); })());
// chave: especie/fase/pelagem → data URI
function retrato(chave) { const [e, f, c] = chave.split('/'); if (c === 'original') return json('ap-mascot-image-assets')[e][f]; const i = ORDEM[e].indexOf(c); if (i < 0) throw Error('pelagem ' + chave); return json('ap-mascot-coat-assets')[e][i][f]; }
const casa = id => json('ap-mascot-home-assets')[id], loja = () => bloco('index.html', 'ap-student-mascot-model').texto; // regras do pet: itens, preços, compras
module.exports = {RAIZ, REF, ANTES, ORDEM, loja, pagina, bloco, json, retrato, casa, decodifica};
