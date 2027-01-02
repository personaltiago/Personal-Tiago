'use strict';
// Gera o pacote completo 1.12.435/541 (sem assinatura): a REFERÊNCIA 1.12.434/540 com o boneco para o professor marcar os músculos no cadastro do exercício.
// professor.html ganha quatro blocos no fim; index.html ganha o desenho compartilhado e a aba Músculos passa a ler a marca do professor.
// Uso: node tools/gerar-435.cjs [--conferir | --para <arquivo>]   (--para só grava o pacote ali, para testar; não cria nada na raiz)
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.435', SEQUENCIA = 541, NOME = 'AgendaPersonal-1.12.435-Marcar-Musculos-Para-Revisar.agenda.json', ALUNO = 'index.html', PROF = 'professor.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-Professor-Importar-PDF-Perfil-Para-Revisar.agenda.json', versao_efetiva: '1.12.434', sequencia_efetiva: 540};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const ler = (f, pasta = 'musculos-cadastro-435') => fs.readFileSync(path.join(__dirname, pasta, f), 'utf8');
const uma = (texto, trecho) => { const i = texto.indexOf(trecho); assert(i >= 0 && texto.indexOf(trecho, i + 1) < 0, 'trecho ausente ou repetido: ' + trecho.slice(0, 80)); return i; };
const bloco = (marca, id, texto) => { assert(!new RegExp('</' + marca, 'i').test(texto)); return `<${marca} id="${id}">${texto}</${marca}>`; };
const trocar = (html, marca, id, antes, depois) => { const a = `<${marca} id="${id}">`, i = uma(html, a) + a.length, f = html.indexOf(`</${marca}>`, i); assert.equal(html.slice(i, f), antes, 'o bloco na referência não é o esperado: ' + id); return html.slice(0, i) + depois + html.slice(f); };
const desenho = ler('desenho.js');

// ---------- aluno: o desenho compartilhado entra antes da aba Músculos, que passa a usá-lo
let aluno = base.files[ALUNO]; const marcaAba = '<script id="ap-musculos-corpo">', i = uma(aluno, marcaAba);
aluno = aluno.slice(0, i) + bloco('script', 'ap-musculos-desenho', desenho) + aluno.slice(i);
aluno = trocar(aluno, 'script', 'ap-musculos-corpo', ler('bloco.js', 'musculos-partes-429'), ler('corpo.js'));

// ---------- professor: a arte reduzida, o mesmo desenho, o estilo e o boneco do cadastro, por último no documento
let prof = base.files[PROF]; const fim = prof.match(/<\/body>\s*<\/html>\s*$/); assert(fim && !prof.includes('ap-musculos-'));
prof = prof.slice(0, fim.index) + bloco('script', 'ap-musculos-arte', ler('arte.js')) + bloco('script', 'ap-musculos-desenho', desenho) + bloco('style', 'ap-musculos-cadastro-css', ler('cadastro.css')) + bloco('script', 'ap-musculos-cadastro', ler('cadastro.js')) + prof.slice(fim.index);
// "Repita a senha" só serve para criar o backup: o rótulo tem display:block no estilo da janela, que vence o atributo hidden
const confirma = "q('[data-linha-confirma]').hidden=!criar;"; uma(prof, confirma); prof = prof.replace(confirma, () => confirma + "q('[data-linha-confirma]').style.display=criar?'':'none';");

const MOTIVOS = {
  [ALUNO]: {
    'ap-musculos-desenho': 'Bloco novo: o desenho do corpo, com o mesmo texto do professor.html. Traz o que já estava em ap-musculos-corpo (músculos, partes e desenho) e acrescenta a leitura da marca do professor e o músculo que ajuda, mais claro. Só desenha: não lê nem grava dados.',
    'ap-musculos-corpo': 'A aba Músculos usa o desenho compartilhado. Se o exercício tem marca do professor (area.muscleMaps), mostra o principal forte, os que ajudam mais claros e a linha "Também trabalha". Sem marca, a tela é a mesma da 1.12.429.',
    [L.FORA]: 'Só as marcas do bloco novo, logo antes de ap-musculos-corpo.'},
  [PROF]: {
    'ap-musculos-arte': 'Bloco novo: o corpo de homem que o app do aluno já usa, reduzido, para o professor tocar.',
    'ap-musculos-desenho': 'Bloco novo: o mesmo texto do index.html.',
    'ap-musculos-cadastro-css': 'Bloco novo: o estilo do boneco no cadastro do exercício, com as cores e o tamanho de texto do app.',
    'ap-musculos-cadastro': 'Bloco novo: em Criar, Editar e Adicionar exercício, o professor toca no corpo e marca os músculos. A marca fica no exercício do catálogo (muscleMap) e vale em todas as fichas que usam ele. A área do aluno leva as marcas fora dos treinos (muscleMaps), então trocar o desenho não avisa "Treino atualizado". Sem marca, nada é gravado e o envio ao aluno é idêntico ao de hoje. Se a ficha já está no limite de envio (650.000 bytes), vai o treino sem o desenho.',
    'ap-backup-protegido': 'Ao abrir um backup, a janela não mostra mais "Repita a senha", que só serve para criar. Uma linha; vai junto porque a falha já estava registrada no ESTADO para a próxima atualização do professor e cada pacote completo pede uma instalação do Tiago.',
    [L.FORA]: 'Só as marcas dos quatro blocos novos, por último no documento.'}};
const alteracoes = [];
for (const [pagina, novo] of [[ALUNO, aluno], [PROF, prof]]) {
  const A = L.blocos(base.files[pagina]), B = L.blocos(novo), mudou = [...B].filter(([id, b]) => A.get(id)?.hash !== b.hash).map(([id]) => id);
  for (const id of A.keys()) assert(B.has(id), 'bloco perdido: ' + id);
  assert.deepEqual([...mudou].sort(), Object.keys(MOTIVOS[pagina]).sort(), 'mudou algo fora do combinado em ' + pagina);
  for (const id of Object.keys(MOTIVOS[pagina])) alteracoes.push({pagina, id, antes: A.get(id)?.hash ?? null, depois: B.get(id).hash, motivo: MOTIVOS[pagina][id]});
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Marcar os músculos do exercício:\n• Ao criar ou editar um exercício, o professor toca no corpo e marca os músculos que ele trabalha.\n• O aluno vê o principal forte e os outros mais claros na aba Músculos.\n• Ao abrir um backup com senha, a janela não pede mais para repetir a senha.',
  update: {category: 'general', title: 'Marcar os músculos do exercício', summary: 'No cadastro do exercício, toque no corpo para marcar os músculos. O aluno vê o desenho na aba Músculos.'},
  files: {...base.files, [ALUNO]: aluno, [PROF]: prof}};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  const para = process.argv.indexOf('--para');
  if (para > 0) fs.writeFileSync(path.resolve(process.argv[para + 1]), json);
  else if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 01/01/2027: "quando eu adicionar o exercício (…) tá lá o esqueletinho né o boneco aí eu dou o clique nas partes que vai pegar e aí quando eu salvar ficar salvo".',
      aprovado_por: 'Tiago, 01/01/2027, depois das imagens: "Sim", à pergunta "Posso montar, mesclar e assinar a atualização 1.12.435 para você instalar e testar no seu celular?". E completou: "os que já estão marcados fica marcado né só os novo que eu vou adicionar". Publicar no site dos alunos ficou para depois do teste dele, com nova autorização.',
      observacao: 'Pacote completo, e não correção por área, porque a aba Músculos é do site do aluno, que só publica pacote completo.',
      gerador: 'tools/gerar-435.cjs sobre a referência 1.12.434/540',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
