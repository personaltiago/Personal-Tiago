'use strict';
// Refinamento final do 1.12.388 (pedido do Tiago em 18/12, depois das capturas). Aplicado pelo tools/gerar-388.cjs DEPOIS dos cinco
// PRs e das guardas. Só texto e apresentação; nenhuma regra de gravação, cálculo de evolução, descanso, alarme ou Financeiro muda.
//
//   H1  Histórico do professor (tela e PDF), "séries realizadas": o tipo vem do registro (unit 'seconds' de cada série), nunca do nome.
//       Só tempo: Série | Tempo realizado, sem coluna de carga; prescrição (séries × tempo) e tempo total realizado.
//       Tempo com carga: Série | Tempo realizado | Carga, com o mesmo resumo. Convencional: Série | Repetições | Carga (como antes).
//       Misto (séries por repetição e por tempo no mesmo exercício): Rep. / tempo. Some só os segundos de séries feitas e válidas.
//       Corrige também a quebra "Repetiçõe/s / tempo" do cabeçalho antigo.
//   N1  Duração da sessão deixa de se chamar "Tempo realizado"/"Tempo registrado"/"Tempo:" (agora "Duração do treino" e
//       "Duração dos treinos"); "Tempo realizado" fica só para os segundos dos exercícios. Rótulos do cardio não mudam.
//   N2  "Cargas por exercício" (que já reúne carga, tempo das séries e cardio) passa a "Evolução por exercício"; no PDF, as colunas
//       "Primeira/Última carga" passam a "Primeiro/Último registro" e a unidade dos gráficos deixa de dizer só kg.
const assert = require('node:assert/strict');

function troca(html, de, para, rotulo) {
  const n = html.split(de).length - 1;
  assert.equal(n, 1, 'refinamento ' + rotulo + ': trecho esperado ' + n + ' vezes (precisa ser 1): ' + de.slice(0, 120));
  return html.replace(de, () => para);
}

// Função comum ao HTML e ao PDF: classifica pelo registro e soma só segundos de séries feitas.
const RESUMO = `const seriesSummary=ex=>{
    const rows=ex.performedSets,sec=r=>r?.unit==='seconds',timed=rows.every(sec),mixed=!timed&&rows.some(sec);
    const loaded=r=>{const v=String(r?.load??'').trim();return !!v&&!window.APTimedSeries?.noLoad(v)};
    const seconds=r=>{const n=Number(r?.seconds??r?.reps);return sec(r)&&r.done!==false&&Number.isInteger(n)&&n>=1&&n<=86400?n:0};
    const counted=rows.filter(r=>seconds(r)>0).length,total=rows.reduce((sum,r)=>sum+seconds(r),0),p=ex.prescribed||{};
    const withLoad=rows.some(loaded),plannedLoad=String(p.load??'').trim();
    const prescribed=(timed||mixed)&&p.sets&&p.reps?p.sets+' '+(String(p.sets)==='1'?'série':'séries')+' × '+p.reps+(withLoad&&plannedLoad&&!window.APTimedSeries?.noLoad(plannedLoad)?', carga '+plannedLoad:''):'';
    const text=timed||mixed?[prescribed?'Prescrito: '+prescribed:'',counted?'Realizado: '+counted+' '+(counted===1?'série':'séries'):'',counted?'Tempo total realizado: '+total+' s':''].filter(Boolean).join(' · '):'';
    return {timed,mixed,load:!timed||withLoad,head:timed?'Tempo realizado':mixed?'Rep. / tempo':'Repetições',text,total,counted};
  };
  const seriesValue=row=>window.APTimedSeries?APTimedSeries.rowText(row):String(row.reps);
  const seriesLoad=(row,kind)=>String(row.load??'').trim()||(kind.timed?'—':'Não informada');`;

const HTML_ANTES = "const detail=detailed(record).map(ex=>`<section class=\"ws-series-report\"><h5>${hesc(ex.name)} · séries realizadas</h5><table><thead><tr><th>Série</th><th>Repetições / tempo</th><th>Carga</th></tr></thead><tbody>${ex.performedSets.map(row=>`<tr><td>${row.round}</td><td>${window.APTimedSeries?APTimedSeries.rowText(row):row.reps}</td><td>${hesc(row.load||'Não informada')}</td></tr>`).join('')}</tbody></table>${ex.legacyAggregate?`<p class=\"note\">${hesc(earlierText(ex))}</p>`:''}</section>`).join('');";
// Larguras na própria tabela: as regras antigas .workout-log th:first-child{width:40%} e th:not(:first-child){width:20%}
// (table-layout:fixed) quebravam "Tempo realizado"/"Repetições" em 320 px. Série fica estreita; as outras dividem o resto.
const HTML_DEPOIS = "const detail=detailed(record).map(ex=>{const kind=seriesSummary(ex);return `<section class=\"ws-series-report\" data-series-kind=\"${kind.timed?'tempo':kind.mixed?'misto':'repeticoes'}\"><h5>${hesc(ex.name)} · séries realizadas</h5>${kind.text?`<p class=\"note ws-series-summary\">${hesc(kind.text)}</p>`:''}<table><thead><tr><th style=\"width:4.5em\">Série</th><th style=\"width:auto\">${kind.head}</th>${kind.load?'<th style=\"width:auto\">Carga</th>':''}</tr></thead><tbody>${ex.performedSets.map(row=>`<tr><td>${row.round}</td><td>${hesc(seriesValue(row))}</td>${kind.load?`<td>${hesc(seriesLoad(row,kind))}</td>`:''}</tr>`).join('')}</tbody></table>${ex.legacyAggregate?`<p class=\"note\">${hesc(earlierText(ex))}</p>`:''}</section>`}).join('');";

const PDF_ANTES = "for(const ex of detailed(record)){pdf.ensure(100,title);pdf.paragraph(ex.name+' · séries realizadas',{size:11,bold:true,gap:7,context:title});pdf.table(['Série','Repetições / tempo','Carga usada'],ex.performedSets.map(row=>[String(row.round),(window.APTimedSeries?APTimedSeries.rowText(row):String(row.reps)),row.load||'Não informada']),[width*.16,width*.36,width*.48],{context:title});";
const PDF_DEPOIS = "for(const ex of detailed(record)){const kind=seriesSummary(ex);pdf.ensure(100,title);pdf.paragraph(ex.name+' · séries realizadas',{size:11,bold:true,gap:7,context:title});if(kind.text)pdf.paragraph(kind.text,{size:9.5,gap:6,context:title});pdf.table(kind.load?['Série',kind.head,'Carga usada']:['Série',kind.head],ex.performedSets.map(row=>kind.load?[String(row.round),seriesValue(row),seriesLoad(row,kind)]:[String(row.round),seriesValue(row)]),kind.load?[width*.16,width*.36,width*.48]:[width*.30,width*.70],{context:title});";

const PROFESSOR = [
  ['H1 resumo', "  const earlierText=ex=>ex.legacyAggregate?", RESUMO + "\n  const earlierText=ex=>ex.legacyAggregate?"],
  ['H1 tela', HTML_ANTES, HTML_DEPOIS],
  ['H1 PDF', PDF_ANTES, PDF_DEPOIS],
  ['N1 finalizar treino', '<div class="workout-execution-time"><span>Tempo realizado</span>', '<div class="workout-execution-time"><span>Duração do treino</span>'],
  ['N1 gráfico da duração', "workoutProgressChartCard(model.duration,'Tempo realizado','min'", "workoutProgressChartCard(model.duration,'Duração do treino','min'"],
  ['N1 PDF gráfico da duração', "pdf.chart(model.duration,{title:'Tempo realizado por sessão'", "pdf.chart(model.duration,{title:'Duração do treino por sessão'"],
  ['N1 resumo do período', '<div><small>Tempo registrado</small>', '<div><small>Duração dos treinos</small>'],
  ['N1 resumo do mês', '<div><small>Tempo registrado no mês</small>', '<div><small>Duração dos treinos no mês</small>'],
  ['N1 PDF resumo', "['Tempo registrado',model.duration.length", "['Duração dos treinos',model.duration.length"],
  ['N1 sessão', '<span>Tempo: <strong>${hesc(workoutProgressCompactDuration(seconds))}</strong></span>', '<span>Duração do treino: <strong>${hesc(workoutProgressCompactDuration(seconds))}</strong></span>'],
  ['N1 PDF sessão', ' exercícios · Tempo: ${workoutProgressCompactDuration(seconds)}', ' exercícios · Duração do treino: ${workoutProgressCompactDuration(seconds)}'],
  ['N2 seção', '<section class="workout-progress-exercises"><h4>Cargas por exercício</h4>', '<section class="workout-progress-exercises"><h4>Evolução por exercício</h4>'],
  ['N2 PDF título', "pdf.newPage();pdf.heading('Cargas por exercício');pdf.paragraph('Primeira e última carga numérica em kg no período.", "pdf.newPage();pdf.heading('Evolução por exercício');pdf.paragraph('Primeiro e último registro numérico no período: carga em kg, tempo das séries em segundos e cardio em minutos."],
  ['N2 PDF tabela', "pdf.table(['Exercício / treino / ficha','Primeira carga','Última carga','Variação'],model.groups.map(workoutProgressComparisonCells),[width*.44,width*.18,width*.18,width*.20],{context:'Cargas por exercício'});", "pdf.table(['Exercício / treino / ficha','Primeiro registro','Último registro','Variação'],model.groups.map(workoutProgressComparisonCells),[width*.44,width*.18,width*.18,width*.20],{context:'Evolução por exercício'});"],
  ['N2 PDF gráficos', "pdf.newPage();pdf.heading('Gráficos das cargas');pdf.paragraph('Todos os exercícios com ao menos duas cargas numéricas no período. Unidade: kg.", "pdf.newPage();pdf.heading('Gráficos por exercício');pdf.paragraph('Todos os exercícios com ao menos dois registros numéricos no período. Unidade: kg para carga, segundos para exercícios por tempo e minutos para cardio."],
  ['N2 PDF gráficos (quebra de página)', "pdf.ensure(207,'Gráficos das cargas')", "pdf.ensure(207,'Gráficos por exercício')"],
  // Cartão-resumo da sessão no celular (rótulo de cada célula): exercício por tempo mostrava "Repetições: 74 s".
  ['H2 rótulo do resumo', "<td data-label=\"Repetições\">${hesc(ex.reps||'—')}</td>", "<td data-label=\"${ex.unit==='seconds'||ex.performedSets?.some(r=>r.unit==='seconds')?'Tempo (última série)':'Repetições'}\">${hesc(ex.reps||'—')}</td>"],
  // Eixo dos gráficos de evolução: com 3 dígitos e 2 decimais ("177,68") o rótulo saía pela esquerda e aparecia "77,68".
  ['G1 eixo do gráfico', 'text-anchor="end" fill="#b8a9c5" font-size="13">${hesc(workoutProgressNumber(value))}</text>', 'text-anchor="end" fill="#b8a9c5" font-size="13">${hesc(Math.abs(value)>=100?Math.round(value).toLocaleString(\'pt-BR\'):workoutProgressNumber(value))}</text>'],
];
const ALUNO = [
  ['N1 aluno: duração na tela do exercício', '<span id="exElapsedDetail">Tempo de treino: 00:00</span>', '<span id="exElapsedDetail">Duração do treino: 00:00</span>'],
  ['N1 aluno: duração no relógio do exercício', 'el("exElapsedDetail").textContent="Tempo: "+stamp;', 'el("exElapsedDetail").textContent="Duração do treino: "+stamp;'],
  ['N1 aluno: duração na lista', '<span>◷ Tempo: <b id="exListElapsed">', '<span>◷ Duração do treino: <b id="exListElapsed">'],
  ['N1 aluno: duração na evolução', "metric('Tempo registrado', timed.length ?", "metric('Duração dos treinos', timed.length ?"]
];

function aplicar(files) {
  let p = files['professor.html'], a = files['index.html'];
  for (const [r, de, para] of PROFESSOR) p = troca(p, de, para, r);
  for (const [r, de, para] of ALUNO) a = troca(a, de, para, r);
  return {...files, 'professor.html': p, 'index.html': a};
}
module.exports = {aplicar, PROFESSOR, ALUNO};
