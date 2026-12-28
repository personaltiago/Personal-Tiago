'use strict';
// Regras do pet (bloco ap-student-mascot-model) sobre as da 1.12.412: peças, casinhas e ambientes novos, dois lugares de vestir a mais, a casinha que está no cenário e a cor escolhida para cada pano.
// Cada troca precisa casar exatamente uma vez com o bloco da referência. Nada do que já existe muda de nome, de preço ou de lugar.
const NOVOS = {
  head: [['straw', 'Chapéu de palha', 160, 'Trançado à mão, com fita de pano.', 1]],
  face: [['glasses', 'Óculos redondos', 130, 'Aro fininho dourado.']],
  neck: [['scarf', 'Cachecol', 130, 'Tricô macio com franjas.', 1]],
  body: [['tank', 'Regata de treino', 160, 'Cavada, com vivo nas bordas.', 1]],
  back: [['cape', 'Capa de herói', 300, 'Presa no pescoço, voa quando ele corre.', 1]],
  feet: [['socks', 'Meias', 110, 'Quatro, uma para cada pata.', 1]],
  den: [
    ['den-wood', 'Casinha de madeira', 250, 'Tábuas claras e telhado de telhinhas.'],
    ['den-tent', 'Cabaninha de pano', 300, 'Lona presa em varas de bambu.', 1],
    ['den-igloo', 'Iglu', 450, 'Blocos de neve que não derretem.'],
    ['den-mushroom', 'Casa-cogumelo', 550, 'Chapéu vermelho de pintas brancas.'],
    ['den-castle', 'Castelinho', 800, 'Pedra, duas torres e bandeirinhas.']
  ]
};
// ambientes da 1.12.418 (dados/ambientes). Na janela Casa a lista segue o preço, como já era: cada um entra antes do primeiro mais caro
const LUGARES = [
  ['home-beach', 'Praia', 400, 'Areia clara, coqueiros e um barquinho azul.', 'home-cabin'],
  ['home-autumn', 'Bosque de outono', 450, 'Folhas vermelhas pelo chão e uma ponte de madeira.', 'home-night'],
  ['home-snow', 'Pinheiros na neve', 550, 'Neve fofa, um lago gelado e montanhas ao fundo.']
];
const PANOS = ['band', 'cap', 'beanie', 'bow', 'bandana', 'bowtie', 'shirt', 'hoodie']; // o que já existia e é de pano: também troca de cor
const CORES = [['white', 'Branco', '#ece7dc'], ['black', 'Preto', '#2c2e33'], ['red', 'Vermelho', '#b3242b'], ['orange', 'Laranja', '#d9672b'], ['mustard', 'Mostarda', '#e3a136'], ['green', 'Verde', '#3f8a4d'], ['teal', 'Turquesa', '#1f8f95'], ['sky', 'Azul-claro', '#5b9fd0'], ['navy', 'Marinho', '#24467a'], ['purple', 'Roxo', '#6a4a9c'], ['pink', 'Pink', '#dd4a72'], ['rose', 'Rosa-claro', '#eaa0b4']];
const J = JSON.stringify, item = kind => ([id, name, price, copy, pano]) => `{id:${J(id)},name:${J(name)},kind:${J(kind)},price:${price},copy:${J(copy)}${pano ? ',dye:!0' : ''}}`;
function troca(t, de, para) { const n = t.split(de).length - 1; if (n !== 1) throw Error(`o trecho aparece ${n}x: ${de.slice(0, 90)}`); return t.replace(de, () => para); }
module.exports = function (t) {
  const l = k => NOVOS[k].map(item(k)).join(',') + ',';
  for (const id of PANOS) t = troca(t, `{id:${J(id)},`, `{id:${J(id)},dye:!0,`);
  t = troca(t, '{id:"shades",', l('head') + '{id:"shades",');
  t = troca(t, '{id:"bandana",', l('face') + '{id:"bandana",');
  t = troca(t, '{id:"shirt",', l('neck') + '{id:"shirt",');
  t = troca(t, '{id:"home-yard",name:', l('body') + l('back') + l('feet') + l('den') + '{id:"home-yard",name:');
  t = troca(t, 'V=Object.freeze(["head","face","neck","body"]),', `V=Object.freeze(["head","face","neck","body","back","feet"]),I=Object.freeze(${J(CORES.map(([id, name, hex]) => ({id, name, hex})))}),`);
  t = troca(t, 'equipped:{head:"",face:"",neck:"",body:"",home:"home-yard"}', 'equipped:{head:"",face:"",neck:"",body:"",back:"",feet:"",den:"",home:"home-yard"},dyes:{}');
  { const e = item('home'), fim = 'copy:"Um jardim iluminado pela lua e pelas estrelas."},'; for (const l of LUGARES) t = l[4] ? troca(t, `{id:${J(l[4])},`, `${e(l.slice(0, 4))},{id:${J(l[4])},`) : troca(t, fim, fim + e(l) + ','); }
  // o que não é seu ou não existe não fica vestido, nem no cenário, nem com cor
  t = troca(t, 'for(const o of V)s.equipped[o]=', 'for(const o of f){const e=a.dyes?.[o.id];o.dye&&s.owned.includes(o.id)&&I.some(n=>n.id===e)&&(s.dyes[o.id]=e)}for(const o of[...V,"den"])s.equipped[o]=');
  t = troca(t, 's==="remove"?V.includes(i)?', 's==="remove"?V.includes(i)||i==="den"?');
  // cor do pano: "peça:cor"; sem cor, volta à de fábrica. Não custa nada
  t = troca(t, 'if(s==="name"){', 'if(s==="dye"){const[d,g]=String(i||"").split(":");return!f.find(m=>m.id===d)?.dye||!e.owned.includes(d)||g&&!I.some(m=>m.id===g)?{ok:!1,error:"Escolha uma peça sua e uma cor da lista."}:(g?e.dyes[d]=g:delete e.dyes[d],{ok:!0,state:e})}if(s==="name"){');
  t = troca(t, 'q.APMascotModel=Object.freeze({catalog:f,', 'q.APMascotModel=Object.freeze({catalog:f,dyes:I,');
  // 1.12.414: a roupa aparece em todas as poses; o aviso de que só aparecia na original sai
  t = troca(t, 'function Y(a){return a.poses[a.species]&&V.some(r=>a.equipped[r])?" A roupa aparece na pose original e ao brincar.":""}', 'function Y(){return""}');
  return t;
};
Object.assign(module.exports, {NOVOS, LUGARES, PANOS, CORES, troca});
