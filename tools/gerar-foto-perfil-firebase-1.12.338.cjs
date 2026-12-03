'use strict';
// Gera o 1.12.338 a partir da referência 1.12.337. Saída do ChatGPT, etapa 3 (Tiago, chat, 02/12/2026 20:04–20:06): "é foto do perfil…
// pode seguir com as fotos". A foto de PERFIL do aluno deixa o servidor do ChatGPT e vai para o Firestore (usuarios/{uid}/foto/atual).
// Fotos de avaliação continuam só no app do professor (nada muda nelas). Sons do treino NÃO entram aqui (pendente de pedido).
// Muda:
//  - bloco ap-servidor-firebase (index, professor e cadastro): a ponte (tools/servidor-firebase/ponte.js) passa a atender também
//    /api/student-photo (aluno envia a própria foto) e /api/student-photos (professor recebe as fotos novas);
//  - bloco ap-photo-sync (index): a marca local de "foto já enviada" passa de agenda_student_photo_sync_v1_ para _v2_, para que o
//    celular de cada aluno reenvie sozinho, uma vez, a foto que já tem salva (agora para o Firestore).
// Não mexe em descanso, cronômetros, alarmes, notificações, login, financeiro nem mascotes.
// Uso: node tools/gerar-foto-perfil-firebase-1.12.338.cjs [pacote-1.12.337.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.338', SEQUENCE = 444;
const TITLE = 'Foto de perfil do aluno fora do servidor do ChatGPT';
const SUMMARY = 'A foto de perfil do aluno passa a ser guardada no Firebase do professor, sem o servidor do ChatGPT. Quem já tinha foto não precisa fazer nada.';
const NOTES = 'A foto de perfil do aluno passa a ser guardada no Firebase do professor, e não mais no servidor do ChatGPT.\n\n'
  + 'Quem já tinha colocado foto não precisa fazer nada: o app reenvia sozinho, uma vez, a foto que está salva no celular. O professor continua vendo as fotos que já recebeu.\n\n'
  + 'Só a foto de perfil muda de lugar. As fotos de avaliação continuam só no app do professor.\n\n'
  + 'Não muda o treino, o descanso, o login, o financeiro nem os dados. Inclui tudo do 1.12.337 e deve ser instalado no lugar dele.';
const PONTE = fs.readFileSync(path.join(__dirname, 'servidor-firebase', 'ponte.js'), 'utf8');
assert.ok(!PONTE.includes('</script'));
assert.ok(PONTE.includes("'/api/student-photo'") && PONTE.includes("'/api/student-photos'"), 'a ponte precisa das rotas de foto');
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
  assert.equal(base.version, '1.12.337');
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html', 'cadastro.html']) files[pagina] = trocar(files[pagina], 'ap-servidor-firebase', BLOCO);
  const idx = files['index.html'], ini = idx.indexOf('<script id="ap-photo-sync">'), fim = idx.indexOf('</script>', ini);
  const foto = idx.slice(ini, fim);
  assert.equal((foto.match(/agenda_student_photo_sync_v1_/g) || []).length, 1, 'chave da foto não encontrada');
  files['index.html'] = idx.slice(0, ini) + foto.replace('agenda_student_photo_sync_v1_', 'agenda_student_photo_sync_v2_') + idx.slice(fim);
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY }, files };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.337-Sem-Imagem-De-Fundo-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.338-Foto-Perfil-Firebase-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
