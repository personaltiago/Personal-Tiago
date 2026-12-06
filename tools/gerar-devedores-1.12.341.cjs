'use strict';
// Gera o 1.12.341 / 447 (sem assinatura) a partir da referência 1.12.340 / 446 (SHA-256 conferido), só em professor.html.
// Pedido: Tiago, chat, 06/12/2026 16:57–17:04: "o arquivado é só arquivado… a mensalidade venceu hoje… amanhã ela já vai para devedores,
// quando ela entrar vai aparecer aquela mensagem… em devedores vai ter a opção pago e a opção deletar… pode fazer o resto".
//
// Antes: ao completar 5 dias de atraso o app arquivava o aluno sozinho (bloco ap-finance-auto-archive, 1.12.306), misturando
// arquivados manuais e por atraso; o cartão do aluno em atraso no Financeiro tinha "Arquivar por atraso".
// Agora:
//  - ap-finance-auto-archive: overdue() passa a devolver lista vazia. Ninguém é mais arquivado sozinho (nem a janela de decisão
//    abre). O resto do bloco fica como estava; quem já está arquivado (payment-auto) continua arquivado, e Desfazer/Reativar funcionam.
//  - Financeiro, cartão em atraso: no lugar de "Arquivar por atraso" entra "Excluir aluno" (o deleteStudent de sempre, com a
//    confirmação de sempre). "Marcar pago" e "Cobrar no WhatsApp" não mudam.
// Não muda: o bloqueio "Mensalidade pendente" do aluno (1.12.332), o aviso de vencimento, login, treinos, avaliações, descanso,
// cronômetros, alarmes, notificações, Firebase, mascotes. O Excluir aluno de sempre NÃO apaga avaliações físicas nem fotos.
// Reverter = reinstalar o 1.12.340 assinado.
// Uso: node tools/gerar-devedores-1.12.341.cjs [pacote-1.12.340.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.341', SEQUENCE = 447, BASE_VERSION = '1.12.340';
const TITLE = 'Devedores: sem arquivar sozinho e com Excluir aluno';
const SUMMARY = 'O app não arquiva mais quem está em atraso; no Financeiro, quem deve ganha o botão Excluir aluno.';
const NOTES = 'Quem está com a mensalidade em atraso não é mais arquivado sozinho pelo app. Arquivado passa a ser só quem você arquivou.\n\n'
  + 'O aluno em atraso continua vendo a tela Mensalidade pendente e fica bloqueado até você marcar como pago no Financeiro.\n\n'
  + 'No Financeiro, o cartão de quem está em atraso agora tem Marcar pago e Excluir aluno (com a confirmação de sempre). O Excluir aluno apaga o aluno, as aulas e os treinos dele; não apaga avaliações nem fotos.\n\n'
  + 'Quem já estava arquivado por atraso continua arquivado. Não muda o descanso, os alarmes, o login nem os dados. Inclui tudo do 1.12.340 e deve ser instalado no lugar dele.';
const A_ANTES = "function overdue(){return state.students.filter(s=>s&&s.archived!==true&&s.financeEnabled===true&&validWorkoutDate(s.dueDate)&&late(s)>=TOLERANCE&&!keptActive(s))}";
const A_DEPOIS = "/* 1.12.341: o arquivamento automático por atraso foi desligado (Tiago, 06/12/2026). */function overdue(){return []}";
const B_ANTES = "`<button class=\"btn danger\" type=\"button\" onclick=\"markPaymentOverdue(this.closest('[data-student-id]').dataset.studentId)\">${uiIcon('alert')}Arquivar por atraso</button>`";
const B_DEPOIS = "`<button class=\"btn soft-danger\" type=\"button\" onclick=\"deleteStudent(this.closest('[data-student-id]').dataset.studentId)\">Excluir aluno</button>`";
function trocar(texto, antes, depois, nome) {
  assert.equal(texto.split(antes).length - 1, 1, 'trecho esperado não encontrado exatamente uma vez: ' + nome);
  return texto.replace(antes, () => depois);
}
function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  assert.equal(base.version, BASE_VERSION);
  let prof = base.files['professor.html'];
  prof = trocar(prof, A_ANTES, A_DEPOIS, 'overdue()');
  prof = trocar(prof, B_ANTES, B_DEPOIS, 'botão Arquivar por atraso');
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'professor.html': prof } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.341-Devedores-Sem-Arquivar-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
