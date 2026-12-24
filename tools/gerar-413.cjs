'use strict';
// Gera o pacote completo 1.12.413/519 (sem assinatura): a REFERÊNCIA 1.12.412/518 com o pet do jogo em 3D (tools/pet-jogavel/app/aplica.cjs).
// É pacote completo porque nasce um bloco (ap-pet-corpos em cadastro.html), que uma correção por área não cria, e porque o site dos alunos só
// publica pacote completo. Mudam só index.html (ap-pet-jogo) e cadastro.html; professor.html e avaliacoes.html saem iguais.
// Uso: node tools/gerar-413.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {aplica} = require('./pet-jogavel/app/aplica.cjs');
const VERSAO = '1.12.413', SEQUENCIA = 519, NOME = 'AgendaPersonal-1.12.413-Pet-3D-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json', versao_efetiva: '1.12.412', sequencia_efetiva: 518};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'index.html|ap-pet-jogo': 'O jogo abre com o corpo 3D do bicho na fase em que ele está, em vez da ilustração recortada. Sai o remendo que punha o filhote de capivara no corpo da adolescente: agora ele tem o dele. Compras, comida, fome, alegria, roupa do cartão, botão voltar e troca de conta não mudam.',
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos). O motor passa a desenhar, mover, vestir e iluminar corpos 3D: o pet aponta para onde anda, vira em curva e mantém a forma no pulo. A camada de roupa do cartão da tela inicial sai igual à da 1.12.412 (conferida no teste).',
  'cadastro.html|ap-pet-corpos': 'Bloco novo, inerte (dados comprimidos, no mesmo formato das ilustrações que já moram nesta página): os nove corpos 3D, três bichos em três fases. O aplicativo só abre o que vai entrar em cena.',
  ['cadastro.html|' + L.FORA]: 'Só a etiqueta de abertura e de fechamento do bloco novo desta página; nenhuma outra marcação mudou.'
};
const {files, alteracoes} = aplica(base.files);
for (const p of L.PAGINAS) {
  const antes = L.blocos(base.files[p]), depois = L.blocos(files[p]), a = antes.get(L.FORA).hash, d = depois.get(L.FORA).hash; if (a !== d) alteracoes.push({pagina: p, id: L.FORA, antes: a, depois: d});
  for (const id of new Set([...antes.keys(), ...depois.keys()])) assert.equal(antes.get(id)?.hash !== depois.get(id)?.hash, alteracoes.some(q => q.pagina === p && q.id === id), p + ' ' + id); // nada além do que está na lista
}
for (const p of ['professor.html', 'avaliacoes.html']) assert.equal(files[p], base.files[p]);
for (const a of alteracoes) assert(a.motivo = MOTIVOS[a.pagina + '|' + a.id], a.id); assert.equal(alteracoes.length, Object.keys(MOTIVOS).length);
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Pet em 3D:\n' +
    '• Ao tocar em Brincar, o pet aparece em 3D, com frente, costas, lados e vista de cima. Ele aponta para onde anda e vira em curva.\n' +
    '• No pulo, na corrida e na virada o corpo mantém a forma, e a cabeça, o tamanho.\n' +
    '• Cada bicho tem corpo próprio como filhote, adolescente e adulto.\n' +
    '• Em Roupas, arraste o dedo para girar o pet e ver a peça por todos os lados.\n' +
    'A pose escolhida continua na tela inicial. Moedas, compras, roupas e fases não mudam.',
  update: {category: 'general', title: 'Pet em 3D', summary: 'Ao brincar, o pet aparece em 3D, de todos os ângulos, e mantém a forma ao andar, virar e pular.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
assert(Buffer.byteLength(json) + 2048 < 24 * 1024 * 1024, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam'); // 2 KB para a assinatura
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    fs.writeFileSync(alvo, json);
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização');
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 24/12/2026, sobre o jogo da 1.12.412: "os animais às vezes faz os movimentos estranhos então eu quero que você analise bem [...] para fazer um 3D bom entendeu o animal óleo de frente para mim tem hora que ele fica andando de lado então você tem que fazer os outros ângulos de frente lá por cima entendeu e quando ele for pular para ele perder o formato você tem sempre que tirar a medida do da cabeça". Depois de ver a prévia: "tá ficando muito bom" e "pode montar a 1.12.413 com o pet em 3D".',
      aprovado_por: 'Tiago, 24/12/2026: "pode montar a 1.12.413 com o pet em 3D", para revisar antes de assinar. Mesclar, assinar, instalar e publicar para os alunos continuam dependendo dele.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): este é o pedido. As ilustrações da capivara, do gato e do lobo são as mesmas da 1.12.412, conferidas uma a uma no teste (148 desenhos), e continuam no cartão com a pose escolhida; o corpo 3D só entra na tela de brincar. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro. Moedas, compras e roupa vestida seguem no mesmo dado do pet, sem campo novo.',
      gerador: 'tools/gerar-413.cjs sobre a referência 1.12.412/518',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
