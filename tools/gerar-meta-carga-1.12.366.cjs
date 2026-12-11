'use strict';
// Gera o 1.12.366 a partir do pacote assinado 1.12.365.
// Pedido da Silvana (11/12/2026): mostrar a meta de carga dentro do campo branco,
// logo abaixo do peso realizado; a classificação Técnica permanece separada.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const VERSION = '1.12.366', SEQUENCE = 472;
const BASE_VERSION = '1.12.365', BASE_SEQUENCE = 471;
const BASE_SHA = '200217c926b81060579a408a9237e3d1019e689f651a3a3de22354ca1c50a79d';
const TITLE = 'Mostrar meta de carga abaixo do peso';
const SUMMARY = 'Mostra a meta de carga no campo branco, abaixo do peso realizado.';
const NOTES = 'Na tela de execução do aluno, cada carga passa a mostrar sua meta logo abaixo do peso, dentro do campo branco (ex.: 40 kg e Meta: 45 kg). A classificação Técnica continua sendo definida exclusivamente pela prescrição.';

function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.365');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const html = files['index.html'];
  const cssOld = '.ex-weight{display:flex;position:relative;align-items:center;margin:0 4px;background:#fff;border-radius:8px;';
  const cssNew = '.ex-weight{display:flex;flex-direction:column;position:relative;align-items:stretch;margin:0 4px;background:#fff;border-radius:8px;';
  assert.equal(html.split(cssOld).length, 2, 'CSS de carga não encontrado exatamente uma vez');
  let next = html.replace(cssOld, cssNew);
  const goalCss = '.ex-load-goal{display:block;width:100%;padding:0 3px 3px;text-align:center;color:#8b3f78;font-size:calc(10px * var(--ex-scale));font-weight:800;line-height:1.1;white-space:nowrap}.ex-load-goal[hidden]{display:none}';
  const cssAnchor = '.ex-weight span{position:absolute;';
  assert.equal(next.split(cssAnchor).length, 2, 'âncora CSS do campo de carga não encontrada');
  next = next.replace(cssAnchor, goalCss + cssAnchor);
  const oldRe = /exSetRowsMarkup=function\(e,o,n\)\{[\s\S]*?\},exPairWeightMarkup=function/;
  const replacement = 'exLoadGoalText=function(e){const t=Number(String(e??"").replace(",","."));if(!Number.isFinite(t)||t<=0)return"20 kg";const o=t+5;return(Number.isInteger(o)?String(o):String(Math.round(10*o)/10))+" kg"},exSetRowsMarkup=function(e,o,n){const r=exercisesFor(exActiveId)[e],a=exChecks(o,e,r.sets),s=exLoads(o,exActiveId,e,r.sets),i=n&&"student"===t()?.role;return r.rows.map((t,o)=>\'<div class="ex-load-row"><div class="ex-num">\'+(o+1)+\'</div><div class="ex-reps">\'+htmlSafe(t.reps)+"<small>Meta: "+htmlSafe(t.reps)+\'</small></div><label class="ex-weight"><input type="number" step="0.5" min="0" max="1000" inputmode="decimal" aria-label="Carga de \'+htmlSafe(r.name)+" na série "+(o+1)+\'" value="\'+(s[o]??"")+\'" \'+(!i||a[o]?"disabled":"")+\' onchange="saveExerciseLoad(\'+e+","+o+",this.value)"><span>kg</span><small class="ex-load-goal">Meta: \'+exLoadGoalText(s[o]) +\' </small></label><button class="ex-check\'+(a[o]?" checked":"")+\'" type="button" onclick="toggleExerciseSet(\'+e+","+o+\')" aria-label="\'+(a[o]?"Desmarcar":"Concluir")+" série "+(o+1)+\'" \'+(i?"":"disabled")+">\'+(a[o]?exSvg("check"):"")+\'</button></div>\').join("")},';
  assert.equal((next.match(/exSetRowsMarkup=function\(e,o,n\)\{/g) || []).length, 1, 'renderizador das séries não encontrado exatamente uma vez');
  assert(oldRe.test(next), 'fim do renderizador das séries não encontrado');
  next = next.replace(oldRe, replacement + 'exPairWeightMarkup=function');
  files['index.html'] = next;
  for (const f of ['professor.html', 'avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const base = path.join(root, 'AgendaPersonal-1.12.365-Tipo-De-Serie-Pela-Prescricao-Para-Revisar.agenda.json');
  const out = path.join(root, 'AgendaPersonal-1.12.366-Meta-De-Carga-Para-Revisar.agenda.json');
  const json = JSON.stringify(gerar(base));
  fs.writeFileSync(out, json, { flag: 'wx' });
  console.log(out, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar };
