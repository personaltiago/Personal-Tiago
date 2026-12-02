'use strict';
// Gera o 1.12.336 a partir da referência 1.12.335: troca só o conteúdo do bloco ap-distribution-controls (index.html).
// Pedido (Tiago, chat, 02/12/2026 17:55–17:58): "quero continuar do mesmo jeito: pego a atualização, subo e clico para mandar para
// o Android e o iPhone… não quero ter que ficar pedindo para você". Saída do ChatGPT (etapa 2): o botão Publicar da Central de
// atualizações deixa de enviar o arquivo ao servidor do ChatGPT e pede ao GitHub para publicar a mesma versão (publicar-site-aluno.yml,
// que só publica pacote ASSINADO pelo GitHub); depois espera o site do Firebase confirmar a versão. A chave de publicação do GitHub
// fica só no aparelho do professor (localStorage). Fonte legível do bloco: tools/publicar-github/ap-distribution-controls.js.
// Não mexe em descanso, cronômetros, alarmes, notificações, Firebase, login, financeiro nem mascotes.
// Uso: node tools/gerar-publicar-pelo-github-1.12.336.cjs [pacote-1.12.335.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.336', SEQUENCE = 442;
const TITLE = 'Publicar pelo app continua igual, agora pelo GitHub';
const SUMMARY = 'O botão Publicar para Android e iPhone continua no mesmo lugar: agora ele pede ao GitHub para publicar a versão assinada no site novo, sem passar pelo servidor do ChatGPT.';
const NOTES = 'Na Central de atualizações, o botão Publicar para Android e iPhone funciona do mesmo jeito: escolha a versão deste aparelho ou o arquivo recebido e toque em Publicar.\n\n'
  + 'Por trás, o app não envia mais o arquivo ao servidor do ChatGPT: ele pede ao GitHub para publicar a mesma versão, já assinada, no site novo, e espera o site confirmar (leva de 1 a 3 minutos). Só versões assinadas pelo GitHub são publicadas.\n\n'
  + 'Na primeira vez, cole a chave de publicação do GitHub. Ela fica guardada só neste aparelho.\n\n'
  + 'Não muda o treino, o descanso, o login, o financeiro nem os dados. Inclui tudo do 1.12.335 e deve ser instalado no lugar dele.';
const FONTE = path.join(__dirname, 'publicar-github', 'ap-distribution-controls.js');
function bloco() {
  const js = fs.readFileSync(FONTE, 'utf8');
  assert.ok(!js.includes('</script'), 'fonte com </script');
  assert.ok(!/chatgpt\.site/.test(js), 'fonte ainda aponta para o ChatGPT');
  return '<script id="ap-distribution-controls">' + js.trim() + '</script>';
}
function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  assert.equal(base.version, '1.12.335');
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-distribution-controls">');
  assert.ok(ini > 0, 'bloco ap-distribution-controls não encontrado');
  assert.equal(index.indexOf('<script id="ap-distribution-controls">', ini + 1), -1, 'bloco repetido');
  const fim = index.indexOf('</script>', ini) + '</script>'.length;
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, ini) + bloco() + index.slice(fim) } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.335-Evolucao-Media-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.336-Publicar-Pelo-GitHub-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
