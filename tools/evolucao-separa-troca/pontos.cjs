'use strict';
// Evolução separa o exercício trocado (Tiago, 22/12/2026).
//
// Defeito: ao trocar um exercício pelo "Editar" da ficha, a linha mantém o id e só muda o nome. A evolução agrupava só pelo id, então as
// cargas do exercício antigo (elevação pélvica, 80 → 100 kg) entravam no novo (chute na polia, 15 kg) como se fossem dele.
//
// Regra: mesmo id E mesmo nome = mesmo exercício. Mesmo id com outro nome = exercício trocado: o antigo fica separado, com o histórico dele.
// A comparação ignora maiúsculas, acentos, pontuação e as ligações "de/do/da/no/na/em…". Não tolera letra trocada de propósito: "cadeira
// adutora" e "cadeira abdutora" diferem em uma letra e são exercícios diferentes.
// Consequência aceita: reescrever o nome de verdade (Bike → Bicicleta ergométrica) abre uma linha nova; o histórico fica na anterior e volta
// a juntar se o nome voltar. O caso "renomeado" do PR #331 (tempo do cardio no mesmo id) segue preservado, na linha do nome antigo.
//
// Só leitura: nenhum treino, ficha, cache ou envio muda. Por isso também separa as trocas já feitas (cada treino guarda o nome do dia).
const CHAVE = `value => {
    const plain = String(value ?? '').trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-BR');
    return plain.split(/[^\\p{L}\\p{N}]+/u).filter(word => word && !/^(?:de|do|da|dos|das|no|na|nos|nas|em)$/.test(word)).join(' ') || plain;
  }`;

// Aluno: index.html / ap-progress-sync-source, função report() da Evolução.
const ALUNO = [
  [`  function report(workout, history = [], {start`,
    `  // Exercício trocado na ficha mantém o id e muda o nome: id igual com nome diferente é outro exercício.
  const nameKey = ${CHAVE};
  function report(workout, history = [], {start`],
  [`          const matches = ids.get(id) || [];
          if (matches.length === 1) item = matches[0];`,
    `          const matches = (ids.get(id) || []).filter(value => nameKey(value.name) === nameKey(record.name));
          if (matches.length === 1) item = matches[0];`],
  [`const key = 'previous:' + (id ? 'id:' + id : 'name:'`,
    `const key = 'previous:' + (id ? 'id:' + id + ':' + nameKey(record.name) : 'name:'`],
];

// Professor: professor.html / ap-teacher-student-progress, ANTES do trecho do cardio (que calcula o tempo de cada grupo já separado).
const ANCORA = `;(function(global){
 'use strict';
 // 1.12.377: no professor, o cardio entra em "Cargas por exercício"`;
const PROFESSOR = [[ANCORA, `;(function(global){
 'use strict';
 // Exercício trocado na ficha mantém o id e muda o nome: cada nome vira um grupo, com as cargas dele.
 if(typeof global.workoutProgressModel!=='function'||global.APEvolucaoSeparaTroca)return;
 const nameKey=${CHAVE.replace(/\n {2}/g, '\n ')};
 const modelo=global.workoutProgressModel;
 global.workoutProgressModel=function(){
  const model=modelo.apply(this,arguments);if(!model)return model;
  model.groups=model.groups.flatMap(group=>{
   const partes=new Map();
   for(const entry of group.entries){
    const nome=entry.exercise.name||group.name,chave=nameKey(nome);
    if(!partes.has(chave))partes.set(chave,{...group,key:group.key+'|'+chave,entries:[],points:[]});
    const parte=partes.get(chave);parte.name=nome;parte.entries.push(entry);
    if(entry.load!==null)parte.points.push({date:entry.date,value:entry.load,recordId:entry.recordId});
   }
   return [...partes.values()];
  });
  return model;
 };
 global.APEvolucaoSeparaTroca=Object.freeze({nameKey});
})(window);
${ANCORA}`]];
module.exports = {ALUNO, PROFESSOR};
