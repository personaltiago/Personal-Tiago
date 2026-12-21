'use strict';
// Gera a correção por área "professor-diagnostico-app" (agenda-patch/2, área professor, módulo painel) sobre a REFERÊNCIA do manifesto.
// Muda só ap-more-organization em professor.html: TROCA o trecho do diagnóstico da volta ao app (#347, já instalado) por
// tools/diagnostico-app/trecho.js; o código da tela "Mais", antes dele, fica intacto. É outra identificação porque o app recusa a mesma
// identificação com outro conteúdo. Desinstalar esta correção devolve o diagnóstico anterior; desinstalando os dois, sobra a tela original.
// Uso: node tools/diagnostico-app/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/diagnostico-app/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-volta-sem-repeticao');
assert.equal(ref.impressao, '8280df2948b31fea95cbe796f712ede3ea161e954d958d5386db6071114dd817');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.395/501');

const page = 'professor.html', id = 'ap-more-organization';
const ler = d => fs.readFileSync(path.join(__dirname, d, 'trecho.js'), 'utf8').trim();
const trecho = ler('.'), anterior = '\n' + ler('../diagnostico-desbloqueio-393') + '\n';
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
assert.equal(b.hash, 'f9ee20d4bb1d5e917857b508505400f6123d188df2732a726821ab1168c0d811');
const atual = html.slice(b.inicio, b.fim);
assert(atual.endsWith(anterior), 'o bloco da referência não termina com o diagnóstico da volta ao app');
const original = atual.slice(0, -anterior.length);
// Sem os diagnósticos, sobra exatamente o bloco da 1.12.390.
assert.equal(L.sha256(original), '445aea0e7b0672c7d58932dd5b28f8f4b5ff350cb38b31c3a3d81d69927d15fc');
const content = original + '\n' + trecho + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-diagnostico-app',
  area: 'professor', module: 'painel', version: '1.0.0', title: 'Diagnóstico do app com pausa e anotações (temporário)',
  notes: 'Só mede. Substitui o cartão do diagnóstico no fim da tela Mais. Agora mede o app do professor em todas as telas (tempo para abrir, ' +
    'toques lentos, travadas e erros), além da volta ao app. Tem botão Pausar/Retomar e um campo para anotar o que você precisa ou o que ' +
    'aconteceu; a anotação guarda os últimos passos. Tudo fica só no aparelho até tocar em Copiar relatório. Não lê nomes de alunos nem ' +
    'muda dados, alarmes, descansos, cronômetros, notificações, fichas ou Firebase. Só o bloco ap-more-organization muda. ' +
    'Desinstalar devolve o diagnóstico anterior.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app: ' + patch.notes.length);
const nome = 'AgendaPersonal-Professor-Diagnostico-App-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026, sobre o cartão do diagnóstico: "tem como botar um botão de pausa porque eu quero que poder pousar ou não tiver usando mas eu quero que esse aqui também avalie todo o meu programa quando precisar de alguma coisa eu digo aqui e faça e ele vai registrar".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026). Só preparo em PR de rascunho; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Continuação da correção professor-diagnostico-retorno: troca o trecho de medição no fim do bloco da tela Mais (o código da tela fica intacto). Mantém a medição da volta ao app e acrescenta, em todas as telas do professor, tempo de abertura (embrulho de showScreen que repassa argumentos, retorno e erros), toques lentos, travadas e erros de JavaScript; botão Pausar/Retomar; e um campo de anotação com os últimos passos. syncNativeAlarms e makeArea seguem só cronometradas: nenhum alarme, descanso, cronômetro ou notificação é criado, alterado ou cancelado, e a ficha enviada aos alunos é a mesma. Guarda números, nomes de telas e funções e o texto escrito pelo Tiago na chave ap-diag-app-v1 (mais a já existente ap-diag-retorno-v2), fora do banco e dos backups. Não toca em Firebase, dados de alunos nem financeiro.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
