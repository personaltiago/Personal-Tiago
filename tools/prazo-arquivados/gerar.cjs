'use strict';
// Gera a correção por área "professor-prazo-arquivados" (agenda-patch/2, professor/alunos) sobre a REFERÊNCIA do manifesto.
// Só acrescenta uma parte no fim de dois blocos de professor.html; o que já existia neles fica igual, byte a byte.
// Uso: node tools/prazo-arquivados/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia, conferir = process.argv.includes('--conferir');
const page = 'professor.html', html = L.referenciaEfetiva(m).files[page], blocos = L.blocos(html);
// Fixa a base pelo conteúdo dos blocos: iguais na 1.12.421 (instalada no app do professor) e na 1.12.423 (referência).
const mudar = (id, hash, arquivo) => {
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash, id + ' mudou: refaça a correção sobre o conteúdo atual');
  const content = html.slice(b.inicio, b.fim) + fs.readFileSync(path.join(__dirname, arquivo), 'utf8').trimEnd();
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [mudar('ap-student-archive-css', 'c482ce05da40893692d9711a88ef30076e9efed8006c06f29e6852bc5d20b66b', 'prazo.css'),
  mudar('ap-student-archive', 'a889f0fee1880b60effc5a213340f9143f78599367fb8117380ca0059bc97030', 'prazo.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: m.appId || 'com.tiagolima.agendapersonal', bridgeVersion: 3, dataSchema: 4, id: 'professor-prazo-arquivados',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Arquivados: apagar fotos e avaliações depois de um mês',
  notes: 'Em Alunos, Arquivados, aparece quem passou de um mês e ainda tem avaliação ou foto guardada, com o botão Apagar. Você confere e confirma aluno por aluno; nada é apagado sozinho. ' +
    'Cadastro, foto de perfil, treinos e pagamentos ficam. Reativar o aluno cancela o prazo. O Painel avisa quando houver alguém. Só no app do professor. Desinstalar tira o aviso, mas não traz de volta o que você já apagou.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Prazo-Arquivados-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (conferir) { assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz'); console.log(nome + ' confere: ' + L.sha256(bytes)); }
else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 30/12/2026: "pode preparar o aviso com botão", depois de receber a proposta: o app mostra quem passou de um mês em Arquivados, ele confere e confirma aluno por aluno, e só fotos e avaliações são apagadas.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (30/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem instalar.',
    observacao: 'Toca em dados de alunos, com pedido específico. Só apaga depois da confirmação dele, aluno por aluno. Não muda regras do Firebase, cadastro, treinos, Financeiro, login, descanso, cronômetros, alarmes, notificações nem mascotes.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Só acrescenta no fim do bloco a parte do prazo dos arquivados. O que já existia fica igual, byte a byte.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
