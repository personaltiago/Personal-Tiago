'use strict';
// Gera a correção por área "professor-troca-treino-aviso" (agenda-patch/2, professor/alunos) sobre a REFERÊNCIA do manifesto.
// Troca a parte do lembrete (#363), no fim de dois blocos de professor.html, pela versão que manda os prazos ao aviso nativo (AvisosTroca, Android 1.217)
// e abre o WhatsApp de todos os alunos da lista com a mensagem de troca (antes, só o de quem estava no prazo).
// Só instala com a #363 instalada.
// Uso: node tools/troca-treino-aviso/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-troca-treino-whatsapp');
const base = L.referenciaEfetiva(m), page = 'professor.html', html = base.files[page], blocos = L.blocos(html);
const mudar = (id, hash, arquivo) => {
  const antigo = '\n' + fs.readFileSync(path.join(L.RAIZ, 'tools/troca-treino-whatsapp', arquivo), 'utf8');
  const b = blocos.get(id); assert.equal(b.vezes, 1); assert.equal(b.hash, hash);
  const atual = html.slice(b.inicio, b.fim); assert(atual.endsWith(antigo));
  const content = atual.slice(0, -antigo.length) + '\n' + fs.readFileSync(path.join(__dirname, arquivo), 'utf8');
  assert(!/<\/(script|style)|<!--/i.test(content));
  return {page, id, before: b.hash, after: L.sha256(content), content};
};
const changes = [mudar('ap-student-archive-css', '7c3f85d93ad38b0549d8c7d2b03295d45023218ba23c3ce929865680c555ebf2', 'lembrete.css'),
  mudar('ap-student-archive', '4d342d3c334a10860956b4e06a1854c5dd26e730564a29a2fd16757620694ba7', 'lembrete.js')];
new vm.Script(changes[1].content);
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-troca-treino-aviso',
  area: 'professor', module: 'alunos', version: '1.0.0', title: 'Troca de treino: mensagem certa e aviso às 9h',
  notes: 'Em "Ver todos", o WhatsApp de cada aluno já abre com a mensagem de troca e o tempo certo de ficha, mesmo antes do prazo. ' +
    'Às 9h do dia do prazo, o celular mostra "Trocar o treino de Fulano", com o botão "Chamar no WhatsApp" e a mensagem pronta, mesmo com o app fechado. ' +
    'Vários alunos no mesmo dia viram um aviso só. Em "Ver todos" há o botão "Testar". Nada é enviado sozinho. Só no app do professor. ' +
    'O aviso precisa do APK 1.217; a mensagem funciona sem ele. Instale antes "Troca de treino: WhatsApp em cada aluno". Para sair, desinstale.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026: ser avisado no celular quando o aluno completa o prazo com a mesma ficha, com o WhatsApp no aviso. Com um vídeo da lista instalada: "Não tá evoluindo a mensagem certa" (o WhatsApp de quem ainda não está no prazo abria com "Olá, nome.", não com a mensagem de troca).',
    aprovado_por: 'Tiago, 22/12/2026: "se passar tudo, pode mesclar o 365 e gerar o APK". A mensagem da lista foi pedida por ele depois disso, no mesmo dia.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Só a parte do lembrete de troca de treino (#363), no fim do bloco. O resto do bloco fica igual.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes'); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
