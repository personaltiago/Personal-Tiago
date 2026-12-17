'use strict';
// Resultado final do job `fumaca`, em um de quatro estados distintos. Lê só variáveis de ambiente com valores do próprio workflow
// (saídas de passos e `outcome`), nunca texto vindo do PR. Saída: linha `ESTADO: ...` no log, anotação e resumo; código 0 só para
// APROVADO e DISPENSADO.
//   RODAR       saída do passo de relevância: 'true' | 'false' | outra coisa = decisão inválida
//   PREPARO     outcome do passo Playwright/Chromium: success | failure | skipped | ''
//   MONTAGEM    outcome da montagem das páginas
//   CONTROLE    código de saída de fumaca.cjs --controle (0 ok, 1 reprovado, 2 ou vazio = infraestrutura)
//   SUITE       código de saída de fumaca.cjs (idem)
function classificar(e) {
  const rodar = e.RODAR;
  if (rodar !== 'true' && rodar !== 'false') return {estado: 'FALHA DE INFRAESTRUTURA', detalhe: 'decisão de relevância ausente ou inválida (' + JSON.stringify(rodar ?? null) + '); o teste não pode ser dispensado por omissão', codigo: 3};
  if (rodar === 'false') {
    const rodou = [e.PREPARO, e.MONTAGEM].some(x => x && x !== 'skipped') || [e.CONTROLE, e.SUITE].some(x => x !== undefined && x !== '');
    if (rodou) return {estado: 'FALHA DE INFRAESTRUTURA', detalhe: 'dispensado pela relevância, mas passos do teste rodaram: o workflow está incoerente', codigo: 3};
    return {estado: 'DISPENSADO', detalhe: 'todas as alterações estão na lista de dispensáveis (ver "Relevância" no resumo)', codigo: 0};
  }
  if (e.PREPARO !== 'success') return {estado: 'FALHA DE INFRAESTRUTURA', detalhe: 'instalação do Playwright/Chromium: ' + (e.PREPARO || 'não executada'), codigo: 3};
  if (e.MONTAGEM !== 'success') return {estado: 'EXECUTADO E REPROVADO', detalhe: 'as correções por área não se aplicam sobre a referência (conflito ou SHA-256) — ver o passo de montagem', codigo: 1};
  const cod = (nome, v) => v === '0' ? null : v === '1' ? {estado: 'EXECUTADO E REPROVADO', detalhe: nome + ' reprovou', codigo: 1} : {estado: 'FALHA DE INFRAESTRUTURA', detalhe: nome + ' terminou sem resultado (código ' + JSON.stringify(v ?? null) + ')', codigo: 3};
  const ctl = cod('controles negativos', e.CONTROLE); if (ctl && ctl.codigo === 3) return ctl;
  const sui = cod('suíte nas páginas íntegras', e.SUITE); if (sui && sui.codigo === 3) return sui;
  if (ctl || sui) return {estado: 'EXECUTADO E REPROVADO', detalhe: [ctl, sui].filter(Boolean).map(x => x.detalhe).join('; '), codigo: 1};
  return {estado: 'EXECUTADO E APROVADO', detalhe: 'controles negativos detectaram os 5 defeitos e a suíte passou a 360 e 390 px', codigo: 0};
}
module.exports = {classificar};
if (require.main === module) {
  const r = classificar(process.env);
  console.log('ESTADO: ' + r.estado + ' — ' + r.detalhe);
  console.log((r.codigo ? '::error title=fumaca::' : '::notice title=fumaca::') + r.estado + ' — ' + r.detalhe);
  if (process.env.GITHUB_STEP_SUMMARY) require('node:fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n### Resultado: ' + r.estado + '\n\n' + r.detalhe + '\n');
  process.exit(r.codigo);
}
