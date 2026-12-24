'use strict';
// Regras do pet (bloco ap-student-mascot-model): itens novos do jogo. Cada troca precisa casar exatamente uma vez com o bloco da referência.
const NOVOS = {
  comida: [
    ['melon', 'Melancia gelada', 30, 'Três fatias, para os dias quentes.'],
    ['fish', 'Peixe fresco', 40, 'Dois peixes sobre folhas verdes.'],
    ['meat', 'Coxa assada', 45, 'Dourada, com folhas verdes.']
  ],
  brinquedo: [
    ['basket', 'Bola de basquete', 120, 'Quica alto. Ele traz com o focinho.'],
    ['beach', 'Bola de praia', 150, 'Leve, voa devagar.'],
    ['yarn', 'Novelo de lã', 180, 'Rola pouco, boa de empurrar.']
  ],
  head: [
    ['cap', 'Boné', 150, 'Aba curva e halter bordado.'],
    ['beanie', 'Gorro de lã', 140, 'Tricô grosso com pompom.'],
    ['bow', 'Laço', 90, 'Rosa, preso na orelha.'],
    ['crown', 'Coroa', 400, 'Dourada, com pedras coloridas.']
  ],
  face: [['shades', 'Óculos escuros', 150, 'Armação preta.']],
  neck: [
    ['bandana', 'Bandana', 100, 'Vermelha, amarrada no pescoço.'],
    ['bowtie', 'Gravata-borboleta', 90, 'Azul de bolinhas.'],
    ['medal', 'Medalha', 200, 'Dourada, com fita verde e amarela.']
  ]
};
const item = kind => ([id, name, price, copy]) => `{id:${JSON.stringify(id)},name:${JSON.stringify(name)},kind:${JSON.stringify(kind)},price:${price},copy:${JSON.stringify(copy)}}`;
function troca(t, de, para) { const n = t.split(de).length - 1; if (n !== 1) throw Error(`modelo: trecho aparece ${n}x: ${de.slice(0, 90)}`); return t.replace(de, () => para); }
module.exports = function (t) {
  const l = k => NOVOS[k === 'food' ? 'comida' : k === 'toy' ? 'brinquedo' : k].map(item(k)).join(',') + ',';
  t = troca(t, '{id:"ball",name:"Bola de brincar",kind:"toy",price:80,copy:"Um brinquedo para usar sempre."},{id:"band",', l('food') + '{id:"ball",name:"Bola de tênis",kind:"toy",price:0,copy:"Cabe na boca: ele busca e traz."},' + l('toy') + '{id:"band",');
  t = troca(t, '{id:"shirt",name:"Camiseta de treino",kind:"body",price:180,copy:"Uma camiseta feita para cada fase."}', l('head') + l('face') + l('neck') + '{id:"shirt",name:"Camiseta de treino",kind:"body",price:180,copy:"Na cor do seu app, com halter no peito."}');
  t = troca(t, 'copy:"Um lanche para o seu companheiro."', 'copy:"Maçã, morango, banana e mirtilo."');
  t = troca(t, 'copy:"Sirva uma refeição ao seu mascote."', 'copy:"Arroz, frango, cenoura e ervilha."');
  t = troca(t, 'copy:"Um detalhe nas cores do seu app."', 'copy:"De treino, na cor do seu app."');
  t = troca(t, 'copy:"Para os momentos de descanso."', 'copy:"Azul, com capuz e cordão."');
  // lugares de vestir: cabeça, rosto, pescoço e corpo
  t = troca(t, 'E=Object.freeze(["pose-alligator-sit"', 'V=Object.freeze(["head","face","neck","body"]),Q=f.filter(a=>a.kind==="food").map(a=>a.id),E=Object.freeze(["pose-alligator-sit"');
  t = troca(t, 'owned:["home-yard"],food:{fruit:0,bowl:0},equipped:{head:"",body:"",home:"home-yard"}', 'owned:["ball","home-yard"],food:Object.fromEntries(Q.map(s=>[s,0])),equipped:{head:"",face:"",neck:"",body:"",home:"home-yard"}');
  t = troca(t, 'o.kind!=="food"&&(o.id==="home-yard"||i.includes(o.id))', 'o.kind!=="food"&&(o.price===0||i.includes(o.id))');
  t = troca(t, 'for(const o of["fruit","bowl"])s.food[o]', 'for(const o of Q)s.food[o]');
  t = troca(t, 'for(const o of["head","body"])s.equipped[o]', 'for(const o of V)s.equipped[o]');
  t = troca(t, '["head","body"].includes(i)?(e.equipped[i]=""', 'V.includes(i)?(e.equipped[i]=""');
  // comprar e servir no mesmo toque vira uma linha só no histórico
  t = troca(t, 'e.food[i]?(e.food[i]--,k(e,"Serviu "+n.name.toLocaleLowerCase("pt-BR"),o),', 'e.food[i]?(e.food[i]--,e.events[0]?.at===o||k(e,"Serviu "+n.name.toLocaleLowerCase("pt-BR"),o),');
  // pose especial é outra ilustração: a roupa aparece na pose original e na cena de brincar
  t = troca(t, 'message:d.name+" aplicada a "+e.name+"."', 'message:d.name+" aplicada a "+e.name+"."+Y(e)');
  t = troca(t, 'message:n.name+" comprada e aplicada."', 'message:n.name+" comprada e aplicada."+Y(e)');
  t = troca(t, 'function k(a,r,s){', 'function Y(a){return a.poses[a.species]&&V.some(r=>a.equipped[r])?" A roupa aparece na pose original e ao brincar.":""}function k(a,r,s){');
  return t;
};
module.exports.NOVOS = NOVOS;
