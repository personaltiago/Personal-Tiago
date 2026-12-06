'use strict';
// Gera o 1.12.342 / 448 (sem assinatura) a partir da referência 1.12.340 / 446 (SHA-256 conferido). Junta duas mudanças:
//  1) Devedores (professor.html): pedido do Tiago, chat, 06/12/2026 16:57–17:04 — "o arquivado é só arquivado… em devedores vai ter a opção
//     pago e a opção deletar… pode fazer o resto". ap-finance-auto-archive: overdue() devolve lista vazia (ninguém é arquivado sozinho);
//     Financeiro, cartão em atraso: "Arquivar por atraso" sai e entra "Excluir aluno" (deleteStudent de sempre, com a confirmação de sempre).
//  2) Evolução física (index.html): rascunho #163 do ChatGPT (dobras do protocolo, IMC, telas Resumo/Medidas/Peso/Composição e
//     relatório compartilhável), CORRIGIDO: imagens em WebP (o pacote cresceria 9 MB em PNG), retoque de dois defeitos de arte e limpeza do rodapé do relatório
//     ("% Gordura" riscado e traço depois de "Soma das"; rodapé sem o botão desenhado) — ver tools/evolucao-342/referencias/retocar.py.
//  Tiago, 06/12/2026 17:12: "arruma todos os defeitos dele e junta os dois e me entrega essa nova versão 1.12.342".
// Não muda: bloqueio Mensalidade pendente do aluno (1.12.332), descanso, alarmes, notificações, Firebase, login, mascotes.
// Reverter = reinstalar o 1.12.340 assinado.
// Uso: node tools/gerar-342.cjs [pacote-1.12.340.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.342', SEQUENCE = 448, BASE_VERSION = '1.12.340';
const BASE_SHA = '0640a97499a7fb992eccf860b005c8d6a21a839a24d95d7cb49bd9f2e1148ea1';
const TITLE = 'Evolução física com compartilhar, e devedores sem arquivar sozinho';
const SUMMARY = 'A avaliação do aluno ganha dobras, IMC e relatório para compartilhar; quem deve não é mais arquivado sozinho.';
const NOTES = 'Avaliação física do aluno: a tela de Evolução mostra as dobras do protocolo usado, o IMC, as medidas, o peso e a composição por data, e tem a aba Compartilhar, que gera o relatório em imagem.\n\n'
  + 'Financeiro: quem está com a mensalidade em atraso não é mais arquivado sozinho. Arquivado passa a ser só quem você arquivou. O aluno em atraso continua vendo Mensalidade pendente até você marcar como pago. O cartão de quem deve agora tem Marcar pago e Excluir aluno (com a confirmação de sempre; não apaga avaliações nem fotos).\n\n'
  + 'Quem já estava arquivado por atraso continua arquivado. Não muda o descanso, os alarmes, o login nem os dados. Inclui tudo do 1.12.340 e deve ser instalado no lugar dele.';
const A_ANTES = "function overdue(){return state.students.filter(s=>s&&s.archived!==true&&s.financeEnabled===true&&validWorkoutDate(s.dueDate)&&late(s)>=TOLERANCE&&!keptActive(s))}";
const A_DEPOIS = "/* 1.12.342: o arquivamento automático por atraso foi desligado (Tiago, 06/12/2026). */function overdue(){return []}";
const B_ANTES = "`<button class=\"btn danger\" type=\"button\" onclick=\"markPaymentOverdue(this.closest('[data-student-id]').dataset.studentId)\">${uiIcon('alert')}Arquivar por atraso</button>`";
const B_DEPOIS = "`<button class=\"btn soft-danger\" type=\"button\" onclick=\"deleteStudent(this.closest('[data-student-id]').dataset.studentId)\">Excluir aluno</button>`";
function trocar(texto, antes, depois, nome) {
  assert.equal(texto.split(antes).length - 1, 1, 'trecho esperado não encontrado exatamente uma vez: ' + nome);
  return texto.replace(antes, () => depois);
}
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é a referência 1.12.340 assinada');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const pkg = { ...base, files: { ...base.files } };
  let prof = pkg.files['professor.html'];
  prof = trocar(prof, A_ANTES, A_DEPOIS, 'overdue()');
  prof = trocar(prof, B_ANTES, B_DEPOIS, 'botão Arquivar por atraso');
  pkg.files['professor.html'] = prof;
  require('./evolucao-342/evolucao.cjs').aplicar(pkg);
  return { ...pkg, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.340-Lista-De-Sons-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.342-Evolucao-E-Devedores-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
