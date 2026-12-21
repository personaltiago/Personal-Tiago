'use strict';
// Gera a correção por área "professor-diagnostico-desbloqueio" (agenda-patch/2, área professor, módulo painel) sobre a REFERÊNCIA do
// manifesto. Muda só ap-more-organization em professor.html (o bloco da tela "Mais"): o conteúdo dele na referência fica intacto, no
// início, e tools/diagnostico-desbloqueio/trecho.js entra depois. O trecho SÓ MEDE quanto tempo o app leva ao voltar à tela
// (refreshAgendaState, renderAll, syncNativeAlarms, updateClock e travadas do navegador) e mostra o resultado num cartão no fim da tela
// "Mais", com copiar relatório e apagar medições. Não altera nenhum comportamento: os embrulhos repassam argumentos, retorno e erros.
// Uso: node tools/diagnostico-desbloqueio/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/diagnostico-desbloqueio/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'pacote-1-12-389-retomada-do-painel-e-historico-de-atualizacoes');
assert.equal(ref.impressao, '4cfa79a32e8ccc0e044a35d800ba1f095bcc2eeea77539deb1dba624a6763528');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.389/495');

const page = 'professor.html', id = 'ap-more-organization';
const trecho = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8').trim();
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-diagnostico-desbloqueio',
  area: 'professor', module: 'painel', version: '1.0.0', title: 'Diagnóstico do desbloqueio (temporário)',
  notes: 'Só mede. Ao bloquear e desbloquear o aparelho, anota quanto tempo o app leva para atualizar os dados, desenhar as telas e ' +
    'reagendar os alarmes, e quanto tempo a tela ficou travada. Mostra o resultado num cartão no fim da tela Mais, com "Copiar relatório" ' +
    'e "Apagar medições". Guarda só números na chave ap-diag-desbloqueio-v1: sem nomes, sem dados de aluno, fora do banco e dos backups. ' +
    'Não muda dados, telas, alarmes, descansos, cronômetros, notificações nem Firebase. Só o bloco ap-more-organization muda: o código ' +
    'atual fica igual e o trecho novo entra no fim. Para sair, desinstale esta correção.',
  changes};
const nome = 'AgendaPersonal-Professor-Diagnostico-Desbloqueio-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: "Tá travando muito, ficou lento quando eu bloqueio e desbloqueio, só no do professor (APK)". Depois de a análise apontar o recarregamento do banco e dos alarmes a cada desbloqueio como suspeito, sem medição em aparelho, autorizou ("S") a correção só de diagnóstico: medir o tempo de carregar o banco, redesenhar as telas e reagendar os alarmes ao desbloquear.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026). Só preparo em PR de rascunho; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco da tela Mais (código atual intacto) um trecho de medição: embrulha refreshAgendaState, renderAll, syncNativeAlarms e updateClock sem mudar argumentos, retorno nem erros, observa travadas (longtask) e mostra um cartão com o relatório. syncNativeAlarms é só cronometrada (o pedido do Tiago cita reagendar os alarmes); nenhum alarme, descanso, cronômetro ou notificação é criado, alterado ou cancelado. Grava apenas números na chave separada ap-diag-desbloqueio-v1 (não é o banco, não entra nos backups). Não toca em Firebase, dados de alunos nem financeiro.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
