'use strict';
// Correção pontual da inicialização da área do aluno, sobre a referência assinada 1.12.367.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const BASE = 'AgendaPersonal-1.12.367-Meta-Por-Serie-Sem-Tecnica-Para-Revisar.agenda.json';
const OUT = 'AgendaPersonal-1.12.368-Inicializacao-Aluno-Para-Revisar.agenda.json';
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
function gerar(basePath) {
  const bytes = fs.readFileSync(basePath);
  assert.equal(sha(bytes), '5717d41958ae49afbb7a5d5fb206e0f770174680f810e70afef751d54a48b7dd');
  const {agendaSignature, ...base} = JSON.parse(bytes);
  const anchor = '<script id="ap-student-ui">!function(){"use strict";if(window.__AP_PUBLIC_REGISTER)return;';
  assert.equal(base.files['index.html'].split(anchor).length, 2);
  // Os auxiliares novos eram atribuídos sem declaração em modo estrito: ReferenceError antes de APstudentUI.activate existir.
  const html = base.files['index.html'].replace(anchor, anchor + '\nlet exLoadGoalText,exSetRowsMarkupBase;');
  return {...base, version:'1.12.368', sequence:474, files:{...base.files, 'index.html':html},
    notes:'Corrige a inicialização da área do aluno após a atualização das metas. Mantém a meta abaixo da carga e o cartão Técnica oculto.',
    update:{category:'general', title:'Corrigir inicialização da área do aluno', summary:'Corrige o erro ao entrar na área do aluno após a atualização das metas.'}};
}
if(require.main===module) {
  const root=path.resolve(__dirname,'..');
  const bytes=JSON.stringify(gerar(path.join(root,BASE)));
  fs.writeFileSync(path.join(root,OUT),bytes,{flag:'wx'});
  console.log(OUT,sha(bytes));
}
module.exports={gerar,BASE,OUT};
