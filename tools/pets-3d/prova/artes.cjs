'use strict';
// Lê as ilustrações, a loja e as páginas do próprio pacote de referência (1.12.412): demonstração, pacote e testes não dependem de arquivo solto.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), RAIZ = path.resolve(__dirname, '../../..'), REF = 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json';
const ORDEM = {kitten: ['black', 'white', 'ginger', 'tabby', 'calico'], wolf: ['black', 'white', 'sand', null, 'brown'], capybara: [null, 'chocolate', 'sand', 'ash', 'ivory']}; // como as pelagens estão guardadas no aplicativo
let pacote = null; const pagina = n => (pacote || (pacote = JSON.parse(fs.readFileSync(path.join(RAIZ, REF), 'utf8')))).files[n];
const bloco = (p, id) => { const m = new RegExp('<(script|style)\\b[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(pagina(p)); if (!m) throw Error('bloco ' + id); return {abre: m[0].slice(0, m[0].indexOf('>') + 1), texto: m[2]}; };
let codec = null; const decodifica = t => { if (!codec) { const m = {exports: {}}; new Function('module', 'globalThis', bloco('index.html', 'ap-mascot-asset-codec').texto)(m, {}); codec = m.exports; } return codec.decode(t); };
const memo = {}, json = id => memo[id] || (memo[id] = (() => { const b = bloco('cadastro.html', id); if (!/data-ap-gzip/.test(b.abre)) return JSON.parse(b.texto); return JSON.parse(zlib.gunzipSync(/data-ap-base85/.test(b.abre) ? Buffer.from(decodifica(b.texto)) : Buffer.from(b.texto, 'base64')).toString('utf8')); })());
// desenhos que o aplicativo mostra quando o lobo ou o gato sentado recebe carinho (afago) ou um toque (pata)
const GESTO = {afago: 'ap-mascot-affection-assets', pata: 'ap-mascot-reaction-assets'};
// chave: especie/fase/pelagem[/pose] → ilustração do cartão
function retrato(chave) { const [e, f, c, p] = chave.split('/'); if (GESTO[p]) { const q = json(GESTO[p])[e][c][f]; return (q.poses?.sit || q).uri; } if (p) return json('ap-mascot-pose-assets')[e][p][c][f].uri; if (c === 'original') return json('ap-mascot-image-assets')[e][f]; const i = ORDEM[e].indexOf(c); if (i < 0) throw Error('pelagem ' + chave); return json('ap-mascot-coat-assets')[e][i][f]; }
// regras do pet (itens, preços, compras): as da referência e as desta versão
// ambientes novos (arte/ambientes), por enquanto só na demonstração: ficam em arquivo e não entram no pacote do aplicativo
const NOVOS = ['beach', 'snow', 'autumn'], daqui = f => 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, '../dados/ambientes', f + '.webp')).toString('base64'), novos = () => Object.fromEntries(NOVOS.map(n => ['home-' + n, {baixo: daqui(n + '-baixo')}]));
const casa = id => NOVOS.includes(id.slice(5)) ? daqui(id.slice(5)) : json('ap-mascot-home-assets')[id], lojaAntes = () => bloco('index.html', 'ap-student-mascot-model').texto, loja = () => require('../app/modelo.cjs')(lojaAntes());
module.exports = {RAIZ, REF, ORDEM, GESTO, loja, lojaAntes, pagina, bloco, json, retrato, casa, novos, decodifica};
