'use strict';
// Gera o pacote completo 1.12.415/521 (sem assinatura): a REFERÊNCIA 1.12.414/520 com as casinhas assentadas no gramado e o andar do pet corrigido
// (quadril, patas de trás e corrida), a canela à vista entre a manga e a meia e o X que fecha cada gaveta. É pacote completo porque o motor do pet mora em cadastro.html, e porque o site dos alunos só publica pacote completo.
// Muda um bloco só: ap-pet-jogo-runtime (cadastro.html).
// Uso: node tools/gerar-415.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), paginas = require('./pets-3d/app/paginas.cjs');
const VERSAO = '1.12.415', SEQUENCIA = 521, NOME = 'AgendaPersonal-1.12.415-Pet-Casinhas-E-Andar-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.414-Pet-Roupa-Nas-Poses-Para-Revisar.agenda.json', versao_efetiva: '1.12.414', sequencia_efetiva: 520};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos) do motor do pet. Casinhas compradas: assentam com o piso inteiro na grama, viradas para o meio do gramado, com a parede do lado à vista e a sombra no chão; no Quintal, em cima da pedra. O lugar onde o pet anda passa a começar à frente da fachada. Andar: o corpo vira em torno de um ponto perto das patas de trás, o quadril deixa de girar contra o peito e as patas de trás não se cruzam mais nas curvas. Correndo, os três trotam com o tronco firme: a garupa deixa de subir e empinar a cada passada. Roupas: a canela entre a manga e a meia volta a aparecer. Gavetas: um X no canto de cima fecha, e Comida, Brinquedos e Casinha ganham a linha com o nome. Corpos, pelagens, moldes do cartão, ambientes, preços e dados não mudam.'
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
  notes: 'Pet: casinhas no lugar e andar mais natural:\n' +
    '• As casinhas compradas agora ficam assentadas na grama, retas com o cenário, nos seis ambientes.\n' +
    '• Andando ou correndo, o pet mantém o corpo firme e as patas de trás no lugar.\n' +
    '• Com moletom e meias, a perna aparece inteira entre um e outro.\n' +
    '• Comida, brinquedos, roupas e casinhas agora têm um X para fechar.\n' +
    'Moedas, compras, roupas e preços não mudam.',
  update: {category: 'general', title: 'Casinhas no lugar e andar mais natural', summary: 'As casinhas do pet ficam assentadas na grama, ele anda e corre com o corpo firme, e as janelas do jogo têm um X para fechar.'},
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
      pedido: 'Tiago, 28/12/2026, com três capturas e um vídeo: "Então eu quero que você analise como essas casinhas tão ficando algumas delas tão torta algumas dessas flutuando encaixe do jeito que fique ali e faz sentido não que tá flutuando toda torta encaixa direito no cenário observe o jeito que o animalzinho tá andando olha a bunda dele tá toda doida tem que arrumar esse quadro". No mesmo dia, com uma captura marcada, ao testar esta versão: "Aonde eu fiz o recorte embaixo das placas não tem pato e aonde eu fiz o recorte ali naquele opção é para você colocar um x para quando a pessoa clicar no x e fechar essa opção de ser janela e o andar do animal tá muito estranho quando ele corre a bunda dele fica fazendo movimento tá muito estranho no traseiro dele também que entortando e levantando como se tivesse trocando". Depois, com duas capturas (Quintal e Luar): "Aprovado essa aqui que é o quintal aquela casa tá meio inclinada para frente também se ela tivesse inclinado para onde podia ser deixasse ela mais alinhadinho para ficar reta com quintal e essa aqui onde eu coloquei pisa as marquinhas quer dizer o que que ela pode um pouco mais para trás para ocupar menos espaço só fazer esses ajustes e o resto tá tudo aprovado".',
      aprovado_por: 'Tiago pediu a mudança em 28/12/2026. Aprovou o visual ("o resto tá tudo aprovado"), menos a casinha no Quintal e no Luar, ajustadas a pedido dele e para ele rever. Abrir PR, mesclar, assinar, instalar e publicar para os alunos continuam dependendo dele.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): estes são os pedidos. Os ajustes do segundo pedido (canela, X das gavetas e corrida) e do terceiro (casinha reta no Quintal e mais ao fundo no Luar) entram na mesma versão porque são a revisão dele sobre este rascunho, ainda não mesclado nem publicado, e moram no mesmo bloco. Casinhas e andar vão juntos porque ele pediu os dois na mesma mensagem, moram no mesmo bloco e dependem um do outro (o lugar da casinha define por onde o pet anda). As ilustrações dos ambientes não mudam. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro.',
      gerador: 'tools/gerar-415.cjs sobre a referência 1.12.414/520',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
