'use strict';
// Gera o 1.12.349 / 455 (sem assinatura) a partir da referência 1.12.348 / 454 (assinada).
// Duas mudanças em index.html (aluno), pedidas pelo Tiago em 07/12/2026:
//  1) bloco novo ap-sem-importar-pdf (tools/sem-importar-pdf-349/sem-pdf.js): o aluno não pode anexar PDF;
//  2) bloco ap-evolucao-relatorio: a aba "Compartilhar" passa a aparecer também quando a Evolução abre direto no Resumo (antes só aparecia depois de visitar Medidas, Peso ou Composição).
// Uso: node tools/gerar-349.cjs [pacote-1.12.348.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.349', SEQUENCE = 455, BASE_VERSION = '1.12.348';
const BASE_SHA = '77259c364429cab591d9a91f206c757ad65694569373465528f4249d370e72e3';
const TITLE = 'Evolução: sem PDF para o aluno e Compartilhar sempre visível';
const SUMMARY = 'Aluno não importa PDF e a aba Compartilhar aparece logo no Resumo da Evolução.';
const NOTES = 'Aluno, tela de Evolução: (1) não há mais nenhum botão para importar PDF (a escolha de arquivo foi desativada e os textos ajustados; o que o aluno já importou continua guardado); (2) a aba Compartilhar, que só aparecia depois de visitar Medidas, Peso ou Composição, agora aparece logo no Resumo. A imagem compartilhada é a mesma de sempre. Não mexe no professor, no descanso, nos alarmes, nas notificações nem nos dados. Inclui tudo do 1.12.348.';
const BLOCO = fs.readFileSync(path.join(__dirname, 'sem-importar-pdf-349', 'sem-pdf.js'), 'utf8');
assert.ok(!BLOCO.includes('</script'));
function corrigirCompartilharNoResumo(html) {
  const a = html.indexOf('<script id="ap-evolucao-relatorio">'), e = html.indexOf('</script>', a);
  assert.ok(a > 0 && e > a, 'bloco ap-evolucao-relatorio não encontrado');
  let b = html.slice(a, e);
  const um = (velho, novo) => { assert.equal(b.split(velho).length, 2, 'trecho esperado uma vez: ' + velho.slice(0, 50)); b = b.replace(velho, () => novo); };
  um("if(idx<0)return result;", "if(idx<0){bar.hidden=true;return result;}");
  um("const rec=list[idx],old=idx>0?list[assCompare==='previous'?idx-1:0]:null;", "const rec=list[idx],old=idx>0?list[assCompare==='previous'?idx-1:0]:null;{const mCompartilhar=assessment(rec,variant,accent);prepareShare(rec,mCompartilhar,variant,fmt,ticket);bar.hidden=false;}");
  return html.slice(0, a) + b + html.slice(e);
}
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.348');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  files['index.html'] = corrigirCompartilharNoResumo(files['index.html']);
  const idx = files['index.html'];
  assert.equal(idx.split('id="ap-sem-importar-pdf"').length, 1);
  const fim = '</script></body></html>';
  const cut = idx.lastIndexOf(fim);
  assert.ok(cut > 0 && idx.length - (cut + fim.length) < 4, 'index.html: fim da página inesperado');
  files['index.html'] = idx.slice(0, cut + '</script>'.length) + '<script id="ap-sem-importar-pdf">' + BLOCO + '</script>' + idx.slice(cut + '</script>'.length);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.348-Convite-Pet-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
