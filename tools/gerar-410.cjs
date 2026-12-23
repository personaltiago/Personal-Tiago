'use strict';
// Gera o pacote completo 1.12.410/516 (sem assinatura): a REFERÊNCIA (1.12.402 + correções = 1.12.409/515) com a sincronização leve do
// professor (tools/sincronizacao-leve/aplicar.cjs). É pacote completo porque os dois blocos da sincronização não pertencem a nenhuma
// área do UpdateAreaPatch: o app recusaria uma correção por área. Só professor.html muda, e só nesses dois blocos.
// Uso: node tools/gerar-410.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {BLOCOS} = require('./sincronizacao-leve/aplicar.cjs');
const NOME = 'AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json', PAGINA = 'professor.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json', versao_efetiva: '1.12.409', sequencia_efetiva: 515};
const M = {...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}};
const base = L.referenciaEfetiva(M);
assert(!base.agendaSignature);
const MOTIVOS = {
  'ap-servidor-firebase': 'Responder "não mudou" sem ler a agenda quando a conta continua na cópia que o aparelho já tem; guardar em memória a revisão lida ou enviada; não receber de volta as partes que acabou de enviar. Corrige o filtro de excluídos, que carimbava a hora de cada consulta nos pagamentos guardados do aluno excluído: a exclusão desse aluno não terminava, aparecia um conflito falso e o outro aparelho sincronizava sem parar.',
  'ap-teacher-sync-core': 'Dizer à conta qual cópia o aparelho já tem e não baixar nem comparar quando nada mudou; comparar sem montar os textos inteiros. Corrige a ordem da leitura do aparelho: um registro salvo no instante da sincronização podia ser desfeito. Corrige a base guardada quando algo é salvo durante o envio: o que tinha vindo de outro aparelho era apagado da conta e de todos os aparelhos, sem conflito e sem aviso (já existia na 1.12.409). A reunião das alterações e a regra dos conflitos são as mesmas.'
};
let html = base.files[PAGINA]; const alteracoes = [];
for (const [id, f] of Object.entries(BLOCOS)) {
  const b = L.blocos(html).get(id), antes = html.slice(b.inicio, b.fim), depois = f(antes);
  html = html.slice(0, b.inicio) + depois + html.slice(b.fim);
  alteracoes.push({pagina: PAGINA, id, antes: L.sha256(antes), depois: L.sha256(depois), motivo: MOTIVOS[id]});
}
const pacote = {...base, version: '1.12.410', sequence: 516,
  notes: 'Sincronização da agenda do professor:\n• O aplicativo pergunta primeiro se algo mudou na conta e só então baixa a agenda. Antes baixava e comparava tudo a cada 30 segundos.\n' +
    'Correções:\n• Excluir um aluno que tinha pagamento registrado podia não terminar e mostrar uma diferença que não existia.\n' +
    '• O que era salvo bem no instante da sincronização podia ser desfeito.\n' +
    '• Com dois aparelhos (ou o aplicativo do treino presencial), se algo era salvo durante o envio, o que tinha vindo do outro podia ser apagado de todos, sem aviso.\n' +
    'O aplicativo dos alunos não muda.',
  update: {category: 'general', title: 'Sincronização mais leve', summary: 'Só baixa a agenda da conta quando algo mudou.'},
  files: {...base.files, [PAGINA]: html}};
for (const p of L.PAGINAS) if (p !== PAGINA) assert.equal(pacote.files[p], base.files[p]);
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    fs.writeFileSync(alvo, json);
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização');
    fs.writeFileSync(path.join(L.RAIZ, 'equipe/canonico/alteracoes-autorizadas/1.12.410.json'), JSON.stringify({versao: '1.12.410', sequencia: 516, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 22/12/2026: "pode mesclar o 367 e começar a correção da sincronização". No mesmo dia: "Antes de eu aprovar o #370, inclua no mesmo pacote a correção de um terceiro defeito."',
      aprovado_por: 'Pedido de correção em rascunho (etapa 1: parar de baixar e comparar à toa). Mesclar, assinar e instalar dependem de aprovação do Tiago.',
      observacao: 'Três defeitos citados nos motivos. Os dois primeiros (exclusão de aluno com pagamento registrado e registro salvo no instante da sincronização) foram achados nos testes desta correção, nos mesmos dois blocos; o Tiago ainda não os aprovou um a um. O terceiro (algo salvo durante o envio apagava o que tinha vindo de outro aparelho) já existia na 1.12.409 e entrou a pedido dele, com a troca que ele mandou. index.html e cadastro.html têm outra cópia da ponte, que não atende a agenda do professor: ficam como estão, para o site dos alunos não mudar.',
      gerador: 'tools/gerar-410.cjs sobre a referência 1.12.409/515',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
