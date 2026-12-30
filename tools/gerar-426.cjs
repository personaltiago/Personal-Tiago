'use strict';
// Gera o pacote completo 1.12.426/532 (sem assinatura): a REFERÊNCIA 1.12.425/531 com o pet guardado na conta do aluno.
// Muda: ap-pet-na-conta (novo, index.html) e ap-exclusao-aluno (index.html e professor.html, o MESMO texto): a exclusão definitiva apaga também pet/atual.
// Depende das regras do Firebase com usuarios/{uid}/pet/atual, que precisam ser publicadas ANTES. Uso: node tools/gerar-426.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.426', SEQUENCIA = 532, NOME = 'AgendaPersonal-1.12.426-Pet-Na-Conta-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.425-Treinos-Voltam-Da-Conta-Para-Revisar.agenda.json', versao_efetiva: '1.12.425', sequencia_efetiva: 531};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature);
const ID = 'ap-pet-na-conta', FIM = '</body></html>', bloco = fs.readFileSync(path.join(__dirname, 'pet-na-conta-426/bloco.js'), 'utf8'); assert(!/<\/script/i.test(bloco));
const VELHO = "const FIXED_CHILDREN=['treinos/atual','foto/atual','evolucao/atual'];", NOVO = "const FIXED_CHILDREN=['treinos/atual','foto/atual','evolucao/atual','pet/atual'];";
const troca = h => { assert.equal(h.split(VELHO).length, 2); return h.replace(VELHO, NOVO); };
const files = {...base.files, 'professor.html': troca(base.files['professor.html'])};
{ const h = troca(base.files['index.html']); assert(h.trimEnd().endsWith(FIM) && !h.includes(ID)); const i = h.lastIndexOf(FIM); files['index.html'] = h.slice(0, i) + `<script id="${ID}">` + bloco + '</script>' + h.slice(i); }
const motor = fs.readFileSync(path.join(__dirname, 'exclusao-aluno/exclusao-aluno.js'), 'utf8'); for (const p of ['index.html', 'professor.html']) assert(files[p].includes('<script id="ap-exclusao-aluno">' + motor + '</script>'), 'motor da exclusão diferente da fonte em ' + p);
const MOTIVO = {[ID]: 'Bloco novo. O pet do aluno só existia no aparelho: em celular novo, nível, moedas, roupas e compras se perdiam. O bloco guarda o pet em usuarios/{uid}/pet/atual, com a conta do próprio aluno, e junta o que mudou em cada aparelho. Não muda o modelo, as regras de pontos, os preços nem as telas do pet.',
  'ap-exclusao-aluno': 'A exclusão definitiva apaga também pet/atual. Só entrou esse caminho na lista de filhos; as duas cópias têm o mesmo texto.', [L.FORA]: 'Só a marca do bloco novo, por último no documento.'};
const alteracoes = [];
for (const pagina of L.PAGINAS) { const A = L.blocos(base.files[pagina] || ''), B = L.blocos(files[pagina] || ''); for (const [id, b] of B) if (A.get(id)?.hash !== b.hash) { assert(MOTIVO[id], 'bloco fora do combinado: ' + pagina + ' ' + id); alteracoes.push({pagina, id, antes: A.get(id)?.hash || null, depois: b.hash, motivo: MOTIVO[id]}); } for (const id of A.keys()) assert(B.has(id)); }
assert.equal(alteracoes.length, 4);
const aviso = 'O nível, as moedas, as roupas e as compras do pet ficam guardados na sua conta e vão junto quando você troca de celular.';
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Pet na conta do aluno:\n' +
    '• O nível, as moedas, as roupas e as compras do pet vão junto quando o aluno troca de celular.\n' +
    '• Excluir um aluno apaga também o pet guardado na conta.',
  update: {category: 'pets', title: 'Pet guardado na conta', summary: aviso}, files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 30/12/2026: "pode preparar o salvamento do pet na conta", em resposta à pergunta que citava a regra nova do Firebase e nada publicado.',
      aprovado_por: 'O Tiago autorizou preparar, inclusive pet e regra do Firebase; ainda não viu o resultado nem aprovou mesclar, assinar, publicar as regras ou publicar esta versão.',
      observacao: 'Mexe em área protegida (mascotes, dados de alunos, Firebase) com pedido específico. A regra nova só acrescenta usuarios/{uid}/pet/atual; nenhuma regra existente muda. Ordem: regras, depois o pacote no app do professor e no site dos alunos.',
      gerador: 'tools/gerar-426.cjs sobre a referência 1.12.425/531',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
