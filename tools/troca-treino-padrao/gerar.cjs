'use strict';
// Gera a correção por área "professor-troca-treino-padrao" (agenda-patch/2, professor/alunos) sobre a REFERÊNCIA do manifesto.
// Troca a parte do lembrete (#359), no fim de dois blocos de professor.html, pela versão com 3 meses de padrão e a lista "Ver todos".
// Só instala com a #359 instalada.
// Uso: node tools/troca-treino-padrao/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-lembrete-troca-treino');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
const mudar = (id, hash, arquivo) => {
  const antigo = '\n' + fs.readFileSync(path.join(L.RAIZ, 'tools/lembrete-troca-treino', arquivo), 'utf8');
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash);
  const atual = html.slice(b.inicio, b.fim); assert(atual.endsWith(antigo));
  const content = atual.slice(0, -antigo.length) + '\n' + fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [mudar('ap-student-archive-css', 'c2afd63651db2873ec1439b6d79e1769df648271ffd9ed16a5e0d7e5761d2d8f', 'lembrete.css'),
  mudar('ap-student-archive', '2959692d7f474c431d9afc987e9fe585c0c04cf463d8238c0f93491735e202eb', 'lembrete.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-troca-treino-padrao',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Troca de treino: 3 meses para todos',
  notes: 'Todo aluno ativo passa a ter lembrete a cada 3 meses, contados do início da ficha atual, inclusive quem já estava cadastrado. O que você já tinha escolhido ' +
    'continua. No Painel, o cartão "Trocar treino" mostra o próximo aluno, e "Ver todos" lista as datas de todos: ali você muda o prazo de cada um (1 a 6 meses ou não ' +
    'lembrar) e edita a mensagem do WhatsApp. Só no app do professor. Instale antes "Lembrete para trocar o treino do aluno". Para sair, desinstale.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: 3 meses fixos para todos, inclusive quem já está cadastrado, com opção de alterar a quantidade de meses, e um lugar para acompanhar as datas.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026): rascunho para ele aprovar, sem mesclar, assinar nem publicar.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Só a parte do lembrete de troca de treino (#359), no fim do bloco. O resto do bloco fica igual.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
