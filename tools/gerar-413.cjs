'use strict';
// Gera o pacote completo 1.12.413/519 (sem assinatura): a REFERÊNCIA 1.12.412/518 com o pet do jogo em 3D (tools/pets-3d/app/aplica.cjs).
// É pacote completo porque nasce um bloco (ap-pet-corpos em cadastro.html), que uma correção por área não cria, e porque o site dos alunos só
// publica pacote completo. Mudam só index.html (ap-pet-jogo) e cadastro.html; professor.html e avaliacoes.html saem iguais.
// Uso: node tools/gerar-413.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {aplica} = require('./pets-3d/app/aplica.cjs');
const VERSAO = '1.12.413', SEQUENCIA = 519, NOME = 'AgendaPersonal-1.12.413-Pet-3D-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json', versao_efetiva: '1.12.412', sequencia_efetiva: 518};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'index.html|ap-pet-jogo': 'Ao tocar em Brincar, o jogo abre com o corpo 3D do bicho na fase e na pelagem em que ele está, em vez da ilustração recortada. Sai o remendo que punha o filhote de capivara no corpo da adolescente: agora ele tem o dele. Moedas, compras, fome, alegria, roupa do cartão, botão voltar, troca de conta e painel do professor seguem pelo mesmo caminho de antes.',
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos). Entra o motor 3D (tools/pets-3d): corpos esculpidos, pelagens, roupas, comidas e brinquedos em 3D, os seis ambientes com a mesma arte, movimento próprio, bola que se segura e se joga com o dedo, e três chamados sem texto nos cantos da cena: abajur (aceso, anoitece e ele dorme; apagado, acorda e se espreguiça), setinha (ele senta e presta atenção) e círculo (ele segue o dedo). A camada de roupa do cartão da tela inicial é o mesmo código da 1.12.412, com o mesmo resultado (conferido peça por peça no teste).',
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
    '• Ao tocar em Brincar, o pet aparece em 3D, com corpo próprio como filhote, adolescente e adulto, e em todas as pelagens.\n' +
    '• Ele anda, corre, senta, deita, dorme e se espreguiça por conta própria. Toque no gramado para chamar e passe o dedo para fazer carinho.\n' +
    '• Nos cantos da cena: acenda o abajur e ele dorme; apague e ele acorda e se espreguiça. A setinha faz ele sentar e prestar atenção. Arraste o círculo e ele segue o seu dedo.\n' +
    '• Bola: segure com o dedo e jogue para qualquer lado; ele busca, morde e traz.\n' +
    '• Comidas, brinquedos e roupas da loja também em 3D. Em Roupas, arraste o dedo para girar o pet e ver a peça por todos os lados.\n' +
    'A pose escolhida continua na tela inicial. Moedas, preços, compras e fases não mudam.',
  update: {category: 'general', title: 'Pet em 3D', summary: 'Ao brincar, o pet aparece em 3D: anda, come, veste as roupas da loja e busca a bola que você jogar.'},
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
      pedido: 'Tiago, 24/12/2026, sobre o jogo da 1.12.412: "os animais às vezes faz os movimentos estranhos então eu quero que você analise bem [...] para fazer um 3D bom"; "pode montar a 1.12.413 com o pet em 3D"; sobre a primeira versão em 3D: "eu queria que da sua melhorada nos modelos 3D esses fios estão muito estranho [...] eu quero uns padrão dos modelos dos bonecos em 3D naquele padrão lá"; sobre a segunda, na demonstração: "ficou bom uns boneco ficou top [...] quando eles estiverem parado não tem necessidade dele ficarem mexendo as patas [...] aqueles ambientes que você fez estavam perfeitos não precisam mexer nele [...] eu seguisse para a bola no dia de jogar ela para um lado para o outro"; e, depois desses acertos: "Nossa ficou perfeito agora tem que começar o padrão né colocar as roupinha comida as outras coisas que tinha no outro". Em 25/12/2026, sobre os botões de sentar, dormir e seguir da demonstração: "pode deixar esses botões fora do aplicativo [...] vamos disfarçar [...] o sono para dormir coloca um abajurzinho no canto [...] e aí quando tirar o abajur para ele acordar ele vai acordar [...] aí fica uma animação [...] Na parte de sentar [...] como se fosse para ele prestar atenção [...] uma setinha para baixo num canto [...] e para seguir com o dedo [...] outro botãozinho em outro canto [...] tipo um círculozinho".',
      aprovado_por: 'Tiago, 24/12/2026, aprovou os corpos, o movimento, os ambientes e a bola na demonstração ("Nossa ficou perfeito") e pediu para completar com o que o jogo já tinha. O pacote é para revisar: a tela completa dentro do aplicativo ainda precisa do aval visual dele. Mesclar, assinar, instalar e publicar para os alunos continuam dependendo dele.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): este é o pedido. As ilustrações da capivara, do gato e do lobo são as mesmas da 1.12.412, conferidas uma a uma no teste (148 desenhos), e continuam no cartão com a pose escolhida; o corpo 3D só entra na tela de brincar. A arte dos seis ambientes é a do aplicativo, sem alteração. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro. Moedas, compras e roupa vestida seguem no mesmo dado do pet, sem campo novo; a qualidade de imagem em que o aparelho parou fica só no aparelho, junto da fome e da alegria. Abajur, setinha e círculo não gravam nada: ao sair e voltar, é dia e ele está acordado.',
      gerador: 'tools/gerar-413.cjs sobre a referência 1.12.412/518',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
