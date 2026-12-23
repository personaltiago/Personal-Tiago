'use strict';
// Gera a correção por área "agenda-horario-ocupado-pagamento" (agenda-patch/2, agenda/prioridade) sobre a REFERÊNCIA do manifesto.
// Acrescenta horario.js e horario.css no fim de dois blocos de professor.html. O que já existe neles não muda.
// Uso: node tools/horario-ocupado/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-troca-treino-aviso');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
const acrescentar = (id, hash, arquivo) => {
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash);
  const content = html.slice(b.inicio, b.fim) + '\n' + fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [acrescentar('ap-student-lesson-priority-css', '801340ce2461c2011b09089d7063d7258308cc8a55f0986b3ee30bca79bc114b', 'horario.css'),
  acrescentar('ap-student-lesson-priority', '1fc5dc5223f6fdf4b33ecea8ae2288a5c2e6c0c7ca65014a7b7ebf10d667edd0', 'horario.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'agenda-horario-ocupado-pagamento',
  area: 'agenda', module: 'prioridade', version: '1.0.0', title: 'Horário ocupado quando o aluno paga',
  notes: 'Quando um aluno com mensalidade vencida paga, o app confere se o horário dele foi dado a outro. Se estiver livre, a aula volta como sempre. ' +
    'Se estiver ocupado, o pagamento fica registrado e um aviso mostra todos os dias e horários em choque: escolha outro horário ou mantenha os dois. ' +
    'Até você decidir, a aula em choque fica fora da agenda, sem despertador, e o lembrete fica no Painel e no perfil do aluno. Se o outro aluno mudar de horário, a aula volta sozinha. ' +
    'Só no app do professor. Não muda o Financeiro nem precisa de APK novo. Para sair, desinstale; resolva antes os horários pendentes.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026, "AUTORIZAÇÃO — ORGANIZAÇÃO E CORREÇÃO DE HORÁRIOS", item 2: "Verificar se o horário anterior está ocupado antes de reativar automaticamente os agendamentos", mostrar todos os conflitos com dias e horários, permitir escolher outro horário ou manter os dois alunos, sem perder nem duplicar pagamentos, aulas e alarmes.',
    aprovado_por: 'Tiago, 22/12/2026: "Autorizo preparar um PR em rascunho para corrigir esse problema." Não autoriza mesclar, assinar, publicar nem gerar APK.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Acrescenta a conferência de horário ocupado no fim do bloco. O que já havia no bloco (ordem dos alunos pela aula do dia) fica igual.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
