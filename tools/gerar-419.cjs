'use strict';
// Gera o pacote completo 1.12.419/525 (sem assinatura): a REFERÊNCIA 1.12.418/524 com o som do pet no Brincar e a correção do pet que parava de reagir com toques seguidos.
// É pacote completo porque o motor do pet mora em cadastro.html, e porque o site dos alunos só publica pacote completo. Mudam dois blocos do pet: o motor (ap-pet-jogo-runtime) e o
// comentário do bloco que o liga ao aplicativo (ap-pet-jogo). professor.html e avaliacoes.html saem iguais, byte a byte, aos da referência.
// O segundo não é enfeite: o site do aluno só avisa "Nova versão do aplicativo" quando o index.html muda (site-aluno/montar.cjs, `indice`). Com o motor sozinho, ninguém seria avisado.
// Uso: node tools/gerar-419.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), {codec, runtime} = require('./pets-3d/app/empacota.cjs');
const VERSAO = '1.12.419', SEQUENCIA = 525, NOME = 'AgendaPersonal-1.12.419-Pet-Com-Som-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.418-Pet-Praia-Outono-E-Neve-Para-Revisar.agenda.json', versao_efetiva: '1.12.418', sequencia_efetiva: 524};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const MOTIVOS = {
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos) do motor do pet. Três mudanças, todas no Brincar. (1) Som, calculado no aparelho, sem nenhuma gravação: a voz do pet no carinho e quando fica bravo, uma mastigada a cada dentada, uma dentada ao pegar a bola, o bocejo ao deitar com o abajur e ao se espreguiçar e, de vez em quando, um pássaro distante (à noite, uma coruja). Usa um áudio próprio, criado depois do primeiro toque na tela, que para com o aplicativo em segundo plano e fecha junto com o Brincar; não encosta nos blocos de som do treino (descanso, cronômetros e alarmes). (2) Botão de alto-falante no canto da cena: liga e desliga tudo, e a escolha fica guardada neste aparelho, junto da do botão de sol. (3) Correção: com toques seguidos o pet fazia o som uma vez, a cara de bravo sumia e ele ficava parado e mudo; agora reage a cada toque, com a voz e a cara, e volta ao que fazia quando param. No carinho, a voz também continua enquanto dura. Tapa que escorrega um pouco, toque mais demorado e dois polegares se revezando passam a contar como toque. O cartão da tela inicial continua sem som. Corpos, ilustrações, lugares, roupas, comidas, brinquedos, casinhas, preços e moedas não mudam.',
  'index.html|ap-pet-jogo': 'Só o comentário do alto do bloco, que diz o que fica guardado no aparelho: faltavam o fim de tarde (desde a 1.12.418) e o som. Nenhuma linha de código muda. É também o que faz o site do aluno mostrar o aviso de versão nova, que só aparece quando o index.html muda.'
};
const novos = {'cadastro.html|ap-pet-jogo-runtime': runtime(base.files['index.html']), 'index.html|ap-pet-jogo': fs.readFileSync(path.join(L.RAIZ, 'tools/pets-3d/app/ap-pet-jogo.js'), 'utf8')}, files = {...base.files}, alteracoes = [], trecho = (p, id) => { const b = L.blocos(base.files[p]).get(id); return base.files[p].slice(b.inicio, b.fim); };
for (const [chave, novo] of Object.entries(novos)) {
  const [pagina, id] = chave.split('|'), t = files[pagina], b = L.blocos(t).get(id); assert.equal(b.vezes, 1, chave); files[pagina] = t.slice(0, b.inicio) + novo + t.slice(b.fim);
  const depois = L.blocos(files[pagina]).get(id).hash; assert.equal(depois, L.sha256(novo)); assert.notEqual(depois, b.hash, chave + ' não mudou'); alteracoes.push({pagina, id, antes: b.hash, depois, motivo: MOTIVOS[chave]});
}
for (const p of Object.keys(base.files)) { const a = L.blocos(base.files[p]), b = L.blocos(files[p]); assert.deepEqual([...b.keys()], [...a.keys()]); for (const [id, q] of a) assert(novos[p + '|' + id] || b.get(id).hash === q.hash, `bloco fora do combinado: ${p} ${id}`); } // nada fora dos dois
{ // o que os motivos afirmam. No index.html, só o comentário; no motor, tudo o que é dado (vitrine, lugares, casinhas) sai igual
  const semTopo = t => { const f = t.indexOf('*/'); assert(t.startsWith('/*') && f > 0); return t.slice(f + 2); }; assert.equal(semTopo(novos['index.html|ap-pet-jogo']), semTopo(trecho('index.html', 'ap-pet-jogo')));
  const C = codec(base.files['index.html']), abre = t => zlib.gunzipSync(Buffer.from(C.decode(t))).toString('utf8').split('\n'), a = abre(trecho('cadastro.html', 'ap-pet-jogo-runtime')), b = abre(novos['cadastro.html|ap-pet-jogo-runtime']), dados = l => l.filter(x => /^(AP_PET_CASINHA\.recebe|AP_PET_LUGAR\.recebe|window\.AP_PET_BRINCAR)/.test(x));
  assert.equal(dados(a).length, 3); assert.deepEqual(dados(b), dados(a)); assert(b.some(l => l.startsWith('const AP_PET_SOM = '))); assert(!a.some(l => l.includes('AP_PET_SOM')));
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'O pet agora tem som:\n' +
    '• No Brincar, ele gosta em voz alta quando você faz carinho e reclama quando você cutuca, enquanto durar.\n' +
    '• Dá para ouvir a mastigada, a dentada na bola e o bocejo. De vez em quando, um pássaro ao longe; à noite, uma coruja.\n' +
    '• O botão de alto-falante desliga tudo, e a escolha fica guardada.\n' +
    '• Corrigido: com toques seguidos, o pet parava de reagir.\n' +
    'Moedas, compras, roupas, casas e preços não mudam.',
  update: {category: 'general', title: 'O pet agora tem som', summary: 'No Brincar, ele responde ao carinho e aos toques, mastiga e boceja. O botão de alto-falante desliga tudo.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, `${Buffer.byteLength(json) - LIMITE} bytes acima do que cabe em 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam`);
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 29/12/2026: "O pessoal tá pedindo som barulho ambiente colocar um botão pra desligar" e "E o pet fazer som" (de bravo e de carinho). Depois de ouvir quatro versões na demonstração, no mesmo dia: "Pode mesclar e pode mandar para os alunos tá tudo aprovado só uma coisa quando a gente fica batendo nela ela meio que faz o barulho de bravo e depois ela para mente buga pode dar uma olhada nesse tipo enquanto fica dando toque bater nela tem que comprar fazer no som de bravo enquanto ficar fazendo carinho um barulho de carinho".',
      aprovado_por: 'Tiago, em 29/12/2026, na mesma frase do pedido: mesclar e mandar para os alunos, com a correção dos toques seguidos.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): estes são os pedidos. O som e a correção vão juntos porque ele pediu os dois na mesma mensagem e moram no mesmo bloco. O Tiago ouviu e aprovou as vozes na demonstração; a emenda de uma voz na outra durante os toques é nova, foi feita depois da aprovação e a pedido dele, e ele ainda não a ouviu. Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro.',
      gerador: 'tools/gerar-419.cjs sobre a referência 1.12.418/524',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'sobram', LIMITE - Buffer.byteLength(json));
}
