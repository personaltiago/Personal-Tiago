'use strict';
// Gera o pacote completo 1.12.421/527 (sem assinatura): a REFERÊNCIA 1.12.420/526 sem as fotos antigas de academia, que já tinham sido trocadas pela capa do vídeo e pelos desenhos dos músculos, e com as letras do tema claro legíveis (bloco novo ap-tema-claro-legivel-css).
// Os dois juntos por decisão do Tiago (30/12/2026), para os alunos baixarem uma atualização só.
// É pacote completo porque as fotos ficam, na maior parte, fora dos blocos com id (scripts antigos) e porque o site dos alunos só publica pacote completo.
// Nenhuma função é apagada: cada foto vira o desenho de halter que o app já usa quando não há vídeo (ou nada, nos fundos em CSS).
// Uso: node tools/gerar-421.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.421', SEQUENCIA = 527, NOME = 'AgendaPersonal-1.12.421-Tema-Claro-Legivel-E-Sem-Fotos-Antigas-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.420-Avaliar-Treino-Obrigatorio-Para-Revisar.agenda.json', versao_efetiva: '1.12.420', sequencia_efetiva: 526};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const PAGINA = 'index.html', html = base.files[PAGINA];
const FOTO = /data:image\/jpeg;base64,[A-Za-z0-9+/=]{3000,}/g;
const HALTER = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" rx="12" fill="#17131f"/><g stroke="#9b6cc5" stroke-width="5" fill="none" stroke-linecap="round"><path d="M44 40v20m12-28v36m48-36v36m12-28v20M56 50h48"/></g></svg>').toString('base64');
let novo = html; const tiradas = [];
const troca = (de, para, onde) => { assert.equal(novo.split(de).length, 2, 'precisa aparecer uma vez: ' + onde); novo = novo.replace(de, () => para); };
// 1) As tabelas de fotos dos scripts antigos (treinos A a E, por gênero, e exercícios de exemplo).
for (const [inicio, fim, quantas] of [['const WORKOUT_PHOTOS={', 'function photoForWorkout(', 15], ['const EX_PHOTO_FEMALE_SQUAT=', 'const EX_ICON=', 8]]) {
  const a = novo.indexOf(inicio), z = novo.indexOf(fim, a); assert(a > 0 && z > a && novo.indexOf(inicio, a + 1) < 0, inicio);
  const trecho = novo.slice(a, z), fotos = trecho.match(FOTO); assert.equal(fotos.length, quantas, inicio); tiradas.push(...fotos);
  troca(trecho, trecho.replace(FOTO, HALTER), inicio);
}
// 2) Os fundos em CSS do cartão do dia, do próximo treino e do retrato: o app sempre põe por cima a capa do vídeo, a foto do aluno ou nada.
const css = /url\((['"]?)(data:image\/jpeg;base64,[A-Za-z0-9+/=]{3000,})\1\)/g;
for (const id of ['home-refined-fidelity', 'home-gender-avatar-fix']) {
  const b = L.blocos(novo).get(id); assert.equal(b.vezes, 1); const texto = novo.slice(b.inicio, b.fim);
  novo = novo.slice(0, b.inicio) + texto.replace(css, (_, a, foto) => { tiradas.push(foto); return 'none'; }) + novo.slice(b.fim);
}
assert.equal(new Set(tiradas).size, tiradas.length); assert.equal(tiradas.length, 29);
for (const f of tiradas) assert(!novo.includes(f));
// Fica: o fundo da tela de entrada do aluno, que está em uso.
assert(/\.hero\{[^}]*url\("data:image\/jpeg;base64,/.test(novo), 'a foto da tela de entrada tem de ficar');
// 3) O tema claro: um bloco de estilo novo, por último no documento, só com regras dentro das classes do tema claro.
const TEMA = 'ap-tema-claro-legivel-css', FIM = '</body></html>', estilo = fs.readFileSync(path.join(__dirname, 'tema-claro-421/estilo.css'), 'utf8');
assert(novo.trimEnd().endsWith(FIM) && !novo.includes(TEMA)); assert(!/<\/style/i.test(estilo));
for (const regra of estilo.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(x => x.trim()).filter(Boolean)) {
  const [seletores, corpo] = regra.split('{'); for (const x of seletores.split(',')) assert(/\.(?:ex|ev|ag|ass|pay|profile|ws)-light\b|\.student-home\.light\b/.test(x), 'fora do tema claro: ' + x);
  for (const d of corpo.split(';').filter(Boolean)) assert(/^(?:color|background|border-color|border-top-color|opacity|fill|stroke):/.test(d.trim()), 'só cores: ' + d);
}
{ const i = novo.lastIndexOf(FIM); novo = novo.slice(0, i) + `<style id="${TEMA}">` + estilo + '</style>' + novo.slice(i); }
const files = {...base.files, [PAGINA]: novo};
const MOTIVOS = {
  [TEMA]: 'Bloco novo, só de cores e só para o tema claro do aluno. Letras feitas para fundo escuro que estavam sobre fundo claro (ou o contrário) no Início, Treinos, exercício, Evolução, Agenda, Perfil, Pagamentos e Avaliações, e o menu de baixo, que ficava preto fora do Início, dos Treinos e de Pagamentos. No botão do descanso muda só a cor: texto, relógio, som e aviso não são tocados.',
  'home-refined-fidelity': 'Tira quatro fotos antigas dos fundos em CSS: cartão do dia (mulher e homem), próximo treino e retrato. O app já cobria as do cartão e do próximo treino com a capa do vídeo ou nada. A do retrato ainda aparecia num caso: aluno sem foto que trocava o tema via o rosto de um desconhecido até recarregar a tela; agora vê as iniciais. Só a imagem sai; tamanhos e posições ficam.',
  'home-gender-avatar-fix': 'Tira as duas fotos equivalentes do perfil masculino: retrato (mesmo caso do tema) e próximo treino.',
  [L.FORA]: 'Tira 23 fotos de academia das tabelas dos scripts antigos (treinos A a E por gênero e exercícios de exemplo). Desde que a ficha vem do professor, o app usa a capa do vídeo ou o desenho de halter no lugar delas. As tabelas e as funções ficam; cada foto vira o mesmo desenho de halter.',
};
const A = L.blocos(html), B = L.blocos(novo), alteracoes = []; assert.deepEqual([...B.keys()].filter(k => k !== TEMA).sort(), [...A.keys()].sort());
for (const [id, a] of A) if (B.get(id).hash !== a.hash) { assert(MOTIVOS[id], 'bloco fora do combinado: ' + id); alteracoes.push({pagina: PAGINA, id, antes: a.hash, depois: B.get(id).hash, motivo: MOTIVOS[id]}); }
alteracoes.push({pagina: PAGINA, id: TEMA, antes: null, depois: B.get(TEMA).hash, motivo: MOTIVOS[TEMA]}); assert.equal(alteracoes.length, 4);
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Tema claro e app mais leve:\n' +
    '• No tema claro, as letras apagadas agora aparecem: séries, repetições, descanso, duração e outras.\n' +
    '• O menu de baixo fica claro em todas as telas do tema claro.\n' +
    '• Saíram as fotos antigas de academia, que já não eram usadas nos treinos.\n' +
    '• Aluno sem foto vê as próprias iniciais depois de trocar o tema, e não mais o rosto de um modelo.\n' +
    '• O tema escuro, os treinos e os vídeos não mudam.',
  update: {category: 'general', title: 'Tema claro legível', summary: 'Corrige as letras apagadas do tema claro e tira do app do aluno as fotos antigas de academia, que já não eram usadas nos treinos. O aplicativo fica mais leve.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes, tiradas};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 29/12/2026, com a folha das fotos em que riscou o que fica (logo, desenhos dos músculos, telas): "Nossas imagens não aparece por aluno eu troquei elas por fotos que mostram o músculo mesmo essas aí tava muito sensual Será que você pode encontrar elas e deletar para tirar o espaço para dar mais espaço para o meu APK e procurar ver se tá embutido no aluno também". Em 30/12/2026, à proposta de juntar as letras apagadas do tema claro (séries, repetições, descanso, "Inicie o treino", número da série, "Exercício 1 de 6") numa atualização só: "pode preparar a correção das letras do tema claro".',
      aprovado_por: 'O Tiago pediu as duas mudanças; ainda não aprovou assinar, instalar nem publicar esta versão.',
      observacao: 'A foto do casal (fundo da tela de entrada do aluno) também estava na folha, sem risco, mas está em uso: ficou. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, Financeiro nem mascotes; no botão do descanso muda só a cor, no tema claro, dentro do pedido do Tiago de 30/12/2026.',
      gerador: 'tools/gerar-421.cjs sobre a referência 1.12.420/526',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'menos', Buffer.byteLength(JSON.stringify(base)) - Buffer.byteLength(json), 'sobram', LIMITE - Buffer.byteLength(json));
}
