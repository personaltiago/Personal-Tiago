'use strict';
// Gera o pacote completo 1.12.412/518 (sem assinatura): a REFERÊNCIA 1.12.411/517 com o pet jogável (tools/pet-jogavel/app/412/mudancas.cjs).
// É pacote completo porque nascem dois blocos (ap-pet-jogo em index.html e ap-pet-jogo-runtime em cadastro.html), que uma correção por área
// não cria, e porque o site dos alunos só publica pacote completo. avaliacoes.html não muda.
// As fontes desses dois blocos seguiram para o pet em 3D (1.12.413). O conteúdo que saiu nesta versão é lido do próprio pacote, já assinado e
// imutável (SHA-256 no manifesto); as fontes daquele dia estão no commit cafe7cc, em tools/pet-jogavel/.
// Uso: node tools/gerar-412.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {BLOCOS, NOVOS, novo} = require('./pet-jogavel/app/412/mudancas.cjs');
const VERSAO = '1.12.412', SEQUENCIA = 518, NOME = 'AgendaPersonal-1.12.412-Pet-Jogavel-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.411-Sincronizacao-Sem-Travar-Para-Revisar.agenda.json', versao_efetiva: '1.12.411', sequencia_efetiva: 517};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const FORA = 'Só a etiqueta de abertura e de fechamento do bloco novo desta página; nenhuma outra marcação mudou.';
const MOTIVOS = {
  'index.html|ap-student-mascot-css': 'Botão "Brincar" ao lado de "Casa", na cor do aplicativo; a etiqueta de fase e moedas cede espaço a ele. A roupa some enquanto a ilustração da mão ou da reação ocupa o lugar do desenho.',
  'index.html|ap-student-mascot-model': 'Itens novos da loja: três comidas, três bolas, quatro peças de cabeça, óculos, três de pescoço; lugares de vestir rosto e pescoço. A bola de tênis, que custava 80, passa a ser de todos. Comprar e servir no mesmo toque vira uma linha no histórico. Moedas, XP, fases, cores, casas, poses e compras antigas não mudam; a versão anterior lê o dado novo sem erro.',
  'index.html|ap-student-mascot-art': 'Depois de desenhar o cartão, chama também o pet jogável (camada de roupa). O desenho do pet não muda.',
  'index.html|ap-teacher-mascot': 'Botão "Brincar" no cartão do professor, que abre o jogo por cima do painel, e a roupa sobre a ilustração.',
  'index.html|ap-student-mascot': 'Botão "Brincar" no cartão do aluno; a roupa aparece no cartão, na janela do pet e no aviso de treino concluído; a aba Loja diz onde ficam roupas, comida e brinquedos.',
  'professor.html|ap-teacher-mascot-card-css': 'As mesmas regras do botão "Brincar" para o cartão do painel, no tamanho de texto escolhido pelo professor.',
  'index.html|ap-pet-jogo': 'Bloco novo. Liga o jogo ao aplicativo: abre, guarda a fome e a alegria no aparelho, compra e veste pelas regras do ap-student-mascot-model, prepara a camada de roupa do cartão. O motor só é carregado ao tocar em "Brincar" ou quando o pet tem roupa.',
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco novo, inerte (dados comprimidos, no mesmo formato das ilustrações que já moram nesta página): motor do jogo, 48 esqueletos e figuras de comida e acessórios.'
};
const pronto = L.lerJson(path.join(L.RAIZ, NOME)), saiu = (pagina, id) => { const p = pronto.files[pagina], b = L.blocos(p).get(id); return p.slice(b.inicio, b.fim); };
const files = {...base.files}, alteracoes = [], tocadas = new Set(), foraAntes = {};
for (const p of L.PAGINAS) foraAntes[p] = L.blocos(files[p]).get(L.FORA).hash;
for (const [pagina, lista] of Object.entries(BLOCOS)) for (const [id, f] of Object.entries(lista)) {
  const b = L.blocos(files[pagina]).get(id); assert(b && b.vezes === 1, pagina + ' ' + id); const antes = files[pagina].slice(b.inicio, b.fim), depois = f(antes);
  files[pagina] = files[pagina].slice(0, b.inicio) + depois + files[pagina].slice(b.fim); tocadas.add(pagina);
  alteracoes.push({pagina, id, antes: L.sha256(antes), depois: L.sha256(depois), motivo: MOTIVOS[pagina + '|' + id]});
}
for (const [pagina, q] of Object.entries(NOVOS)) {
  assert(!L.blocos(files[pagina]).has(q.id), q.id + ' já existe'); const conteudo = saiu(pagina, q.id); files[pagina] = novo(files[pagina], q.abre, conteudo); tocadas.add(pagina);
  const b = L.blocos(files[pagina]).get(q.id); assert.equal(b.hash, L.sha256(conteudo));
  alteracoes.push({pagina, id: q.id, antes: null, depois: b.hash, motivo: MOTIVOS[pagina + '|' + q.id]}, {pagina, id: L.FORA, antes: foraAntes[pagina], depois: L.blocos(files[pagina]).get(L.FORA).hash, motivo: FORA});
}
for (const p of L.PAGINAS) { if (!tocadas.has(p)) assert.equal(files[p], base.files[p]); if (!NOVOS[p]) assert.equal(L.blocos(files[p]).get(L.FORA).hash, foraAntes[p]); }
assert(alteracoes.every(a => a.motivo));
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Pet:\n' +
    '• Botão Brincar no cartão do pet, no app do aluno e no do professor. O pet anda pelo cenário escolhido, vai até onde você toca, segue o dedo e reage ao carinho.\n' +
    '• Comida com as moedas dos treinos: frutas, melancia, peixe, coxa assada e tigela. A ração é grátis uma vez por dia.\n' +
    '• Roupas e acessórios: faixa, boné, gorro, laço, coroa, óculos, bandana, gravata, medalha, camiseta e moletom. Dá para provar antes de comprar, e a roupa aparece também no cartão da tela inicial.\n' +
    '• Bola de tênis para todos: arraste, solte e ele busca. Outras três bolas na loja.\n' +
    '• Descansar não pesa: o pet não adoece, não some e não perde nada.\n' +
    'As moedas continuam vindo só dos treinos completos. O que já foi comprado continua valendo.',
  update: {category: 'general', title: 'Brincar com o pet', summary: 'O pet anda pela tela, come, busca a bola e usa roupas compradas com as moedas dos treinos.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    fs.writeFileSync(alvo, json);
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização');
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 23/12/2026: "eu queria ver sobre os meus pets a área do pet [...] eu queria ver se a gente consegue melhorar aquela parte ficar tipo jogável dar o play que o bichinho não tava pela tela tem como colocar roupinha tipo de coisa dar comida para trocar os os pontos que a gente vai treinando por comida para alimentar ele acessórios cheio de coisa melhorar as interações".',
      aprovado_por: 'Tiago, 23/12/2026: "aprova o 386", para mesclar e assinar. Instalar e publicar para os alunos continuam dependendo dele.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): este é o pedido. As ilustrações da capivara, do gato e do lobo são as mesmas da 1.12.411, conferidas uma a uma no teste (148 desenhos). Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro. A fome, a alegria e a camada de roupa ficam só no aparelho; moedas, compras e roupa vestida seguem no mesmo dado do pet que já existia.',
      gerador: 'tools/gerar-412.cjs sobre a referência 1.12.411/517',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json));
}
