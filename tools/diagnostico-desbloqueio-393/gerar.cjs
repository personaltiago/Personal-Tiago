'use strict';
// Gera a correção por área "professor-diagnostico-retorno" (agenda-patch/2, área professor, módulo painel) sobre a REFERÊNCIA do
// manifesto. Muda só ap-more-organization em professor.html (o bloco da tela "Mais"): o conteúdo dele na referência fica intacto, no
// início, e tools/diagnostico-desbloqueio-393/trecho.js entra depois. O trecho SÓ MEDE o que o app faz ao voltar à tela: tempo próprio
// de refreshAgendaState, renderAll, syncNativeAlarms, updateClock e APStudentModel.makeArea (publicação das fichas, com e sem a correção
// C em ação), travadas com a etapa que rodava em cada uma, intervalo entre quadros e hora das chamadas de alarmes. Mostra tudo num cartão
// no fim da tela "Mais". Não altera nenhum comportamento: os embrulhos repassam argumentos, retorno e erros.
// Substitui o rascunho #345 (feito sobre a 389, sem medir a publicação nem a correção C); usa id e chave próprios para não se confundir.
// Uso: node tools/diagnostico-desbloqueio-393/gerar.cjs            → grava o .agenda.json na raiz e a autorização
//      node tools/diagnostico-desbloqueio-393/gerar.cjs --conferir → confere que o arquivo da raiz é o gerado (não grava nada)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);

const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo precisa ser refeito (e a autorização junto), nunca em silêncio.
assert.equal(ref.id, 'pacote-1-12-390-historico-de-cinco-instalacoes');
assert.equal(ref.impressao, '4f543727aa8984e6f27f4ed8478c6fefaac154ce5048e9d828b66743693a2406');
const base = L.referenciaEfetiva(m);
assert.equal(`${base.version}/${base.sequence}`, '1.12.390/496');

const page = 'professor.html', id = 'ap-more-organization';
const trecho = fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8').trim();
assert(!/<\/script/i.test(trecho));
const html = base.files[page], b = L.blocos(html).get(id);
assert.equal(b.vezes, 1, id + ' precisa existir uma única vez');
// Nenhuma correção instalada no aparelho (A, B e C da 1.12.393) muda este bloco: o "antes" vale sobre a 390 e sobre a 393.
assert.equal(b.hash, '445aea0e7b0672c7d58932dd5b28f8f4b5ff350cb38b31c3a3d81d69927d15fc');
const content = html.slice(b.inicio, b.fim) + '\n' + trecho + '\n';
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'professor-diagnostico-retorno',
  area: 'professor', module: 'painel', version: '1.0.0', title: 'Diagnóstico da volta ao app (temporário)',
  notes: 'Só mede. Ao desbloquear, anota por 4 s o tempo de atualizar os dados, desenhar as telas, reagendar os alarmes e montar ' +
    'as fichas dos alunos online; se o treino presencial estava aberto (quando a correção Foco no treino age); as travadas e a etapa de ' +
    'cada uma. Resultado num cartão no fim da tela Mais (Copiar relatório, Apagar medições). Guarda só números na chave ap-diag-retorno-v2, ' +
    'fora do banco e dos backups. Não muda dados, telas, alarmes, descansos, cronômetros, notificações, envio das fichas nem Firebase. ' +
    'Só o bloco ap-more-organization muda (o código atual fica igual). Para sair, desinstale esta correção.',
  // O app recusa notas com mais de 700 caracteres.
  changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais para o app');
const nome = 'AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);

if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz: rode sem argumento e confira o diff');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  const aut = {base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 21/12/2026: com a 1.12.393 instalada (390 + correções A, B e C), "Aparelho tá a mesma coisa": a travadinha ao voltar ao treino presencial do aluno depois de bloquear e desbloquear continua. Pediu "Pode fazer a correção de diagnóstico em rascunho" para medir no aparelho cada etapa da volta (redesenho, alarmes, publicação das fichas), se a correção C entrou em ação e as travadas.',
    aprovado_por: 'Pedido de desenvolvimento do Tiago (21/12/2026). Só preparo em PR de rascunho; mesclagem, assinatura, publicação e instalação aguardam aprovação dele.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after,
      motivo: 'Acrescenta ao fim do bloco da tela Mais (código atual intacto) um trecho de medição: embrulha refreshAgendaState, renderAll, syncNativeAlarms, updateClock e APStudentModel.makeArea (por fora da correção C, sem mudar argumentos, retorno nem erros), observa travadas (longtask) e quadros da tela e mostra um cartão com o relatório. syncNativeAlarms e makeArea são só cronometradas: nenhum alarme, descanso, cronômetro ou notificação é criado, alterado ou cancelado, e a ficha enviada aos alunos é a mesma. Lê a versão instalada (getUpdateStatus) só ao copiar o relatório. Grava apenas números e nomes de telas na chave separada ap-diag-retorno-v2 (não é o banco, não entra nos backups). Não toca em Firebase, dados de alunos nem financeiro.'})),
    remocoes: [], reversoes: []};
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify(aut, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), bytes.length, 'bytes');
}
