'use strict';
// Gera o pacote completo 1.12.411/517 (sem assinatura): a REFERÊNCIA 1.12.410/516 com a sincronização sem travar e a etiqueta das próximas
// aulas inteira (tools/sincronizacao-sem-travar/aplicar.cjs). É pacote completo porque ap-teacher-sync-core e panel-reference-layout não
// pertencem a nenhuma área do UpdateAreaPatch: o app recusaria uma correção por área. Só professor.html muda, e só nesses dois blocos.
// Uso: node tools/gerar-411.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {BLOCOS} = require('./sincronizacao-sem-travar/aplicar.cjs');
const NOME = 'AgendaPersonal-1.12.411-Sincronizacao-Sem-Travar-Para-Revisar.agenda.json', PAGINA = 'professor.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json', versao_efetiva: '1.12.410', sequencia_efetiva: 516};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'ap-teacher-sync-core': 'Item "Marcar pago" e telas iguais: 16 ações gravavam sem avisar a sincronização e só iam para a conta na consulta de 30 s; agora a própria gravação avisa. Quem salva e sai do aplicativo em seguida também é atendido (antes a mudança esperava ele voltar), e mudanças seguidas vão juntas, no máximo um envio a cada 15 s, para conter o volume enviado (item 5, só em parte: cada envio continua levando a agenda inteira). Itens 2 e 6 da auditoria: o mesmo vencimento pago em dois aparelhos sem internet fica com um pagamento valendo e o outro guardado como substituído; um envio que a conta aceitou sem o aparelho ficar sabendo é reconhecido na volta. No mesmo bloco: o que é salvo com o treino aberto vai para a conta; campos que o aplicativo preenche sozinho não pedem mais escolha; a janela de escolha diz de quem é, o que mudou e os dois valores, e um aviso conta que a sincronização parou.',
  'panel-reference-layout': 'Item 7 da auditoria: a etiqueta Presencial/Online das próximas aulas era cortada no Painel (tema Metal 3D TL; com nome comprido, também no Roxo Deep TL). A linha passa a encolher e a quebrar.'
};
let html = base.files[PAGINA]; const alteracoes = [];
for (const [id, f] of Object.entries(BLOCOS)) {
  const b = L.blocos(html).get(id), antes = html.slice(b.inicio, b.fim), depois = f(antes);
  html = html.slice(0, b.inicio) + depois + html.slice(b.fim);
  alteracoes.push({pagina: PAGINA, id, antes: L.sha256(antes), depois: L.sha256(depois), motivo: MOTIVOS[id]});
}
const pacote = {...base, version: '1.12.411', sequence: 517,
  notes: 'Sincronização da agenda do professor:\n' +
    '• O que você salva começa a ir para a conta em cerca de 1 segundo. Aula nova ou editada, WhatsApp, tipo e local do aluno, Marcar pago, Pix, atraso e horários esperavam até 30 segundos.\n' +
    '• Se você salvar e sair do aplicativo em seguida, a mudança vai mesmo assim. Antes ela esperava você voltar.\n' +
    '• Várias mudanças seguidas vão juntas, no máximo um envio a cada 15 segundos, para não gastar internet à toa.\n' +
    '• Com um treino aberto, o que você salva também vai para a conta.\n' +
    '• A mesma mensalidade paga em dois aparelhos sem internet fica com um pagamento valendo. O outro continua no histórico, como substituído.\n' +
    '• Se o aplicativo fechar no meio de um envio, ele reconhece depois o que já tinha enviado.\n' +
    '• Quando for preciso escolher entre dois aparelhos, aparece um aviso, e a janela mostra de quem é, o que mudou e os dois valores.\n' +
    'Painel:\n• A etiqueta Presencial ou Online das próximas aulas não é mais cortada.\n' +
    'O aplicativo dos alunos não muda.',
  update: {category: 'general', title: 'Sincronização sem travar', summary: 'O que você salva vai para a conta na hora, e a etiqueta das próximas aulas aparece inteira.'},
  files: {...base.files, [PAGINA]: html}};
for (const p of L.PAGINAS) if (p !== PAGINA) assert.equal(pacote.files[p], base.files[p]);
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    fs.writeFileSync(alvo, json);
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização');
    fs.writeFileSync(path.join(L.RAIZ, 'equipe/canonico/alteracoes-autorizadas/1.12.411.json'), JSON.stringify({versao: '1.12.411', sequencia: 517, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 23/12/2026, depois da auditoria do mesmo dia: "nós tem que resolver tudo todos os bo que tá dando". Antes, no mesmo dia: "Pode preparar a correção do Marcar pago e abrir o PR".',
      aprovado_por: 'Pedido de correção em rascunho. Mesclar, assinar e instalar dependem de aprovação do Tiago.',
      observacao: 'Mexe no Financeiro num ponto: o mesmo vencimento, com o mesmo valor, pago nos dois aparelhos fica com um pagamento valendo e o outro marcado como substituído (nada é apagado). É o item 2 da auditoria e precisa da aprovação expressa do Tiago; para tirar só isso, basta tirar PAGAMENTO de BLOCOS em tools/sincronizacao-sem-travar/aplicar.cjs e gerar de novo. As duas partes (sincronização e etiqueta) vão juntas porque nenhum dos dois blocos cabe em correção por área: separadas, seriam dois pacotes de 22 MB, duas assinaturas e duas instalações. Substitui a correção por área do #375 ("Marcar pago"), que não deve ser mesclada junto.',
      gerador: 'tools/gerar-411.cjs sobre a referência 1.12.410/516',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
