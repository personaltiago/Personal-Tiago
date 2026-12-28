'use strict';
// Gera o pacote completo 1.12.414/520 (sem assinatura): a REFERÊNCIA 1.12.413/519 com a roupa em todas as poses do cartão e os óculos da capivara
// refeitos pela referência do Tiago. É pacote completo porque os moldes moram em cadastro.html, no bloco do motor do pet, e porque o site dos alunos só
// publica pacote completo. Mudam três blocos: ap-student-mascot-model e ap-pet-jogo (index.html) e ap-pet-jogo-runtime (cadastro.html).
// Uso: node tools/gerar-414.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), paginas = require('./pets-3d/app/paginas.cjs');
const VERSAO = '1.12.414', SEQUENCIA = 520, NOME = 'AgendaPersonal-1.12.414-Pet-Roupa-Nas-Poses-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.413-Pet-3D-Para-Revisar.agenda.json', versao_efetiva: '1.12.413', sequencia_efetiva: 519};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'index.html|ap-student-mascot-model': 'Sai só a frase "A roupa aparece na pose original e ao brincar.", que deixou de ser verdade. Nenhum item, preço, fase, pose, pelagem, compra ou dado do pet muda.',
  'index.html|ap-pet-jogo': 'O cartão da tela inicial e a janela do pet vestem a roupa em qualquer pose, com o molde daquela ilustração; antes, só na original. No carinho e no toque, o lobo e o gato sentados trocam de ilustração por instantes, e a roupa troca junto, no mesmo tempo e com o mesmo balanço. O balão deixa de descer sobre o chapéu depois de um carinho. Vestir uma peça dentro do jogo deixa de trocar a pose escolhida pela original. A camada de roupa guardada no aparelho é refeita uma vez.',
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos). Entram os moldes de 31 ilustrações em todas as pelagens (166 no total): as 19 das outras poses e as 12 do carinho e da pata erguida do lobo e do gato sentados. Entra também a meia que acompanha cada pé. Os dois óculos da capivara têm figura nova em cada um dos 12 desenhos dela, feita pelas imagens de referência do Tiago, e o rosto medido nas 60 combinações de desenho e pelagem; a haste entra por baixo da faixa, e a faixa da adulta sobe em arco. O jogo em 3D e a roupa do lobo e do gato na pose original saem iguais (conferido no teste).'
};
const novas = paginas(), files = {...base.files}, alteracoes = [];
for (const p of L.PAGINAS) {
  const antes = L.blocos(base.files[p]), depois = L.blocos(novas[p]);
  for (const id of new Set([...antes.keys(), ...depois.keys()])) { const a = antes.get(id)?.hash || null, d = depois.get(id)?.hash || null; if (a !== d) { const motivo = MOTIVOS[p + '|' + id]; assert(motivo, `bloco fora do combinado: ${p} ${id}`); alteracoes.push({pagina: p, id, antes: a, depois: d, motivo}); } }
  files[p] = novas[p];
}
for (const p of ['professor.html', 'avaliacoes.html']) assert.equal(files[p], base.files[p]);
assert.equal(alteracoes.length, Object.keys(MOTIVOS).length);
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Roupa do pet em todas as poses:\n' +
    '• Sentado, deitado ou espreguiçando, o pet agora aparece vestido na tela inicial, com todas as roupas da loja e na cor que você escolheu.\n' +
    '• No carinho e no toque, a roupa acompanha o movimento.\n' +
    '• Vestir uma peça não troca mais a pose escolhida.\n' +
    '• Os óculos da capivara foram refeitos e encaixam no rosto dela em todas as fases e poses.\n' +
    'Moedas, compras, poses e preços não mudam.',
  update: {category: 'general', title: 'Roupa do pet em todas as poses', summary: 'Sentado, deitado ou espreguiçando, o pet aparece vestido. Óculos da capivara refeitos para encaixar no rosto.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
assert(Buffer.byteLength(json) + 2048 < 24 * 1024 * 1024, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam'); // 2 KB para a assinatura
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 26/12/2026, com quatro imagens do aplicativo: "Olha ficou muito bom o único problema é na capivara adulta o óculos não encaixa direito na cara dela você só tem que ajustar isso e as outras poses deles não tá funcionando não tá ficando com roupinha também aí tem que analisar isso aí colocar as roupinhas fazer as pose com roupinha". Depois, com três imagens de referência (28/12/2026): "Continuando da onde você parou essa aqui é uma referência para o óculos da capivara".',
      aprovado_por: 'Tiago pediu a mudança em 26/12/2026 e mandou a referência dos óculos em 28/12/2026. O pacote é para revisar: falta o aval visual dele. Mesclar, assinar, instalar e publicar para os alunos continuam dependendo dele.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): este é o pedido. As ilustrações não mudam; a roupa é uma camada por cima. As ilustrações do carinho e do toque continuam sendo escolhidas e animadas pelo aplicativo; só a roupa delas é nova. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro.',
      gerador: 'tools/gerar-414.cjs sobre a referência 1.12.413/519',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
