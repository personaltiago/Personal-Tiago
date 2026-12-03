'use strict';
// Gera o 1.12.339 a partir da referência 1.12.338. Saída do ChatGPT, etapa 3 — sons do treino (Tiago, chat, 02/12/2026 20:34–20:37:
// "bora tirar a próxima pendência", depois de ler que encosta no som do descanso). Os sons personalizados do professor (descanso,
// pausa, cardio e opções extras) passam a ser guardados no Firestore em vez do servidor do ChatGPT. Muda só DE ONDE o som é baixado:
// o bloco ap-workout-audio (quando e como o som toca, descanso, alarme, cronômetro) NÃO muda. Só o bloco ap-servidor-firebase
// (index, professor e cadastro) recebe a ponte nova (tools/servidor-firebase/ponte.js), que atende /api/workout-audio…
// Não mexe em cronômetros, alarmes, notificações, login, financeiro nem mascotes.
// Uso: node tools/gerar-sons-firebase-1.12.339.cjs [pacote-1.12.338.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.339', SEQUENCE = 445;
const TITLE = 'Sons do treino fora do servidor do ChatGPT';
const SUMMARY = 'Os sons personalizados do treino passam a ser guardados no Firebase do professor, sem o servidor do ChatGPT. Quando e como o som toca não muda.';
const NOTES = 'Os sons personalizados do treino (descanso, pausa e cardio) passam a ser guardados no Firebase do professor, e não mais no servidor do ChatGPT.\n\n'
  + 'Quando e como o som toca não muda: descanso, alarme e cronômetro continuam iguais. O som padrão continua dentro do app.\n\n'
  + 'Se o professor tinha colocado um som próprio, ele envia de novo uma vez pela tela de sons; os alunos que já baixaram continuam com o som guardado no celular.\n\n'
  + 'Não muda o treino, o login, o financeiro nem os dados. Inclui tudo do 1.12.338 e deve ser instalado no lugar dele.';
const PONTE = fs.readFileSync(path.join(__dirname, 'servidor-firebase', 'ponte.js'), 'utf8');
assert.ok(!PONTE.includes('</script'));
assert.ok(PONTE.includes('workoutAudioSave') && PONTE.includes("'/api/student-photo'"), 'a ponte precisa dos sons e das fotos');
const BLOCO = '<script id="ap-servidor-firebase">' + PONTE + '</script>';
function trocar(html, id, novo) {
  const ini = html.indexOf('<script id="' + id + '">');
  assert.ok(ini > 0, id + ' não encontrado');
  assert.equal(html.indexOf('<script id="' + id + '">', ini + 1), -1, id + ' repetido');
  const fim = html.indexOf('</script>', ini) + '</script>'.length;
  return html.slice(0, ini) + novo + html.slice(fim);
}
function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  assert.equal(base.version, '1.12.338');
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html', 'cadastro.html']) files[pagina] = trocar(files[pagina], 'ap-servidor-firebase', BLOCO);
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY }, files };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.338-Foto-Perfil-Firebase-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.339-Sons-Firebase-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
