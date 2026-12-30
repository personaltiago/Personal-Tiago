'use strict';
// Gera o pacote completo 1.12.422/528 (sem assinatura): a REFERÊNCIA 1.12.421/527 com dois blocos novos de estilo em index.html.
// ap-cores-claras-legiveis-css só muda a cor de letras: nos botões pintados com a cor do aluno e, no tema claro, nos textos escritos nela.
// ap-personalizacao-css destrava a rolagem da Personalização e acerta as cores dela. Os dois vão juntos a pedido do Tiago ("manda as duas juntos"). Pacote completo porque o site dos alunos só publica pacote completo.
// Uso: node tools/gerar-422.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.422', SEQUENCIA = 528, NOME = 'AgendaPersonal-1.12.422-Letras-E-Personalizacao-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.421-Tema-Claro-Legivel-E-Sem-Fotos-Antigas-Para-Revisar.agenda.json', versao_efetiva: '1.12.421', sequencia_efetiva: 527};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const PAGINA = 'index.html', html = base.files[PAGINA], ID = 'ap-cores-claras-legiveis-css', FIM = '</body></html>', estilo = fs.readFileSync(path.join(__dirname, 'cores-claras-422/estilo.css'), 'utf8');
const ID2 = 'ap-personalizacao-css', estilo2 = fs.readFileSync(path.join(__dirname, 'personalizacao-422/estilo.css'), 'utf8'); assert(!html.includes(ID2) && !/<\/style/i.test(estilo2));
assert(html.trimEnd().endsWith(FIM) && !html.includes(ID)); assert(!/<\/style/i.test(estilo));
const regras = [...estilo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@supports[^{]*\{/, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]; assert(regras.length >= 15);
for (const [, , corpo] of regras) assert(/^(?:color|fill):oklch\([^;]*\)(?:!important)?$/.test(corpo), 'só a cor da letra: ' + corpo);
const regras2 = [...estilo2.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@supports[^{]*\{/, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]; assert(regras2.length >= 9);
for (const [, sel, corpo] of regras2) if (sel.trim() !== 'html body') { assert(sel.split(',').every(x => /^\s*body\[data-view=aluno\] #genderNext\.customize/.test(x)), 'só a Personalização: ' + sel); assert(corpo.split(';').every(x => /^(?:color|background|border-top-color):/.test(x)), 'só cor: ' + corpo); }
const i = html.lastIndexOf(FIM), novo = html.slice(0, i) + `<style id="${ID}">` + estilo + `</style><style id="${ID2}">` + estilo2 + '</style>' + html.slice(i), files = {...base.files, [PAGINA]: novo};
const A = L.blocos(html), B = L.blocos(novo); for (const [id, a] of A) if (id !== L.FORA) assert.equal(B.get(id).hash, a.hash, 'bloco fora do combinado: ' + id); assert.equal(B.size, A.size + 2);
const alteracoes = [{pagina: PAGINA, id: ID, antes: null, depois: B.get(ID).hash, motivo: 'Bloco novo, só com a cor de letras e do triângulo do ícone Vídeo. Letra branca sobre amarelo, laranja, verde ou ciano tinha contraste de 1,4 a 2,2: nesses botões passa a ser escura. No tema claro, textos escritos na cor do aluno ficam num tom mais fechado da mesma cor. No botão do descanso e no cronômetro das séries por tempo muda só a cor da letra; funcionamento, som e aviso não são tocados.'},
  {pagina: PAGINA, id: ID2, antes: null, depois: B.get(ID2).hash, motivo: 'Bloco novo. A Personalização e, em celular pequeno, a entrada não rolavam com o dedo: o body era uma caixa de rolagem que prendia o gesto. No tema claro a Personalização ficava com fundo e menu escuros e o título escuro por cima. Não muda opções, textos nem o que cada toque faz.'},
  {pagina: PAGINA, id: L.FORA, antes: A.get(L.FORA).hash, depois: B.get(L.FORA).hash, motivo: 'Só as marcas dos dois blocos novos, por último no documento. Sem os blocos, a página é idêntica, byte a byte, à da 1.12.421.'}];
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Personalização destravada e letras legíveis:\n' +
    '• A tela Personalização agora sobe e desce com o dedo.\n' +
    '• No tema claro, a Personalização ficou clara por inteiro e o título aparece.\n' +
    '• Nos temas amarelo, laranja, verde e ciano, a letra dos botões agora é escura e dá para ler.\n' +
    '• No tema claro, os textos coloridos ficaram num tom mais forte.\n' +
    '• Os treinos e o descanso funcionam do mesmo jeito.',
  update: {category: 'general', title: 'Personalização destravada e letras legíveis', summary: 'A tela Personalização agora sobe e desce com o dedo e ficou clara por inteiro no tema claro. Nos temas amarelo, laranja, verde e ciano, a letra dos botões agora é escura e dá para ler. No tema claro, os textos coloridos ficaram num tom mais forte.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 30/12/2026: "pode seguir para outro próximo BO para ser arrumado". O item foi proposto a ele com a condição de não haver iPhone para o outro teste ("as letras brancas que quase somem nos botões de quem usa tema amarelo ou ciano. Esse eu preparo sozinho e te mostro o antes e depois"), e ele respondeu que não tem iPhone agora. Tiago, 30/12/2026, sobre a Personalização: "não tem como abaixar tá travado", "essa tela ela tinha que ter movimento para baixo para cima", "arruma esse que eu tô mandando agora e na hora de mandar atualização manda as duas juntos".',
      aprovado_por: 'O Tiago pediu para mandar as duas correções juntas, mas ainda não viu o resultado da Personalização nem aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, Financeiro nem mascotes; no botão do descanso e no cronômetro das séries por tempo muda só a cor da letra. O botão "Quero meu pet" ficou de fora por ser do mascote.',
      gerador: 'tools/gerar-422.cjs sobre a referência 1.12.421/527',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
