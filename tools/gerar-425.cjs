'use strict';
// Gera o pacote completo 1.12.425/531 (sem assinatura): a REFERÊNCIA 1.12.424/530 (1.12.423 + correção professor-prazo-arquivados) com um bloco novo
// em index.html, ap-treinos-da-conta: os treinos que o aluno já enviou voltam da conta dele em outro aparelho.
// Pacote completo porque o site dos alunos só publica pacote completo. Uso: node tools/gerar-425.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.425', SEQUENCIA = 531, NOME = 'AgendaPersonal-1.12.425-Treinos-Voltam-Da-Conta-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-Professor-Prazo-Arquivados-Para-Revisar.agenda.json', versao_efetiva: '1.12.424', sequencia_efetiva: 530};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature);
const PAGINA = 'index.html', html = base.files[PAGINA], ID = 'ap-treinos-da-conta', FIM = '</body></html>', bloco = fs.readFileSync(path.join(__dirname, 'treinos-da-conta-425/bloco.js'), 'utf8');
assert(html.trimEnd().endsWith(FIM) && !html.includes(ID)); assert(!/<\/script/i.test(bloco));
const i = html.lastIndexOf(FIM), novo = html.slice(0, i) + `<script id="${ID}">` + bloco + '</script>' + html.slice(i), files = {...base.files, [PAGINA]: novo};
const A = L.blocos(html), B = L.blocos(novo); for (const [id, a] of A) if (id !== L.FORA) assert.equal(B.get(id).hash, a.hash, 'bloco fora do combinado: ' + id); assert.equal(B.size, A.size + 1);
const alteracoes = [{pagina: PAGINA, id: ID, antes: null, depois: B.get(ID).hash, motivo: 'Bloco novo. Em celular novo ou navegador limpo, o histórico do aluno abria vazio, embora os treinos estivessem na conta dele. O bloco lê usuarios/{uid}/sessoes com a conta do próprio aluno e acrescenta no aparelho só o que falta. Não grava nem apaga nada na conta, não troca registro que já existe no aparelho, não toca em treino em andamento nem no pet.'},
  {pagina: PAGINA, id: L.FORA, antes: A.get(L.FORA).hash, depois: B.get(L.FORA).hash, motivo: 'Só a marca do bloco novo, por último no documento. Sem o bloco, a página é idêntica, byte a byte, à da referência.'}];
const aviso = 'Ao trocar de celular ou limpar o navegador, os treinos que você já enviou ao professor, com as cargas, voltam da sua conta.';
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Celular novo:\n' +
    '• Os treinos que você já enviou ao professor, com as cargas, voltam da sua conta.\n' +
    '• Vale também para quem limpou o navegador ou usa dois aparelhos.',
  update: {category: 'general', title: 'Seus treinos no celular novo', summary: aviso}, files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 30/12/2026: "a outra coisa sobre a pessoa trocar de aparelho vai levar tudo que ela fez no outro". Depois do resultado do teste e da proposta de trazer treinos, cargas e foto: "Você pode arrumar pode começar a trabalhar nisso".',
      aprovado_por: 'O Tiago autorizou preparar a correção; ainda não viu o resultado nem aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'Dados de alunos: só leitura da conta do próprio aluno, com as regras atuais do Firebase, que não mudam. O pet não entra: precisa ser salvo na conta e mudar regra, em outro PR. A foto de perfil já volta pela ficha que o app do professor publica.',
      gerador: 'tools/gerar-425.cjs sobre a referência 1.12.424/530',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
