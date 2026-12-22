'use strict';
// Gera a correção por área "professor-icones-sem-releitura" (agenda-patch/2, área professor, módulo aparencia) sobre a REFERÊNCIA do
// manifesto (1.12.403/509). O defeito está em data-agenda-deep-icons, um <script> sem id, que o UpdateAreaPatch não consegue trocar; por
// isso a correção entra no fim de ap-teacher-appearance (código atual intacto, inclusive o "volta sem repetição") e age na única pergunta
// que o decorador faz ao navegador. Ver trecho.js.
// Uso: node tools/icones-sem-releitura/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/icones-sem-releitura/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'complemento-professor-lembrete-troca-treino');
assert.equal(ref.impressao, '7efbe8d6963bdf64bb552d1f6b7071a633b60ff478b71b84c9bef1b9e5fcb9bc');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.403/509');

const page = 'professor.html', id = 'ap-teacher-appearance';
const trecho = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8').trim();
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
assert.equal(b.hash, '9140e4b17aa4d74b36ef55538bcf0b72e109a6fedc50d28de7979b8253be4771');
// A correção depende de o decorador ser o único a chamar getClientRects num <svg> e de ele começar só depois deste bloco.
assert.equal(html.split('svg.getClientRects()').length, 2, 'o decorador mudou: reveja a correção');
const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-icones-sem-releitura',
  area: 'professor', module: 'aparencia', version: '1.0.0', title: 'Ícones sem travar a tela',
  notes: 'No acabamento fosco dos ícones e no tema Deep, cada tela aberta e cada volta ao app recalculavam a página inteira uma vez por ' +
    'ícone. Agora a página é lida uma vez só, antes de desenhar os ícones. O visual não muda. Não grava nada e não muda dados, telas, ' +
    'alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ap-teacher-appearance muda (o código atual fica igual). ' +
    'Para sair, desinstale.',
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app');
const nome = 'AgendaPersonal-Professor-Icones-Sem-Travar-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 22/12/2026, com o relatório do diagnóstico v3 (1.12.400/506) colado no chat: "tô tendo uns problemas com travamento [...] o meu APK tá travando muito e cada vez que eu coloco uma pessoa mais [...] travar agarrar mais ainda".',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (22/12/2026). Só preparo em branch; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Só acréscimo no fim do bloco (código atual intacto): SVGSVGElement.getClientRects lê de uma vez a visibilidade de todos os ícones ainda não decorados e reaproveita essa leitura só na mesma execução. Tira um recálculo da página por ícone do decorador data-agenda-deep-icons, que não tem id e não pode ser trocado por correção de área. O desenho final dos ícones é o mesmo. Não grava nada; não toca em alarmes, descanso, cronômetros, notificações, Firebase, dados de alunos nem financeiro.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
