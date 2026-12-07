'use strict';
// Gera o 1.12.344 / 450 (sem assinatura) a partir da referência 1.12.343 / 449 (assinada; SHA-256 do conteúdo conferido).
//  1) Bloco ap-servidor-firebase (index, professor e cadastro): a ponte atual (tools/servidor-firebase/ponte.js) com as correções da auditoria
//     que estavam só no código-fonte: AP-002 (evolução com falha avisa), AP-004 (fotos em lotes de 8), AP-005 (evolução agrupada por aluno),
//     AP-006 (limite de 30 s nas chamadas ao Firestore).
//  2) Bloco novo ap-evolucao-pendente-aviso (professor.html): aviso visual quando a evolução de algum aluno não foi gravada (AP-002).
// Pedido do Tiago, 06/12/2026 19:55 ("Pode") para o aviso visual do AP-002. Não muda: descanso, alarmes, notificações, login, mascotes, financeiro.
// Reverter = reinstalar o 1.12.343 assinado.
// Uso: node tools/gerar-344.cjs [pacote-1.12.343.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.344', SEQUENCE = 450, BASE_VERSION = '1.12.343';
const BASE_SHA = '9c498f43d9e92ebbfab576fd18f5b9fb309a74554a5698d5d603fe53dd5f944d';
const TITLE = 'Aviso quando a evolução de um aluno não chega, e correções de velocidade';
const SUMMARY = 'Se a evolução de algum aluno não for gravada, você vê um aviso com "Tentar de novo". Fotos e evolução ficam mais rápidas.';
const NOTES = 'Sincronização com a conta: quando a agenda é salva mas a evolução de algum aluno não foi gravada, aparece um aviso no topo com o botão "Tentar de novo" (antes o erro ficava escondido). Também entram as melhorias de velocidade da auditoria: fotos dos alunos em lotes, evolução agrupada por aluno e limite de 30 segundos nas chamadas ao servidor. Não muda descanso, alarmes, notificações, login nem os dados. Inclui tudo do 1.12.343 e deve ser instalado no lugar dele.';
const PONTE = fs.readFileSync(path.join(__dirname, 'servidor-firebase', 'ponte.js'), 'utf8');
const AVISO = fs.readFileSync(path.join(__dirname, 'aviso-evolucao-344', 'aviso.js'), 'utf8');
assert.ok(!PONTE.includes('</script') && !AVISO.includes('</script'));
assert.ok(PONTE.includes('evolucaoPendente') && PONTE.includes('__AP_TIMEOUT_MS') , 'a ponte precisa das correções AP-002 e AP-006');
function trocarBloco(html, id, novo, nome) {
  const abre = '<script id="' + id + '">', ini = html.indexOf(abre);
  assert.equal(html.split(abre).length, 2, nome + ': bloco ' + id + ' esperado uma vez');
  const fim = html.indexOf('</script>', ini);
  assert.ok(fim > ini);
  return html.slice(0, ini) + abre + novo + html.slice(fim);
}
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é a referência 1.12.343');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html', 'cadastro.html']) files[pagina] = trocarBloco(files[pagina], 'ap-servidor-firebase', PONTE, pagina);
  const fimPagina = '</body>';
  const prof = files['professor.html'];
  assert.equal(prof.split('id="ap-evolucao-pendente-aviso"').length, 1);
  assert.equal(prof.split(fimPagina).length, 2, 'professor.html: </body> esperado uma vez');
  const cut = prof.lastIndexOf(fimPagina);
  files['professor.html'] = prof.slice(0, cut) + '<script id="ap-evolucao-pendente-aviso">' + AVISO + '</script>' + prof.slice(cut);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.343-Resumo-Anel-E-Trofeu-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.344-Aviso-Evolucao-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
