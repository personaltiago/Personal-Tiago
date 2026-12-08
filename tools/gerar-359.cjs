'use strict';
// Gera o pacote 1.12.359 (sem assinatura) a partir do 1.12.358 (referência assinada, execução 48064196652).
// Pedido do Tiago (08/12/2026 08:56; autorizado às 09:01, "Pode"): o som do fim do descanso dos alunos toca uns 3 segundos depois do
// fim, com som personalizado, no site (os alunos não usam o APK), com a tela normal e bloqueada.
// Causa encontrada: o componente ap-workout-audio decodificava o áudio personalizado só na hora de tocar, a cada toque; no celular isso
// leva segundos. Correção: quando o descanso começa (som de pausa), o som do fim já é decodificado e guardado (até dois sons); no fim
// só toca. Componente compartilhado: muda as duas cópias (index.html e professor.html) para o mesmo texto.
// Não muda: duração do descanso, cronômetro, quando o fim é detectado, som escolhido, volume, alarme do APK, notificações, Firebase.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.359', SEQUENCE = 465, BASE_VERSION = '1.12.358', BASE_SEQUENCE = 464;
const BASE_SHA = 'd2ec0c40b0a4faa9580a0564ecf7e3872489b7e9232ca77f05cba23c79e068ec';
const TITLE = 'Descanso: som do fim sem atraso';
const SUMMARY = 'O som personalizado do fim do descanso toca na hora, sem os segundos de atraso.';
const NOTES = 'Aluno, treino: com som personalizado, o fim do descanso tocava alguns segundos atrasado, porque o áudio só era preparado na hora de tocar. Agora ele é preparado quando o descanso começa e toca assim que o descanso acaba. Com a tela bloqueada, o navegador do celular ainda pode segurar a página para poupar bateria; isso não depende do app. Não muda a duração do descanso, o cronômetro, o som escolhido, o volume, os alarmes do aplicativo Android nem as notificações. Inclui tudo do 1.12.358.';

const ANTES = fs.readFileSync(path.join(__dirname, 'descanso-som-359', 'ap-workout-audio-358.js'), 'utf8');
const DEPOIS = fs.readFileSync(path.join(__dirname, 'descanso-som-359', 'ap-workout-audio.js'), 'utf8');
assert.ok(!/<\/script/i.test(DEPOIS));

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.358');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html']) {
    const velho = '<script id="ap-workout-audio">' + ANTES + '</script>';
    assert.equal(files[pagina].split(velho).length, 2, 'ap-workout-audio (1.12.358) não encontrado uma vez em ' + pagina);
    files[pagina] = files[pagina].replace(velho, () => '<script id="ap-workout-audio">' + DEPOIS + '</script>');
  }
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.358-Guia-Professor-Letra-Maior-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.359-Som-Do-Descanso-Sem-Atraso-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
