'use strict';
// Decide se a fumaça de navegador precisa rodar num PR. O workflow NÃO usa filtro `paths:` (um check obrigatório que nunca é disparado
// fica "Pendente" para sempre e bloqueia o PR). O job roda em todo PR, reporta sempre o check `fumaca` e decide aqui se pode
// dispensar os passos pesados.
//
// Regras (a dispensa é a exceção; qualquer dúvida RODA):
//  1. Entrada = `git diff --name-status -z --no-renames BASE...HEAD`: separada por NUL (nomes com espaço, acento ou quebra de linha
//     chegam inteiros) e SEM detecção de renomeação, de modo que mover/renomear aparece como D <caminho antigo> + A <caminho novo> e
//     os DOIS caminhos são julgados. Renomear um arquivo relevante para um diretório ou extensão dispensável não o torna dispensável.
//  2. Só dispensa quando TODOS os caminhos (incluídos os excluídos) casam com DISPENSAVEIS e nenhum casa com SEMPRE.
//  3. Entrada vazia, malformada, status desconhecido ou caminho com caractere de controle → roda.
//  4. A saída para o GitHub é só `rodar=true` ou `rodar=false`, texto fixo. Nomes de arquivo (controlados por quem abre o PR) nunca
//     vão para GITHUB_OUTPUT nem para comandos; o motivo sai em JSON escapado no log e no resumo.
const fs = require('node:fs');

// Fontes que a fumaça lê ou que mudam o que ela testa: sempre rodam, mesmo que um dia alguém amplie DISPENSAVEIS.
const SEMPRE = [
  /^\.github\//,
  /^equipe\/testes\//,            // inclui fumaca/ e texto-prescricao/exemplo-ficticio.md (lido pelo teste)
  /^equipe\/canonico\//,          // manifesto e lib.cjs (montagem das páginas)
  /^tools\//,
  /^[^/]+\.agenda\.json$/,        // referência e correções por área da raiz
  /^package(-lock)?\.json$/,
];
// Dispensáveis, cada um com motivo comprovável de não chegar às páginas nem ao teste. Nada de "*.md em qualquer lugar".
const DISPENSAVEIS = [
  /^[^/]+\.md$/,                                   // CLAUDE.md, README.md na raiz
  /^equipe\/[^/]+\.md$/,                           // ESTADO.md, REGRAS.md
  /^equipe\/relatorios\/[^/]+\.(md|png|jpe?g)$/,   // relatórios (só texto e imagem)
  /^equipe\/seguranca\/[^/]+\.md$/,                // documentos de segurança (scripts lá NÃO dispensam)
  /^simulacao\//,                                  // simulação nativa do descanso (emulador Android), não lida pela fumaça
  // Código nativo Android: o navegador não executa Java nem recursos do APK; as páginas vêm dos pacotes da raiz.
  // assets/, gradle, tools/ do projeto e release.json NÃO estão aqui.
  /^app-fonte\/AgendaPersonal_AndroidStudio\/app\/src\/(main\/java|main\/res|test|androidTest)\/.+\.(java|kt|xml|png|webp)$/,
  /^app-fonte\/AgendaPersonal_AndroidStudio\/wear\/src\/.+\.(java|kt|xml|png|webp)$/,
];
const STATUS = new Set(['A', 'M', 'D', 'T']);
const CONTROLE = /[\u0000-\u001f\u007f]/;

// Lê o formato `--name-status -z --no-renames`: STATUS\0caminho\0STATUS\0caminho\0...
function lerNameStatusZ(bruto) {
  const partes = String(bruto).split('\0');
  if (partes.length && partes[partes.length - 1] === '') partes.pop();
  if (partes.length % 2) return {erro: 'entrada malformada (número ímpar de campos)'};
  const itens = [];
  for (let i = 0; i < partes.length; i += 2) itens.push({status: partes[i], caminho: partes[i + 1]});
  return {itens};
}

function decidir(itens) {
  if (!Array.isArray(itens) || !itens.length) return {rodar: true, motivo: 'nenhuma alteração informada: roda por precaução'};
  const relevantes = [];
  for (const it of itens) {
    const c = it && typeof it.caminho === 'string' ? it.caminho : '';
    if (!it || !STATUS.has(it.status)) relevantes.push({c, por: 'status desconhecido ' + JSON.stringify(it && it.status)});
    else if (!c || CONTROLE.test(c)) relevantes.push({c, por: 'caminho vazio ou com caractere de controle'});
    else if (SEMPRE.some(r => r.test(c))) relevantes.push({c, por: 'fonte consumida pelo teste'});
    else if (!DISPENSAVEIS.some(r => r.test(c))) relevantes.push({c, por: 'não está na lista de dispensáveis'});
  }
  if (relevantes.length) return {rodar: true, motivo: relevantes.length + ' alteração(ões) exigem o teste', exemplos: relevantes.slice(0, 5)};
  return {rodar: false, motivo: 'todas as ' + itens.length + ' alterações são de documentação, relatório, simulação nativa ou código nativo Android'};
}

module.exports = {decidir, lerNameStatusZ, SEMPRE, DISPENSAVEIS};

if (require.main === module) {
  // Uso: node relevancia.cjs <arquivo com a saída de git diff --name-status -z --no-renames>
  // Qualquer erro de leitura → rodar=true. Sai sempre com 0 depois de gravar a decisão; só falha se não conseguir gravá-la.
  let r;
  try {
    const lido = lerNameStatusZ(fs.readFileSync(process.argv[2]));
    r = lido.erro ? {rodar: true, motivo: lido.erro + ': roda por precaução'} : decidir(lido.itens);
  } catch (e) {
    r = {rodar: true, motivo: 'falha ao ler as alterações (' + e.code + '): roda por precaução'};
  }
  const json = JSON.stringify(r);
  console.log(json);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Relevância\n\n```json\n' + JSON.stringify(r, null, 1).replace(/`/g, '\\u0060') + '\n```\n');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, r.rodar === false ? 'rodar=false\n' : 'rodar=true\n');
}
