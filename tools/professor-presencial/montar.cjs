'use strict';
// Monta o PROTÓTIPO do modo presencial do professor (etapa 2): o professor.html da referência do manifesto, montado a partir do
// último pacote completo da cadeia com os complementos na ordem (cada SHA-256 conferido com o manifesto e cada bloco conferido
// antes/depois, como o UpdateAreaPatch), mais o trecho modo-presencial.js no começo do <head>.
// A saída fica FORA do repositório (nada de pacote, nada assinado, nada publicado).
// Uso (da raiz): node tools/professor-presencial/montar.cjs --saida /caminho/fora/do/repo/professor-presencial.html
//   Sem --saida, só confere a montagem e mostra os SHA-256.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAIZ = path.resolve(__dirname, '../..');
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const TRECHO = path.join(__dirname, 'modo-presencial.js');

function bloco(html, id, atributos = '') {
  const tag = `<script id="${id}"${atributos}>`, i = html.indexOf(tag);
  if (i < 0 || html.indexOf(tag, i + 1) >= 0) throw new Error(`bloco ${id} ausente ou repetido`);
  const ini = i + tag.length, fim = html.indexOf('</script', ini);
  return {ini, fim, texto: html.slice(ini, fim)};
}

function aplicar(html, correcao, pagina) {
  for (const c of correcao.changes) {
    if (c.page !== pagina) continue;
    const b = bloco(html, c.id);
    if (sha(Buffer.from(b.texto, 'utf8')) !== c.before) throw new Error(`conflito em ${correcao.id}/${c.id}: o bloco não é o esperado`);
    if (sha(Buffer.from(c.content, 'utf8')) !== c.after) throw new Error(`${correcao.id}/${c.id}: conteúdo não confere com o "depois"`);
    html = html.slice(0, b.ini) + c.content + html.slice(b.fim);
  }
  return html;
}

// A cadeia até a referência: último pacote completo e os complementos depois dele, na ordem do manifesto.
function cadeia(manifesto) {
  const ref = manifesto.referencia, lista = manifesto.pacotes;
  const fim = lista.findIndex(p => p.arquivo === ref.arquivo && p.sha256 === ref.sha256);
  if (fim < 0) throw new Error('a referência não está na lista de pacotes do manifesto');
  let ini = fim;
  while (ini >= 0 && lista[ini].tipo !== 'pacote-completo') ini--;
  if (ini < 0) throw new Error('nenhum pacote completo antes da referência');
  return lista.slice(ini, fim + 1);
}

function lerConferido(passo) {
  const bytes = fs.readFileSync(path.join(RAIZ, passo.arquivo));
  if (sha(bytes) !== passo.sha256) throw new Error(`${passo.arquivo}: SHA-256 diferente do manifesto`);
  return JSON.parse(bytes.toString('utf8'));
}

function montar(trecho = fs.readFileSync(TRECHO, 'utf8')) {
  const manifesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
  const passos = cadeia(manifesto);
  const pacote = lerConferido(passos[0]);
  let html = pacote.files['professor.html'];
  for (const p of passos.slice(1)) html = aplicar(html, lerConferido(p), 'professor.html');
  const referencia = html;
  const i = html.indexOf('<head>');
  if (i < 0 || html.indexOf('<head>', i + 1) >= 0) throw new Error('<head> ausente ou repetido');
  if (trecho.includes('</script')) throw new Error('o trecho não pode conter </script');
  html = html.slice(0, i + 6) + '<script id="ap-modo-presencial">' + trecho + '</script>' + html.slice(i + 6);
  // O emblema do topo segue a cor do tema: a mesma rotina (ap-app-symbol-enforce) que o index.html do pacote usa no aplicativo.
  const fim = html.lastIndexOf('</body>');
  if (fim < 0) throw new Error('</body> ausente');
  html = html.slice(0, fim) + '<script id="ap-app-symbol-presencial">' + bloco(pacote.files['index.html'], 'ap-app-symbol-enforce').texto + '</script>' + html.slice(fim);
  return {html, referencia, inicio: pacote.files['index.html'], passos: passos.map(p => `${p.versao}/${p.sequencia} ${p.arquivo}`),
    versao: manifesto.referencia.versao_efetiva + '/' + manifesto.referencia.sequencia_efetiva};
}

module.exports = {montar, bloco, cadeia, aplicar};

if (require.main === module) {
  const args = process.argv.slice(2), k = args.indexOf('--saida');
  const destino = k >= 0 ? path.resolve(args[k + 1]) : '';
  if (destino && (destino === RAIZ || destino.startsWith(RAIZ + path.sep))) { console.error('Use --saida FORA do repositório.'); process.exit(2); }
  const r = montar();
  console.log('Referência ' + r.versao + ':\n  ' + r.passos.join('\n  '));
  console.log('professor.html da referência  ' + sha(Buffer.from(r.referencia, 'utf8')));
  console.log('protótipo presencial          ' + sha(Buffer.from(r.html, 'utf8')));
  if (destino) { fs.writeFileSync(destino, r.html); console.log('Gravado em ' + destino); }
}
