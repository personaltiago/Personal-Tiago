'use strict';
// Gera o pacote 1.12.361 (sem assinatura) a partir do 1.12.360 (referência assinada, execução 48163098720).
// Pedido do Tiago (08/12/2026 23:33): remover de vez o "Compartilhar" do relatório da avaliação física e manter só "Baixar PDF".
// Motivo comprovado: o botão não compartilhava o PDF; montava um arquivo HTML (currentReportHtmlFile) em que a folha de estilos
// saía como o texto literal "pdfExportCssText()" em vez do CSS, então o relatório chegava desformatado no WhatsApp.
// Muda só avaliacoes.html, fora dos blocos ap-*: tira o botão #share-report, o manipulador dele, currentReportHtmlFile e
// comparisonShareText (usadas só por ele) e o ramo de arquivo de nativeShare (só o botão removido mandava arquivo).
// Fica: o "Compartilhar" de cada avaliação no histórico do aluno (envia só o texto-resumo, pelo mesmo nativeShare, com o mesmo
// comportamento), a geração e o download do PDF, as imagens de evolução e feedback, e todo o resto byte a byte igual.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.361', SEQUENCE = 467, BASE_VERSION = '1.12.360', BASE_SEQUENCE = 466;
const BASE_SHA = '0af22ed21b301c8d7cc4e90532c133bc0dbddc133d888651acc3d6fcd8c4491b';
const TITLE = 'Avaliação: sem o Compartilhar do relatório';
const SUMMARY = 'O relatório da avaliação física fica só com "Baixar PDF"; o Compartilhar, que mandava um arquivo desformatado, saiu.';
const NOTES = 'Professor, relatório da avaliação física: o botão "Compartilhar" da barra do relatório foi removido. Ele não mandava o PDF: mandava um arquivo de página da internet sem a formatação do relatório. Agora fica só "Baixar PDF"; para mandar ao aluno, baixe o PDF e envie pelo WhatsApp. O PDF continua igual. O "Compartilhar" de cada avaliação no histórico do aluno (que manda só o resumo em texto) continua. Não muda cálculos, dados, sincronização, o app do aluno, o descanso, os alarmes nem as notificações. Inclui tudo do 1.12.360.';

const sha = t => crypto.createHash('sha256').update(t).digest('hex');
// [início, fim exclusivo, SHA-256 do trecho, substituto]
const NOVO_NATIVE_SHARE = `  async function nativeShare(title, textValue) {
    if (hasAndroidMethod('shareText')) {
      try { Android.shareText(title || 'Tiago Lima', textValue || ''); return true; } catch (_) {}
    }
    if (navigator.share) {
      try {
        await navigator.share({ title, text: textValue });
        return true;
      } catch (problem) {
        if (problem?.name === 'AbortError') return true;
      }
    }
    const wa = \`https://wa.me/?text=\${encodeURIComponent(textValue)}\`;
    if (!nativeOpenExternal(wa)) window.open(wa, '_blank', 'noopener');
    return false;
  }

`;
const TRECHOS = [
  ["  document.getElementById('share-report').addEventListener('click', async () => {\n", '  function pdfExportCssText() {', '10b04b0ec679a9902108e7c01cf9daefa347e48efdcd1e0008dcc8904914d19b', ''],
  ['  function comparisonShareText(first, second, client) {', '  async function nativeShare(', 'f7a10cd661f68f14a8e575518bc7c10d8c563f41498573bbd927145a91a24dbf', ''],
  ['  async function nativeShare(title, textValue, file = null) {', '  function comparisonPhotosPage(', 'b3e9c1bd6f679b368d1d7ce40d2f812925202d09f27fd4eb367bac18045a7a37', NOVO_NATIVE_SHARE],
];
const BOTAO = '<button type="button" class="secondary-button" id="share-report">Compartilhar</button>';

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(sha(bruto), BASE_SHA, 'a base não é o pacote 1.12.360');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  let h = files['avaliacoes.html'];
  assert.equal(h.split(BOTAO).length, 2, 'botão #share-report não encontrado uma vez');
  h = h.replace(BOTAO, () => '');
  for (const [ini, fim, esperado, novo] of TRECHOS) {
    assert.equal(h.split(ini).length, 2, 'início não encontrado uma vez: ' + ini.slice(0, 60));
    const i = h.indexOf(ini), j = h.indexOf(fim, i);
    assert.ok(j > i, 'fim não encontrado: ' + fim);
    assert.equal(sha(h.slice(i, j)), esperado, 'trecho diferente do esperado: ' + ini.slice(0, 60));
    h = h.slice(0, i) + novo + h.slice(j);
  }
  // nada pode sobrar chamando o que saiu
  for (const nome of ['share-report', 'currentReportHtmlFile', 'comparisonShareText', 'shareBase64File']) assert.equal(h.includes(nome), false, 'sobrou referência: ' + nome);
  assert.equal(h.split('nativeShare(').length - 1, 2, 'nativeShare: esperava a definição e a chamada do histórico');
  files['avaliacoes.html'] = h;
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.360-Exclusao-Definitiva-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.361-Sem-Compartilhar-Relatorio-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json, { flag: 'wx' });
  console.log(destino);
  console.log('sha256', sha(json), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
