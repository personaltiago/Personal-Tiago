'use strict';
// Gera o pacote 1.12.364 (sem assinatura) a partir do 1.12.363 (referência assinada, PR #214).
// Pedido do Tiago (09/12/2026 08:17–08:35, "faz voltar para 58"): no site do aluno, com a tela bloqueada, o som do fim do descanso
// parou de tocar (só toca ao desbloquear). O celular de teste recebeu o 1.12.359 hoje às 08:07; até então tocava (com ~3 s de atraso).
// Entre o site anterior (1.12.349) e o 1.12.359 a página do aluno só mudou no bloco ap-workout-audio (pré-decodificação do 1.12.359).
// Muda: ap-workout-audio volta ao texto do 1.12.358, nas duas cópias (index.html e professor.html). Nada mais.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const VERSION = '1.12.364', SEQUENCE = 470, BASE_VERSION = '1.12.363', BASE_SEQUENCE = 469;
const BASE_SHA = 'edd896bd74ea2031016f8dadd419372f3494ec05907ba66f8c56bba093914d92';
const TITLE = 'Descanso: som do fim volta a tocar com a tela bloqueada';
const SUMMARY = 'Desfaz a mudança do som do fim do descanso do 1.12.359.';
const NOTES = 'Descanso do treino (aluno e professor): o som do fim do descanso volta a funcionar como no 1.12.358. No app do aluno pelo site, com a tela bloqueada, o som tinha parado de tocar até desbloquear depois do 1.12.359. Volta o atraso de cerca de 3 s no som personalizado que o 1.12.359 tinha tirado. Não muda o tempo do descanso, cronômetro, alarmes, notificações, Firebase nem dados. Inclui tudo do 1.12.363.';
const ler = f => fs.readFileSync(path.join(__dirname, 'descanso-som-359', f), 'utf8');
const ANTES = ler('ap-workout-audio.js'), DEPOIS = ler('ap-workout-audio-358.js');
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.363');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html']) {
    const velho = '<script id="ap-workout-audio">' + ANTES + '</script>';
    assert.equal(files[pagina].split(velho).length, 2, 'ap-workout-audio (1.12.359) não encontrado uma vez em ' + pagina);
    files[pagina] = files[pagina].replace(velho, () => '<script id="ap-workout-audio">' + DEPOIS + '</script>');
  }
  for (const f of ['avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const destino = path.join(root, 'AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(path.join(root, 'AgendaPersonal-1.12.363-Pagamento-Pendente-Para-Revisar.agenda.json')));
  fs.writeFileSync(destino, json, { flag: 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar };
