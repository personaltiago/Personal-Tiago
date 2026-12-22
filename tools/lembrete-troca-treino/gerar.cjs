'use strict';
// Gera a correção por área "professor-lembrete-troca-treino" (agenda-patch/2, professor/alunos) sobre a REFERÊNCIA do manifesto.
// Só acrescenta ao fim de dois blocos de professor.html; o texto que já existe neles não muda.
// Uso: node tools/lembrete-troca-treino/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'pacote-1-12-402-evolucao-por-treino');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
const mudar = (id, hash, arquivo) => {
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash);
  const content = html.slice(b.inicio, b.fim) + '\n' + fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [mudar('ap-student-archive-css', 'c1cc9acd1740b65bf14e9b7a80b2e90f5818cd892d975b5dc146a90646434fe3', 'lembrete.css'),
  mudar('ap-student-archive', '28a0ee0760518caa3867cb7ff3afbd7d20c6a5f0a05a4f8a380f21c9a080fdc6', 'lembrete.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-lembrete-troca-treino',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Lembrete para trocar o treino do aluno',
  notes: 'Em Editar aluno, escolha lembrar a cada 1, 2 ou 3 meses. O prazo conta do início da ficha atual. No dia, o aluno aparece no Painel, com o ' +
    'botão que abre o WhatsApp dele com a mensagem pronta; você confere e envia. "Já falei" guarda o lembrete até o próximo prazo. Ficha nova recomeça ' +
    'a contagem. O texto da mensagem pode ser editado no Painel. Só no app do professor: o aluno não recebe nada, e não há notificação no celular. ' +
    'Para sair, desinstale.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: lembrete para trocar o treino do aluno depois de 3 meses, com um toque que abre o WhatsApp dele com a mensagem pronta; contar da data da ficha atual; só no app do professor.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem publicar.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Só acréscimo no fim do bloco: lembrete de troca de treino. O texto anterior do bloco fica igual.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
