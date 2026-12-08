'use strict';
// Gera o pacote 1.12.360 (sem assinatura) a partir do 1.12.359 (referência assinada).
// Pedido do Tiago (08/12/2026 10:45, aprovação com 22 itens às 11:01; correções da revisão às 11:19): exclusão definitiva
// do aluno. "Excluir aluno" passa a apagar de verdade (este aparelho, Firebase, cópia da conta), com confirmação EXCLUIR,
// trava no servidor antes de apagar, retomada e conferência. Arquivar continua igual. Financeiro pago fica.
// Blocos: ap-exclusao-aluno (motor, novo, index e professor), ap-servidor-firebase (ponte: filtra excluídos e marca a
// cópia da conta com exclusoesV), ap-exclusao-aluno-ui (novo, professor), ap-exclusao-aluno-aluno (novo, index).
// Não muda: descanso, cronômetros, alarmes, sons, notificações, visual das outras telas, avaliacoes.html, cadastro.html.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');

const VERSION = '1.12.360', SEQUENCE = 466, BASE_VERSION = '1.12.359', BASE_SEQUENCE = 465;
const BASE_SHA = 'a23bdaf56208f201aadd544f47d24f845c1dab1f671d5e12fb2abb2ea4b86823';
const TITLE = 'Alunos: exclusão definitiva';
const SUMMARY = 'Excluir aluno agora apaga de verdade, com confirmação, e guarda os pagamentos recebidos.';
const NOTES = 'Professor, Alunos: "Excluir aluno" abre a exclusão definitiva. Antes de apagar, o acesso do aluno é bloqueado no servidor; depois são apagados o cadastro, treinos e histórico, avaliações e fotos, feedbacks, agenda e reposições, neste aparelho e no servidor, e a cópia da conta é conferida. Pagamentos recebidos e comprovantes ficam. Para confirmar é preciso digitar EXCLUIR. Se a internet cair, a exclusão continua sozinha depois. Um aluno excluído não volta por backup antigo nem por outro aparelho. Arquivar aluno continua igual. Precisa das regras novas do servidor publicadas (sem elas, nada é apagado e o app avisa). Não muda descanso, cronômetros, alarmes, sons nem notificações. Inclui tudo do 1.12.359.';

const ler = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const MOTOR = ler('exclusao-aluno/exclusao-aluno.js'), UI = ler('exclusao-aluno/ap-exclusao-aluno-ui.js');
const ALUNO = ler('exclusao-aluno/ap-exclusao-aluno-aluno.js');
const PONTE_ANTES = ler('exclusao-aluno/ponte-359.js'), PONTE = ler('servidor-firebase/ponte.js');
for (const t of [MOTOR, UI, ALUNO, PONTE]) assert.ok(!/<\/script/i.test(t));

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.359');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  for (const pagina of ['index.html', 'professor.html']) {
    const velho = '<script id="ap-servidor-firebase">' + PONTE_ANTES + '</script>';
    assert.equal(files[pagina].split(velho).length, 2, 'ap-servidor-firebase (1.12.359) não encontrado uma vez em ' + pagina);
    assert.ok(!files[pagina].includes('id="ap-exclusao-aluno'), 'já aplicado em ' + pagina);
    files[pagina] = files[pagina].replace(velho, () => '<script id="ap-exclusao-aluno">' + MOTOR + '</script><script id="ap-servidor-firebase">' + PONTE + '</script>');
  }
  const fim = (pagina, id, texto) => {
    const i = files[pagina].lastIndexOf('</body>'); assert.ok(i > 0, '</body> em ' + pagina);
    files[pagina] = files[pagina].slice(0, i) + '<script id="' + id + '">' + texto + '</script>' + files[pagina].slice(i);
  };
  fim('professor.html', 'ap-exclusao-aluno-ui', UI);
  fim('index.html', 'ap-exclusao-aluno-aluno', ALUNO);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.359-Som-Do-Descanso-Sem-Atraso-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.360-Exclusao-Definitiva-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json, { flag: 'wx' });
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
