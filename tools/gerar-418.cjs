'use strict';
// Gera o pacote completo 1.12.418/524 (sem assinatura): a REFERÊNCIA 1.12.417/523 (a 1.12.415 com as correções #393 e #394 do catálogo em PDF) com três ambientes novos para o pet
// (Praia, Bosque de outono e Pinheiros na neve), o botão de sol, que liga o fim de tarde, e o que voa e cai em cada lugar. É pacote completo porque o motor e as ilustrações do pet
// moram em cadastro.html, e porque o site dos alunos só publica pacote completo. Só muda o pet: professor.html e avaliacoes.html saem iguais aos da referência.
// Uso: node tools/gerar-418.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs'), paginas = require('./pets-3d/app/paginas.cjs'), {codec} = require('./pets-3d/app/empacota.cjs');
const VERSAO = '1.12.418', SEQUENCIA = 524, NOME = 'AgendaPersonal-1.12.418-Pet-Praia-Outono-E-Neve-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json', versao_efetiva: '1.12.417', sequencia_efetiva: 523};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva);
const MOTIVOS = {
  'index.html|ap-student-mascot-model': 'Loja de casas do pet: entram Praia (400 moedas), Bosque de outono (450) e Pinheiros na neve (550), na ordem do preço. As seis casas que já existiam, os outros itens, os preços, as regras de compra e o XP não mudam.',
  'index.html|ap-mascot-homes': 'Imagens de espera das três casas novas e leitura das ilustrações no formato comprimido que as outras ilustrações do pet já usam. Avisa quando elas terminam de abrir, para o jogo não começar com a imagem de espera. As imagens de espera das seis casas não mudam. Dois acertos no cartão: a ilustração vai até a borda (em todas as casas havia embaixo um fio de um ponto, com o alto da figura repetido) e, só na Neve, que tem o céu mais claro, o alto do cartão escurece um pouco mais para o nome do pet se ler.',
  'index.html|ap-pet-jogo': 'As três casas novas entram na lista de compras guardada no aparelho, como as roupas e as casinhas: se uma versão anterior, que não as conhece, gravar o pet, elas voltam sem custo ao abrir a Casa ou o Brincar. O jogo espera a ilustração do lugar terminar de abrir.',
  'cadastro.html|ap-mascot-home-assets': 'Bloco inerte (dados). As seis ilustrações que já existiam, byte a byte, e as três novas, agora comprimidas no formato das outras ilustrações do pet. É o que faz as nove caberem.',
  'cadastro.html|ap-pet-jogo-runtime': 'Bloco inerte (dados comprimidos) do motor do pet. Os três lugares novos, cada um com o chão, a sombra e a luz dele. Botão de sol: liga e desliga o fim de tarde, e a escolha fica guardada neste aparelho; não aparece no Jardim ao luar, com o abajur aceso nem com uma gaveta aberta. Efeitos: grama, areia, neve ou folha seca que saltam das patas e da bola, flocos na neve, folhas que caem no outono, vaga-lumes à noite onde há gramado e o sol atravessando a orelha. Os recados e a descrição da cena para leitor de tela dizem “na areia” e “na neve” nesses lugares; no gramado continuam como eram. A dica de primeira visita não passa mais por cima do recado de um botão do canto. Corpos, movimentos, roupas, comidas, brinquedos e preços não mudam.',
  'cadastro.html|ap-pet-corpos': 'Bloco inerte (dados comprimidos). Os mesmos nove corpos 3D, idênticos depois de abertos, só mais comprimidos, para o pacote caber no limite de 24 MiB.',
  'cadastro.html|#fora-dos-blocos': 'Fora dos blocos só muda a abertura de ap-mascot-home-assets, que ganha as marcas data-ap-gzip e data-ap-base85, as mesmas das outras ilustrações do pet. O gerador confere que é só isso.'
};
const novas = paginas(), files = {...base.files}, alteracoes = [];
for (const p of ['index.html', 'cadastro.html']) {
  const antes = L.blocos(base.files[p]), depois = L.blocos(novas[p]);
  for (const id of new Set([...antes.keys(), ...depois.keys()])) { const a = antes.get(id)?.hash || null, d = depois.get(id)?.hash || null; if (a !== d) { const motivo = MOTIVOS[p + '|' + id]; assert(motivo, `bloco fora do combinado: ${p} ${id}`); alteracoes.push({pagina: p, id, antes: a, depois: d, motivo}); } }
  files[p] = novas[p];
}
assert.equal(alteracoes.length, Object.keys(MOTIVOS).length);
{ // o que os motivos afirmam: fora dos blocos só entram as duas marcas; as seis ilustrações, as seis imagens de espera e os nove corpos são os da referência
  const C = codec(base.files['index.html']), abre = t => zlib.gunzipSync(Buffer.from(C.decode(t))), pega = (f, p, id) => { const b = L.blocos(f[p]).get(id); return f[p].slice(b.inicio, b.fim); }, F = L.FORA;
  assert.equal(L.blocos(files['cadastro.html'].replace(' id="ap-mascot-home-assets" data-ap-gzip data-ap-base85>', ' id="ap-mascot-home-assets">')).get(F).hash, L.blocos(base.files['cadastro.html']).get(F).hash);
  const velhas = JSON.parse(pega(base.files, 'cadastro.html', 'ap-mascot-home-assets')), nove = JSON.parse(abre(pega(files, 'cadastro.html', 'ap-mascot-home-assets'))); assert.equal(Object.keys(velhas).length, 6); assert.equal(Object.keys(nove).length, 9); for (const k in velhas) assert.equal(nove[k], velhas[k], k);
  const espera = f => JSON.parse(/\{"home-yard":"data:[^}]*\}/.exec(pega(f, 'index.html', 'ap-mascot-homes'))[0]), a = espera(base.files), b = espera(files); assert.deepEqual(Object.keys(b), Object.keys(nove)); for (const k in a) assert.equal(b[k], a[k], k);
  const corpos = f => pega(f, 'cadastro.html', 'ap-pet-corpos').split('\n').filter(Boolean).map(l => l.split(' ')).map(([k, z]) => k + ' ' + L.sha256Bytes(abre(z))), x = corpos(base.files); assert.equal(x.length, 9); assert.deepEqual(corpos(files), x);
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Pet: três lugares novos e o fim de tarde:\n' +
    '• Praia, Bosque de outono e Pinheiros na neve chegaram à loja de casas do pet.\n' +
    '• Um botão de sol liga o fim de tarde no Brincar. Toque de novo para voltar ao dia.\n' +
    '• Grama, areia, neve e folhas saltam das patas quando ele corre. Com o abajur aceso, há vaga-lumes no gramado.\n' +
    'As seis casas de antes, moedas, compras, roupas e preços não mudam.',
  update: {category: 'general', title: 'Praia, outono e neve para o pet', summary: 'Três lugares novos para o pet morar e brincar, e um botão de sol que liga o fim de tarde.'},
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
      pedido: 'Tiago, 28/12/2026: "pode montar a versão nova com os três cenários" e "Pode ir enviar para os alunos também". Antes, no mesmo dia, sobre a demonstração em que experimentou tudo isto: "pode montar as partículas e a luz nas orelhas na demonstração", "pode montar o modo fim de tarde na demonstração pode montar alguns cenários novos também", "pode comprimir as imagens para caber os três cenários", "o vagalume pode deixar ativo assim de boa mesmo né" e "pode colocar o botão de sol na demonstração".',
      aprovado_por: 'Tiago, em 28/12/2026, com as duas frases do pedido: montar a versão com os três cenários e enviar para os alunos.',
      observacao: 'Mascotes só mudam com pedido do Tiago (CLAUDE.md, item 5): estes são os pedidos. Os ambientes, o fim de tarde e os efeitos vão juntos porque moram no mesmo bloco (o motor), foram testados juntos na demonstração que ele aprovou e cada lugar novo depende deles (a neve cai, a areia salta). As seis ilustrações que já existiam não mudam. Preços e textos das três casas foram escolhidos pelo Claude, dentro da faixa das que já existiam (200 a 500 moedas; a neve, a mais cara, fica em 550). Não mexe em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos nem Financeiro.',
      gerador: 'tools/gerar-418.cjs sobre a referência 1.12.417/523',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'sobram', LIMITE - Buffer.byteLength(json));
}
