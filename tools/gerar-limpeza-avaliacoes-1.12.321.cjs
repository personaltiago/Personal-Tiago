'use strict';

// Gera o pacote 1.12.321 / 427 (sem assinatura) a partir do 1.12.320 / 426 (referência assinada; SHA-256 conferido,
// registro ainda pendente de merge nas PRs #69/#71).
// Pedido: Tiago, 29-30/11/2026, dentro da missão de segurança: limpar foto e avaliações de aluno arquivado 1 mês de
// calendário depois do archivedAt, cancelado pela reativação (que já zera archivedAt). A parte da foto (professor.html,
// bloco ap-student-archive) já foi entregue por correção de área (PR #80); este pacote completo cobre a outra metade:
// avaliacoes.html, que não cabe em correção de área porque o código fica fora de bloco nomeado (#fora-dos-blocos).
// Pergunta feita e respondida nesta sessão: a limpeza apaga a avaliação inteira ou só as fotos de cada avaliação?
// Tiago escolheu "Só as fotos" (recomendado) — mantém datas, dobras e circunferências; só os 4 slots de foto de
// progresso (frente/costas/lateral esquerda/lateral direita) são limpos.
//
// Só em avaliacoes.html:
//  1. Duas funções novas (sem bloco nomeado, mesmo estilo do resto do arquivo): archivedEvaluationCutoffPassed(student)
//     e cleanupArchivedEvaluationPhotos(), inseridas logo depois de writeAssessmentState().
//  2. cleanupArchivedEvaluationPhotos() lê os alunos arquivados (readAgendaState(), chave agendaPersonalTL_v1,
//     compartilhada com professor.html) com archived===true, archivedAt definido e 1 mês de calendário já passado;
//     para cada client do workspace de avaliações (chave tiago-lima-avaliacoes-v1) vinculado a um desses alunos
//     (client.agendaStudentId), zera record.photos, record.data.photoSlots e record.data.photos de cada avaliação
//     que ainda tiver foto, e grava de volta (writeState). Não mexe em record.data.folds/circumference/dates nem em
//     client.assessments como um todo — o histórico de medidas continua inteiro.
//  3. Roda 6 s depois de abrir a tela e de novo quando a aba volta a ficar visível; não roda com a aba oculta nem com
//     window.APBackupRestoring===true (mesmo guard usado em ap-update-safety e no professor.html).
//  4. Não atualiza a tela em memória (clients/renderList/renderDetail) para não arriscar apagar um formulário de
//     avaliação aberto no meio da digitação; a lista em memória se atualiza sozinha na próxima vez que
//     loadWorkspace() rodar (próxima abertura da tela, por exemplo).
// Não muda: index.html, professor.html, cadastro.html (idênticos byte a byte ao 1.12.320); dentro de avaliacoes.html,
// nada além do que está descrito acima — protocolos de dobras, fotos do guia de medidas, PDF, agenda de avaliação,
// financeiro, backup e o resto continuam exatamente como no 1.12.320.
//
// Uso: node tools/gerar-limpeza-avaliacoes-1.12.321.cjs [pacote-1.12.320.agenda.json] [saida.agenda.json]

const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

const version = '1.12.321';
const sequence = 427;
const title = 'Limpeza das fotos de avaliação do aluno arquivado';
const summary = 'Avaliação física: depois de 1 mês de aluno arquivado, só as fotos de progresso somem. Datas, dobras e circunferências continuam.';
const notesText = 'Limpeza das fotos de avaliação do aluno arquivado (avaliações).\n\n'
  + 'Um mês de calendário depois de um aluno ser arquivado (archivedAt), as fotos de progresso (frente, costas, '
  + 'laterais) das avaliações físicas dele somem sozinhas. Datas, dobras, circunferências e todo o histórico de '
  + 'medidas continuam intactos — só as fotos saem.\n\n'
  + 'Qualquer arquivamento conta (manual, em massa ou por falta de pagamento). Reativar o aluno sempre limpa '
  + 'archivedAt, então ele sai da lista sozinho e a limpeza para de valer para ele.\n\n'
  + 'Complementa a limpeza da foto de perfil do aluno arquivado (já entregue por correção de área). Não mexe em '
  + 'protocolos de dobras, fotos do guia de medidas, PDF, agenda de avaliação, financeiro, backup, treino, login, '
  + 'Firebase nem mascotes.\n\n'
  + 'Inclui tudo do 1.12.320 e deve ser instalado no lugar dele.';
const APP_ID = 'com.tiagolima.agendapersonal';
const SOURCE_NAME = 'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json';
const SOURCE_SHA256 = 'd61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400';
const TARGET_NAME = 'AgendaPersonal-1.12.321-Limpeza-Avaliacoes-Para-Revisar.agenda.json';
const count = (text, part) => text.split(part).length - 1;
const sha256 = data => createHash('sha256').update(data).digest('hex');

const ANCHOR = '  function evaluationClientForAgendaStudent(student, agenda) {';

const JS = `  function archivedEvaluationCutoffPassed(student) {
    // 1.12.321: 1 mês de calendário depois do archivedAt (mesma regra do professor.html, escrita à parte porque as
    // duas páginas não compartilham módulo). Reativar sempre limpa archivedAt, então o aluno sai da lista sozinho.
    if (student.archived !== true || !student.archivedAt) return false;
    const [y, m, d] = String(student.archivedAt).slice(0, 10).split('-').map(Number);
    const base = new Date(y, m - 1, d), day = base.getDate();
    const target = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    target.setDate(Math.min(day, new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()));
    const now = new Date();
    return \`\${now.getFullYear()}-\${String(now.getMonth() + 1).padStart(2, '0')}-\${String(now.getDate()).padStart(2, '0')}\`
      >= \`\${target.getFullYear()}-\${String(target.getMonth() + 1).padStart(2, '0')}-\${String(target.getDate()).padStart(2, '0')}\`;
  }
  async function cleanupArchivedEvaluationPhotos() {
    // 1.12.321: limpa as fotos de progresso das avaliações do aluno arquivado 1 mês de calendário depois do
    // archivedAt (pedido do Tiago, 29-30/11/2026). Mantém datas, dobras e circunferências — só as fotos saem.
    if (document.hidden || window.APBackupRestoring === true) return false;
    let archivedIds;
    try {
      const agenda = readAgendaState();
      archivedIds = new Set(agenda.students.filter(archivedEvaluationCutoffPassed).map(student => student.id));
    } catch (_) { return false; }
    if (!archivedIds.size) return false;
    let state;
    try { state = await readState(); } catch (_) { return false; }
    let changed = false;
    for (const client of state.clients) {
      if (!client.agendaStudentId || !archivedIds.has(client.agendaStudentId)) continue;
      for (const record of client.assessments) {
        if (Array.isArray(record.photos) && record.photos.length) {
          record.photos = [];
          record.data.photoSlots = [];
          record.data.photos = [];
          record.updatedAt = new Date().toISOString();
          changed = true;
        }
      }
    }
    if (!changed) return false;
    try { await writeState(state); } catch (_) { return false; }
    return true;
  }
  setTimeout(() => { cleanupArchivedEvaluationPhotos(); }, 6000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cleanupArchivedEvaluationPhotos(); });
${ANCHOR}`;

function editAvaliacoes(html) {
  for (const needed of [
    "const STORAGE_KEY = 'tiago-lima-avaliacoes-v1';",
    "const AGENDA_DB_KEY = 'agendaPersonalTL_v1';",
    'function readAgendaState() {',
    'async function readState() {',
    'async function writeState(state) {',
    'async function writeAssessmentState(state, client, agenda = null) {',
    ANCHOR,
  ]) assert.ok(count(html, needed) >= 1, 'Dependência ausente no 1.12.320 (avaliacoes.html): ' + needed);
  assert.equal(count(html, ANCHOR), 1, 'Ponto de inserção não é único em avaliacoes.html');
  for (const novo of ['archivedEvaluationCutoffPassed', 'cleanupArchivedEvaluationPhotos'])
    assert.equal(count(html, novo), 0, 'O 1.12.320 já tem ' + novo);
  return html.replace(ANCHOR, () => JS);
}
function makeUpdate(source) {
  assert.equal(source.format, 1);
  assert.equal(source.appId, APP_ID);
  assert.equal(source.version, '1.12.320');
  assert.equal(source.sequence, 426);
  assert.equal(sequence, source.sequence + 1);
  assert.equal(sequence - 106, Number(version.split('.')[2]), 'A regra do projeto: sequência = número da versão + 106');
  assert.ok(summary.length <= 200, 'resumo: ' + summary.length);
  assert.ok(notesText.length <= 4000, 'notas: ' + notesText.length);
  const { agendaSignature, ...original } = source;
  const files = { ...original.files, 'avaliacoes.html': editAvaliacoes(original.files['avaliacoes.html']) };
  return { ...original, files, version, sequence, notes: notesText, update: { category: 'general', title, summary } };
}
function loadSource(file) {
  const bytes = readFileSync(file);
  assert.equal(sha256(bytes), SOURCE_SHA256, 'O arquivo não é o pacote 1.12.320 da referência (SHA-256 diferente): ' + file);
  return JSON.parse(bytes.toString('utf8'));
}
if (require.main === module) {
  const [, , sourceFile = SOURCE_NAME, targetFile = TARGET_NAME] = process.argv;
  const payload = JSON.stringify(makeUpdate(loadSource(sourceFile)), null, 2) + '\n';
  writeFileSync(targetFile, payload, { encoding: 'utf8', flag: 'wx' });
  console.log(targetFile + ' ' + sha256(Buffer.from(payload, 'utf8')));
}
module.exports = { makeUpdate, loadSource, editAvaliacoes, version, sequence, TARGET_NAME, SOURCE_NAME, JS, ANCHOR };
