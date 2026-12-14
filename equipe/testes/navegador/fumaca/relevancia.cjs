'use strict';
// Decide se a fumaça de navegador precisa rodar num PR. O workflow NÃO usa filtro `paths:` (um check obrigatório que nunca é disparado
// fica "Pendente" para sempre e bloqueia o PR; um filtro também não distingue "não relevante" de "esquecido"). Em vez disso o job roda
// em todo PR, reporta sempre o check `fumaca` e decide aqui, por lista explícita, se pode dispensar os passos pesados.
// Regra: só dispensa quando TODOS os arquivos alterados são de um tipo que comprovadamente não chega às páginas do professor/aluno.
// Qualquer dúvida (arquivo desconhecido, lista vazia, falha ao calcular o diff) → RODA. Nunca dispensa por omissão.
// Exceção: equipe/testes/** é lido pela própria fumaça (ex.: exemplo-ficticio.md), mesmo sendo .md.
const SEMPRE = [/^equipe\/testes\//, /^\.github\//];
const DISPENSAVEIS = [
  /\.md$/i,
  /^equipe\/relatorios\//,
  /^equipe\/seguranca\//,
  /^simulacao\//,
  /^app-fonte\/AgendaPersonal_AndroidStudio\/app\/src\/(main\/java|main\/res|test|androidTest)\//,
  /^app-fonte\/AgendaPersonal_AndroidStudio\/wear\//,
];
function decidir(arquivos) {
  const lista = (arquivos || []).map(s => String(s).trim()).filter(Boolean);
  if (!lista.length) return {rodar: true, motivo: 'nenhum arquivo informado: roda por precaução'};
  const relevantes = lista.filter(f => SEMPRE.some(r => r.test(f)) || !DISPENSAVEIS.some(r => r.test(f)));
  return relevantes.length
    ? {rodar: true, motivo: relevantes.length + ' arquivo(s) podem afetar as páginas, ex.: ' + relevantes.slice(0, 3).join(', ')}
    : {rodar: false, motivo: 'todos os ' + lista.length + ' arquivos são de documentação, relatório, simulação ou código nativo Android, que não entram nas páginas'};
}
module.exports = {decidir, DISPENSAVEIS};
if (require.main === module) {
  // Uso: git diff --name-only BASE...HEAD | node relevancia.cjs   (falha ao ler a entrada → roda)
  let entrada = '';
  process.stdin.on('data', d => entrada += d).on('end', () => {
    const r = decidir(entrada.split('\n'));
    console.log(JSON.stringify(r));
    if (process.env.GITHUB_OUTPUT) require('node:fs').appendFileSync(process.env.GITHUB_OUTPUT, 'rodar=' + r.rodar + '\nmotivo=' + r.motivo + '\n');
  });
}
