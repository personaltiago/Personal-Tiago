'use strict';
// Gera o 1.12.357 / 463 (sem assinatura) a partir da referência 1.12.349 / 455 (assinada).
// Junta, a pedido do Tiago (08/12/2026 07:31, para não haver dois pacotes em conflito), duas mudanças independentes num só pacote:
//  A) o guia do professor no PDF da avaliação (antes proposto como 1.12.350, PR #202);
//  B) as 17 fotos de referência das medidas em WebP (antes proposto como 1.12.356, PR #200, de outra sessão): mesmas dimensões e
//     aparência (PSNR acima de 40 dB), cerca de 3 MB a menos no pacote. Fotos de tools/fotos-medidas-357/fotos.json (codificar.py).
// A) Pedido do Tiago (07/12/2026 e 08/12/2026, aprovado às 06:49): o PDF da avaliação ganha o "Guia do professor", com explicações
// para ele e falas prontas para o aluno, montadas por regras a partir dos números da avaliação. Só avaliacoes.html muda:
//  1) bloco novo ap-relatorio-professor (motor de regras + páginas do guia + botões "PDF: versão do aluno/professor" e "Copiar roteiro");
//  2) pdf-page-layout-source: estilos das páginas do guia, acrescentados no fim (nada antigo muda);
//  3) fora dos blocos: separateIndividualReportPages insere as páginas do guia depois da síntese (protegido por try/catch: se o guia
//     falhar, o PDF sai como antes); apRefazerRelatorio refaz o relatório ao trocar de versão; o PDF da versão do professor termina em _PROFESSOR;
//  4) fora dos blocos: texto do método dizia "peso correspondente a 24,9", mas o cálculo usa o limite 25,0; e a faixa mostrada ao lado
//     do peso-limite passa de "18,5–24,9" para "18,5 a <25,0" (o peso-limite é o do IMC 25,0).
// Uso: node tools/gerar-357.cjs [pacote-1.12.349.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.357', SEQUENCE = 463, BASE_VERSION = '1.12.349';
const BASE_SHA = '3f3e10ed070868d604b8aa37ac63e448f492ab0c90e4c34ee1e192173354d004';
const TITLE = 'Avaliação: guia do professor no PDF e fotos mais leves';
const SUMMARY = 'PDF da avaliação em versão do aluno e do professor, e fotos de referência das medidas mais leves.';
const NOTES = 'Professor, relatório da avaliação física, em duas versões escolhidas na barra do relatório. "Versão do aluno" (padrão, para enviar): depois da síntese, uma página "Entendendo sua avaliação" só com as falas para o aluno. "Versão do professor" (o arquivo termina em _PROFESSOR): guia completo com resumo, pontos de atenção (cada um com "Para você" e "Para falar com o aluno"), roteiro da conversa em cinco passos, indicadores explicados (com diferença entre lados e evolução quando há avaliação anterior) e espaço para anotações. "Copiar roteiro" copia a fala. O texto do método passa a dizer 25,0 em vez de 24,9 (o cálculo já usava 25,0). As 17 fotos de referência das medidas ("Ver foto") ficam mais leves, com o mesmo tamanho e a mesma aparência. Não muda cálculos, dados, o app do aluno, o descanso, os alarmes nem as notificações. Inclui tudo do 1.12.349.';
const DIR = path.join(__dirname, 'relatorio-professor-357');
const FOTOS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fotos-medidas-357', 'fotos.json'), 'utf8'));
const BLOCO = fs.readFileSync(path.join(DIR, 'relatorio-professor.js'), 'utf8') + '\n' + fs.readFileSync(path.join(DIR, 'guia-pdf.js'), 'utf8');
const CSS = fs.readFileSync(path.join(DIR, 'guia-pdf.css'), 'utf8').trim();
assert.ok(!/<\/script/i.test(BLOCO) && !/<\/style/i.test(CSS));

function trocar(html, velho, novo) {
  assert.equal(html.split(velho).length, 2, 'trecho esperado uma vez: ' + velho.slice(0, 70));
  return html.replace(velho, () => novo);
}

const AJUDANTE = `  // Guia do professor (bloco ap-relatorio-professor, 1.12.357): páginas extras depois da síntese. Nunca impede o PDF: se falhar, sai como antes.
  function apGuiaProfessorPaginas(d, create) {
    try {
      const guia = window.ApGuiaProfessor;
      if (!guia || !guia.ligado()) return [];
      const client = selectedClient(), rec = currentRecord();
      const anterior = client && rec ? [...client.assessments].filter(item => item.date < rec.date).at(-1) : null;
      return guia.paginas({ d, anterior: anterior ? { ...anterior.data, date: anterior.date } : null, create, skinfoldResult, protocolOf, escapeHTML });
    } catch (problem) { console.warn('Guia do professor', problem); return []; }
  }
  window.apRefazerRelatorio = () => {
    if (reportMode !== 'assessment') return;
    const client = selectedClient(), rec = currentRecord();
    if (!client || !rec) return;
    buildReport(reportData(rec, client, false), [rec]);
    renderReportPreview();
  };

  function separateIndividualReportPages(d) {`;

// B) fotos: troca só o conteúdo das 17 imagens do objeto assets do bloco ap-fotos-medidas (mesmo método do gerar-356.cjs do PR #200)
function trocarFotos(html) {
  const a = html.indexOf('<script id="ap-fotos-medidas">'), e = html.indexOf('</script>', a);
  assert.ok(a > 0 && e > a && html.indexOf('<script id="ap-fotos-medidas">', a + 1) < 0, 'bloco ap-fotos-medidas não encontrado uma vez');
  let n = 0;
  const bloco = html.slice(a, e).replace(/"([\w.-]+)":"data:image\/\w+;base64,[A-Za-z0-9+\/=]+"/g, (todo, nome) => {
    assert.ok(FOTOS[nome], 'foto sem substituta: ' + nome); n++; return JSON.stringify(nome) + ':' + JSON.stringify(FOTOS[nome]);
  });
  assert.equal(n, 17, 'esperava 17 fotos, achei ' + n);
  assert.equal(Object.keys(FOTOS).length, 17);
  return html.slice(0, a) + bloco + html.slice(e);
}

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.349');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  let h = files['avaliacoes.html'];
  // 4) texto do método e faixa curta
  h = trocar(h, 'Se o IMC estiver acima da faixa, calcula o peso correspondente a 24,9;', 'Se o IMC estiver acima da faixa, calcula o peso correspondente ao limite de 25,0;');
  h = trocar(h, "rangeShort: '18,5–24,9'", "rangeShort: '18,5 a <25,0'");
  // 3) páginas do guia depois da síntese
  h = trocar(h, '  function separateIndividualReportPages(d) {', AJUDANTE);
  h = trocar(h, 'const pages=[summary,indicators,perimeters,foldsPage,method];', 'const pages=[summary,...apGuiaProfessorPaginas(d,create),indicators,perimeters,foldsPage,method];');
  // versão do professor: o PDF baixado termina em _PROFESSOR (a do aluno mantém o nome de sempre)
  h = trocar(h, "const filename = `${document.title || 'relatorio'}.pdf`;", "const filename = `${document.title || 'relatorio'}${window.ApGuiaProfessor?.sufixoArquivo?.() || ''}.pdf`;");
  // 2) estilos do PDF, no fim da folha de estilos do PDF
  const fimCss = '.individual-method .method-card p+p{margin-top:20px}</style>';
  h = trocar(h, fimCss, fimCss.replace('</style>', '\n' + CSS + '</style>'));
  // 1) bloco novo antes de </body>
  assert.equal(h.split('id="ap-relatorio-professor"').length, 1);
  h = trocar(h, '})();\n\n</script></body>\n</html>\n', '})();\n\n</script><script id="ap-relatorio-professor">' + BLOCO + '</script></body>\n</html>\n');
  files['avaliacoes.html'] = trocarFotos(h);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.357-Guia-Professor-E-Fotos-Leves-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
