// A próxima versão do pet cabe no pacote? Monta tudo na memória, sobre a referência do manifesto, e mede. Não grava pacote nenhum.
//   node prova/cabe.cjs [correcao.agenda.json …]        (correções já aprovadas que ainda não entraram na referência; pede o Python com zopfli: pip install zopfli)
// O limite é o do fluxo que assina e da tela "Publicar para os alunos": 24 MiB, menos 2 KB da assinatura. Conta os efeitos, o fim de tarde e os três ambientes novos.
const fs = require('fs'), os = require('os'), path = require('path'), {gunzipSync} = require('zlib'), {execFileSync} = require('child_process');
const L = require('../../../equipe/canonico/lib.cjs'), E = require('../app/empacota.cjs'), artes = require('./artes.cjs'), LIMITE = 24 * 1024 * 1024 - 2048, LOJA = 8000; // LOJA: as três miniaturas de espera de ap-mascot-homes, textos, loja e lista de ambientes, por alto
const tam = p => Buffer.byteLength(JSON.stringify(p)), m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json')), n = x => x.toLocaleString('pt-BR');
let ref = L.referenciaEfetiva(m); console.log('referência', m.referencia.versao_efetiva, n(tam(ref)), 'bytes');
for (const f of process.argv.slice(2)) { const r = L.aplicarCorrecao(ref, L.lerJson(path.resolve(L.RAIZ, f))); ref = r.pacote || r; console.log('  com', path.basename(f), n(tam(ref))); }
console.log('  folga hoje', n(LIMITE - tam(ref)));
// o mesmo texto comprimido e escrito como o aplicativo lê; o zopfli gasta mais tempo procurando e devolve o mesmo gzip, menor: o aplicativo abre igual
const codec = E.codec(ref.files['index.html']);
const aperta = B => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cabe-')); try { const f = B.map((b, i) => { const q = path.join(d, String(i)); fs.writeFileSync(q, b); return q; });
  execFileSync('python3', ['-I', '-c', 'import sys, zopfli.gzip as z\nfrom concurrent.futures import ThreadPoolExecutor as X\ndef f(p): d = open(p, "rb").read(); open(p + ".gz", "wb").write(z.compress(d, numiterations=15))\nlist(X(3).map(f, sys.argv[1:]))', ...f]);
  return f.map((q, i) => { const g = fs.readFileSync(q + '.gz'); if (!gunzipSync(g).equals(B[i])) throw Error('a compressão não devolve o mesmo conteúdo'); return codec.encode(new Uint8Array(g)); }); } finally { fs.rmSync(d, {recursive: true}); } };
const poe = (h, id, novo, attr = '') => { const b = L.blocos(h).get(id); if (b?.vezes !== 1) throw Error(id); const s = h.slice(0, b.inicio) + novo + h.slice(b.fim); return attr ? s.replace(`id="${id}">`, `id="${id}"${attr}>`) : s; };
const lugares = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, '../dados/cenarios.json'), 'utf8'))), novos = artes.novos(), jogo = E.texto().replace(lugares, () => JSON.stringify({...JSON.parse(lugares), ...novos})); if (jogo === E.texto()) throw Error('não achei os lugares no motor');
const c = ref.files['cadastro.html'], b = L.blocos(c).get('ap-mascot-home-assets'), casas = {...JSON.parse(c.slice(b.inicio, b.fim)), ...Object.fromEntries(Object.keys(novos).map(k => [k, artes.casa(k)]))};
const [J, C, ...K] = aperta([jogo, JSON.stringify(casas), ...E.QUAIS.map(q => E.corpo(q))].map(x => Buffer.from(x))), corpos = '\n' + E.QUAIS.map((q, i) => q + ' ' + K[i] + '\n').join('');
const base = poe(poe(c, 'ap-pet-jogo-runtime', J), 'ap-pet-corpos', corpos), com = h => tam({...ref, files: {...ref.files, 'cadastro.html': h}}) + LOJA;
for (const [nome, h] of [['ilustrações como estão hoje no pacote', poe(base, 'ap-mascot-home-assets', JSON.stringify(casas))], ['ilustrações no formato comprimido do resto do pet', poe(base, 'ap-mascot-home-assets', C, ' data-ap-gzip data-ap-base85')]]) { const t = com(h); console.log(`${Object.keys(casas).length} ambientes, ${nome}: ${n(t)} bytes, folga ${n(LIMITE - t)}: ${t <= LIMITE ? 'cabe' : 'NÃO CABE'}`); }
