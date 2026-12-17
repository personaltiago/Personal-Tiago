'use strict';
// Gera a correção por área "evolucao-treinos-online" (agenda-patch/2, evolução · progresso) sobre a REFERÊNCIA do manifesto
// (hoje 1.12.374/480 = 1.12.373 + complemento "Copiar ficha completa ou um treino"). Muda só ap-teacher-student-progress em
// professor.html: o conteúdo do bloco na referência fica intacto, no início, e o trecho.js entra depois dele.
// Uso: node tools/evolucao-treinos-online/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/evolucao-treinos-online/gerar.cjs <pasta>    → confere que o arquivo da raiz é o gerado e monta as 4 páginas
//                                                                (referência + esta correção) na pasta, para os testes de navegador
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto) — nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-copiar-ficha-e-treino');
assert.equal(ref.impressao, 'b2addadaeea02d9e748783f3cf850e7c55a357092205ab3a727828322a739482');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.374/480');

const page = 'professor.html', id = 'ap-teacher-student-progress';
const js = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8');
assert(!/<\/script/i.test(js));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + js;
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'evolucao-treinos-online',
  area: 'evolucao', module: 'progresso', version: '1.0.0', title: 'Evolução com os treinos online dos alunos',
  notes: 'No aparelho do professor, os treinos que o aluno online concluiu no aplicativo dele passam a aparecer na Evolução do treino, ' +
    'na Evolução completa, no PDF da evolução e na linha "Última execução" de cada treino da ficha. ' +
    'Só leitura: usa os treinos que a sincronização já traz; nada é gravado no aparelho do professor, no do aluno ou no servidor. ' +
    'O treino do aluno aparece marcado "Registrado pelo aluno no aplicativo", com a intensidade e o comentário dele, sem o botão de observações.',
  changes};
const nome = 'AgendaPersonal-Evolucao-Treinos-Online-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv[2]) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  const dir = path.resolve(process.argv[2]); fs.mkdirSync(dir, {recursive: true});
  const p = L.aplicarCorrecao(base, patch);
  for (const f of L.PAGINAS) fs.writeFileSync(path.join(dir, f), p.files[f]);
  console.log(`${dir}: ${p.version}/${p.sequence}`);
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 16/12/2026: "o pessoal online quando eles registraram ... essas informações tem que vir para o meu também ... preciso saber da evolução dele se entrar pelo meu celular e ver só que não tá mostrando"; depois "pode montar a correção".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (16/12/2026). Mesclagem, assinatura e instalação aguardam aprovação dele no PR.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Treinos concluídos pelo aluno online (já sincronizados) entram, só para leitura, na Evolução do treino, na Evolução completa, no PDF e em "Última execução"; ao abrir a ficha ou a evolução, busca os treinos novos (no máximo a cada 10 minutos) e redesenha. Mantém o painel "Evolução do aluno" (conteúdo do bloco na referência, intacto, no início).'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
