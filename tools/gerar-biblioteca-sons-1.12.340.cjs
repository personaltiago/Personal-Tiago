'use strict';
// Gera o 1.12.340 a partir da referência 1.12.339: acrescenta só o bloco ap-sons-biblioteca no professor.html.
// Pedido (Tiago, chat, 02/12/2026 22:35–23:50): na aba Professor dos sons, escolher vários áudios de uma vez, ver a lista ao tocar no
// quadradinho do aviso, ouvir (▶), apagar (✕) e tocar no nome para usar. Fonte legível: tools/sons-biblioteca/ap-sons-biblioteca.js.
// Usar um som entrega o arquivo ao mesmo campo de arquivo que o app já usa; quando e como o som toca, volume, despertador, toques do
// celular e o envio aos alunos não mudam. Escolher VÁRIOS de uma vez no Android precisa do APK 1.215 (o 1.214 entrega só um arquivo
// por escolha; a lista funciona igual, um por vez).
// Uso: node tools/gerar-biblioteca-sons-1.12.340.cjs [pacote-1.12.339.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.340', SEQUENCE = 446;
const TITLE = 'Lista de sons do professor';
const SUMMARY = 'Na tela de sons do professor, escolha vários áudios, veja a lista ao tocar no aviso, ouça, apague e escolha qual usar.';
const NOTES = 'Na tela de sons do professor (aba Professor), cada aviso (início da pausa, fim do cardio, descanso e antes da aula) ganhou uma lista de sons guardados neste aparelho.\n\n'
  + 'Escolher áudio guarda os arquivos na lista. Tocando no quadradinho do aviso, a lista abre: toque no nome para usar o som, ▶ para ouvir e ✕ para apagar.\n\n'
  + 'Quando e como o som toca, o volume, o despertador, os toques do celular e o envio aos alunos continuam iguais. Para escolher vários arquivos de uma vez no Android, instale também o APK 1.215.\n\n'
  + 'Não muda o treino, o login, o financeiro nem os dados. Inclui tudo do 1.12.339 e deve ser instalado no lugar dele.';
const JS = fs.readFileSync(path.join(__dirname, 'sons-biblioteca', 'ap-sons-biblioteca.js'), 'utf8');
assert.ok(!JS.includes('</script'));
const BLOCO = '<script id="ap-sons-biblioteca">' + JS.trim() + '</script>';
function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  assert.equal(base.version, '1.12.339');
  const prof = base.files['professor.html'];
  assert.ok(!prof.includes('id="ap-sons-biblioteca"'));
  const fim = prof.lastIndexOf('</body>');
  assert.ok(fim > 0 && prof.indexOf('</html>', fim) > fim, '</body> não encontrado');
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'professor.html': prof.slice(0, fim) + BLOCO + prof.slice(fim) } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.339-Sons-Firebase-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
