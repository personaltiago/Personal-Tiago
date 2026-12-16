'use strict';
// Gera a correção por área "evolucao-tempo-aberto" (agenda-patch/2, evolução · progresso) sobre a REFERÊNCIA do manifesto
// (hoje 1.12.375/481 = 1.12.373 + "Copiar ficha e treino" + "evolucao-treinos-online"). Muda só ap-teacher-student-progress em
// professor.html: o conteúdo do bloco na referência fica intacto, no início, e o trecho.js entra depois dele.
// Uso: node tools/evolucao-tempo-aberto/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/evolucao-tempo-aberto/gerar.cjs <pasta>    → confere que o arquivo da raiz é o gerado e monta as 4 páginas
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
assert.equal(ref.id, 'complemento-evolucao-treinos-online');
assert.equal(ref.impressao, '1ac8bd4db0156b3f051d2fd5ee9afba8416821f496ad2555bbf0ff18460a1df3');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.375/481');

const page = 'professor.html', id = 'ap-teacher-student-progress';
const js = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8');
assert(!/<\/script/i.test(js));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
assert(html.slice(b.inicio, b.fim).includes('APOnlineWorkoutProgress'), 'a referência precisa ter a evolução online');
const content = html.slice(b.inicio, b.fim) + '\n' + js;
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'evolucao-tempo-aberto',
  area: 'evolucao', module: 'progresso', version: '1.0.0', title: 'Evolução: aviso de treino do app com tempo aberto',
  notes: 'Treino do aplicativo do aluno com mais de 2 horas entre iniciar e finalizar aparece com o aviso "Tempo provavelmente ficou aberto" ' +
    'e fica fora do "Tempo registrado" e do gráfico de tempo; continua na lista, com cargas e exercícios. Os treinos registrados pelo professor não mudam. ' +
    'Precisa da correção "Evolução com os treinos online dos alunos" instalada.',
  changes};
const nome = 'AgendaPersonal-Evolucao-Tempo-Aberto-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv[2]) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  const dir = path.resolve(process.argv[2]); fs.mkdirSync(dir, {recursive: true});
  const p = L.aplicarCorrecao(base, patch);
  for (const f of L.PAGINAS) fs.writeFileSync(path.join(dir, f), p.files[f]);
  console.log(`${dir}: ${p.version}/${p.sequence}`);
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 16/12/2026: "pode fazer o aviso dos treinos com mais de 2 horas" (proposta do Claude: treino do app com mais de 2 horas aparece com o aviso "tempo provavelmente aberto" e fica fora da soma e do gráfico, mas continua na lista).',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (16/12/2026). Mesclagem, assinatura e instalação aguardam aprovação dele no PR.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Treino do app do aluno com mais de 2 horas: aviso "Tempo provavelmente ficou aberto" e fora do tempo registrado e do gráfico; continua na lista. Mantém o conteúdo do bloco na referência (painel "Evolução do aluno" e evolução online) intacto, no início.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
