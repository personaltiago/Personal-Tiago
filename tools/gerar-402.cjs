'use strict';
// Gera o pacote completo 1.12.402/508 (sem assinatura): a REFERÊNCIA (1.12.390 + todas as correções por área assinadas depois dela) num arquivo
// só, porque o site do aluno só publica pacote completo. Nenhuma página muda em relação à referência; só versão, sequência e textos.
// Pula 1.12.400 e 1.12.401: o aparelho do Tiago pode estar em até 1.12.401 (ver "pendencias" em status-pacotes.json).
// Uso: node tools/gerar-402.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const NOME = 'AgendaPersonal-1.12.402-Evolucao-Por-Treino-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const M = {...m, referencia: {arquivo: 'AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json', sha256: '7369f593d1e71e940ec79d77d3508a271ff39bf21fb3146cc1b423b47f306ec0', versao_efetiva: '1.12.400', sequencia_efetiva: 506}};
const base = L.referenciaEfetiva(M);
assert(!base.agendaSignature); // modularUpdates: histórico que os pacotes completos já trazem; segue igual
const pacote = {...base, version: '1.12.402', sequence: 508,
  notes: 'Evolução do aluno:\n• Escolha o Treino (1, 2, 3) e, abaixo, o dia. Cada ficha tem a própria evolução.\n' +
    '• Ao trocar um exercício da ficha, o novo começa do zero e o antigo fica guardado em Exercícios anteriores deste treino.\n' +
    'Treino do aluno:\n• Cronômetro por série nos exercícios por tempo, como a prancha, com o tempo feito salvo no histórico.\n' +
    'Professor: reúne num arquivo só as correções já assinadas. Nada mais muda.',
  update: {category: 'general', title: 'Evolução por treino', summary: 'Na Evolução, escolha o treino e o dia. Exercício trocado tem evolução própria.'}};
for (const p of L.PAGINAS) assert.equal(pacote.files[p], base.files[p]);
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME);
if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
else {
  fs.writeFileSync(alvo, json);
  assert.equal(m.referencia.sha256, M.referencia.sha256, 'a referência mudou: refaça a autorização');
  fs.writeFileSync(path.join(L.RAIZ, 'equipe/canonico/alteracoes-autorizadas/1.12.402.json'), JSON.stringify({versao: '1.12.402', sequencia: 508, titulo: pacote.update.title,
    base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
    pedido: 'Tiago, 22/12/2026: "já instalei as duas, pode montar o pacote dos alunos".',
    aprovado_por: 'Pedido de montagem em rascunho. Mesclar, assinar e publicar dependem de aprovação do Tiago.',
    observacao: 'Nenhum bloco muda em relação à referência. Em relação ao que está publicado no site do aluno (1.12.382), chegam as mudanças do aluno das 1.12.388 a 1.12.390, da #354 e da #355.',
    alteracoes: [], remocoes: [], reversoes: []}, null, 2) + '\n');
}
console.log(NOME, L.sha256(json), Buffer.byteLength(json));
