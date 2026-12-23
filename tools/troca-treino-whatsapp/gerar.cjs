'use strict';
// Gera a correção por área "professor-troca-treino-whatsapp" (agenda-patch/2, professor/alunos) sobre a REFERÊNCIA do manifesto.
// Troca a parte do lembrete (#360), no fim de dois blocos de professor.html, pela versão com o WhatsApp em cada aluno da lista.
// Só instala com a #360 instalada.
// Uso: node tools/troca-treino-whatsapp/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-troca-treino-padrao');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
const mudar = (id, hash, arquivo) => {
  const antigo = '\n' + fs.readFileSync(path.join(L.RAIZ, 'tools/troca-treino-padrao', arquivo), 'utf8');
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash);
  const atual = html.slice(b.inicio, b.fim); assert(atual.endsWith(antigo));
  const content = atual.slice(0, -antigo.length) + '\n' + fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [mudar('ap-student-archive-css', 'c7d90b9873616ee043b4fbe4d7703d6b841d2fb1228e187c687fabe062996304', 'lembrete.css'),
  mudar('ap-student-archive', 'fa05dce59738d4db1285038fcdd35c9d08d6267243bac8b8a1ac344c2f0f46f9', 'lembrete.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-troca-treino-whatsapp',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Troca de treino: WhatsApp em cada aluno',
  notes: 'Em Painel, Trocar treino, "Ver todos", cada aluno ganha o botão do WhatsApp. Para quem já está no prazo, a conversa abre com a mensagem de troca pronta; para os outros, ' +
    'abre com "Olá" e o nome. Nada é enviado sozinho: quem envia é você. Os prazos e a mensagem que você já escolheu continuam. Só no app do professor. ' +
    'Instale antes "Troca de treino: 3 meses para todos". Para sair, desinstale.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: na lista de troca de treino, ter o ícone do WhatsApp para mandar mensagem ao aluno quando chegar o prazo. A notificação no celular, do mesmo pedido, fica para outra mudança.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem publicar.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Só a parte do lembrete de troca de treino (#360), no fim do bloco. O resto do bloco fica igual.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
