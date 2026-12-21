'use strict';
// Gera a correção por área "professor-volta-sem-repeticao" (agenda-patch/2, área professor, módulo aparencia) sobre a REFERÊNCIA do
// manifesto (1.12.394/500: 390 + ficha, áreas dos alunos, foco no treino e diagnóstico). Muda só ap-teacher-appearance em professor.html
// (bloco de aparência; nenhuma correção anterior o toca, e é o único bloco de JavaScript do professor sem dono que carrega por inteiro
// antes do fim da página): o código dele fica intacto, no início, e tools/volta-sem-repeticao/trecho.js entra depois. O trecho dispensa a
// segunda passada de refreshAgendaState que o desbloqueio dispara em seguida à primeira (ver o próprio trecho).
// Uso: node tools/volta-sem-repeticao/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/volta-sem-repeticao/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-diagnostico-retorno');
assert.equal(ref.impressao, '1e3cf1efa709bb92dc89268669242f99e27e2a7d749d4571fb775be55b390774');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.394/500');

const page = 'professor.html', id = 'ap-teacher-appearance';
const trecho = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8').trim();
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
// Nenhuma correção anterior muda este bloco: o "antes" é o da 1.12.390 até a 1.12.394.
assert.equal(b.hash, '6e51760833f1cc9f4be0e52b5e9abfaef92bcbb0437422b1a3a1b5dfa0166a66');
const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-volta-sem-repeticao',
  area: 'professor', module: 'aparencia', version: '1.0.0', title: 'Volta ao app sem repetição',
  notes: 'Ao desbloquear o aparelho, o app atualiza e redesenha tudo duas vezes seguidas, a segunda de 1 a 2,6 s depois da primeira ' +
    '(medido no relatório do diagnóstico). Esta correção dispensa a segunda quando a anterior terminou há menos de 5 s e nenhuma outra ' +
    'tela gravou dados no meio; qualquer outra atualização roda por inteiro. Não grava nada e não muda dados, telas, alarmes, descansos, ' +
    'cronômetros, notificações nem Firebase. Só o bloco ap-teacher-appearance muda (o código atual fica igual). Para sair, desinstale.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app');
const nome = 'AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: com o relatório do diagnóstico colado no chat (4 desbloqueios na tela de alunos com a ficha do dia aberta), o Claude propôs cortar o trabalho repetido a cada desbloqueio (atualizar 2x, desenhar 2x, alarmes 3x, ~300 ms) e o Tiago escolheu essa opção ("Pode fazer" → "Correção por área: cortar o trabalho repetido").',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026). Só preparo em PR de rascunho; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco de aparência (código atual intacto) um embrulho de refreshAgendaState que dispensa a segunda passada idêntica do desbloqueio (anterior há menos de 5 s, nenhum evento de armazenamento no meio, sem argumentos). A função original continua sendo chamada com os mesmos argumentos e devolve o mesmo; erro, chamada depois de 5 s, depois de gravação de outra tela ou com argumentos rodam por inteiro. Não grava nada, não toca em alarmes (syncNativeAlarms só deixa de ser chamado de dentro da passada dispensada; a chamada do app nativo no onResume continua), descanso, cronômetros, notificações, Firebase, dados de alunos nem financeiro.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
