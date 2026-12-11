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
  const goalCss = '.ex-weight::after{content:"Meta: " attr(data-meta);display:block;width:100%;padding:0 3px 3px;box-sizing:border-box;text-align:center;color:#8b3f78;font-size:calc(10px * var(--ex-scale));font-weight:800;line-height:1.1;white-space:nowrap}';
  const cssAnchor = '.ex-weight span{position:absolute;';
  assert.equal(next.split(cssAnchor).length, 2, 'âncora CSS do campo de carga não encontrada');
  next = next.replace(cssAnchor, goalCss + cssAnchor);
  const oldRe = /exSetRowsMarkup=function\(e,o,n\)\{[\s\S]*?\},exPairWeightMarkup=function/;
  const baseRows = oldRe.exec(base.files['index.html']);
  assert(baseRows, 'renderizador base das séries não encontrado');
  const originalRows = baseRows[0].replace(/,exPairWeightMarkup=function$/, '');
  const replacement = 'exLoadGoalText=function(e){const t=Number(String(e??"").replace(",","."));if(!Number.isFinite(t)||t<=0)return"20 kg";const o=t+5;return(Number.isInteger(o)?String(o):String(Math.round(10*o)/10))+" kg"},' + originalRows + ',exSetRowsMarkupBase=exSetRowsMarkup,exSetRowsMarkup=function(e,o,n){let t=0;return exSetRowsMarkupBase(e,o,n).replace(/<label class="ex-weight">/g,()=>\'<label class="ex-weight" data-meta="\'+exLoadGoalText(exLoads(o,exActiveId,e,exercisesFor(exActiveId)[e].sets)[t++])+\'">\')},';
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
