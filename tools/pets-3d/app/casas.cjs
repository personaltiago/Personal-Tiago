'use strict';
// As casas do pet no aplicativo: Praia, Neve e Outono (dados/ambientes, desde a 1.12.418) ao lado das seis que já existiam, que não mudam um byte.
const fs = require('node:fs'), path = require('node:path'), {troca} = require('./modelo.cjs'), D = path.join(__dirname, '../dados'), NOVAS = ['beach', 'snow', 'autumn'];
const uri = n => 'data:image/webp;base64,' + fs.readFileSync(path.join(D, 'ambientes', n + '.webp')).toString('base64'), junta = f => Object.fromEntries(NOVAS.map(n => ['home-' + n, f(n)]));
// a ilustração de uma casa nova; nada, se a casa já vinha no aplicativo
const foto = id => NOVAS.includes(id.slice(5)) ? uri(id.slice(5)) : null;
// o que o jogo sabe de cada lugar além da ilustração: o chão a mais embaixo e, no Quintal, o canto sem a casinha pintada
const lugares = () => ({...JSON.parse(fs.readFileSync(path.join(D, 'cenarios.json'), 'utf8')), ...junta(n => ({baixo: uri(n + '-baixo')}))});
// ap-mascot-home-assets (cadastro.html): as nove ilustrações. Quem comprime é o empacota.cjs, no formato das outras ilustrações do pet
const fotos = velhas => JSON.stringify({...JSON.parse(velhas), ...junta(uri)});
// ap-mascot-homes (index.html): as imagens de espera das três e a leitura do bloco comprimido. Quem carrega a arte do pet abre em fila tudo o que tem data-ap-gzip: a marca sai
// antes, para este não ser aberto duas vezes. ready() avisa quando as ilustrações estão abertas, e a tela de brincar espera por isso para não abrir com a imagem de espera
const LIA = 'hydrate:function(e){if(b)return!0;try{const a=e.getElementById("ap-mascot-home-assets");if(!a)return!1;const t=JSON.parse(a.textContent),s=["yard","bamboo","forest","lake","cabin","night"].map(n=>"home-"+n);return';
const LE = 'ready:()=>y,hydrate:function(e){return b||(y=(async()=>{try{const a=e.getElementById("ap-mascot-home-assets");if(!a)return!1;let r=a.textContent;if(a.hasAttribute("data-ap-gzip"))a.removeAttribute("data-ap-gzip"),r=await new Response(new Blob([o.APMascotAssetCodec.decode(r)]).stream().pipeThrough(new DecompressionStream("gzip"))).text();const t=JSON.parse(r),s=Object.keys(l);return';
function bloco(t) {
  t = troca(t, '},b=!1;const U=', ',' + JSON.stringify(junta(n => uri(n + '-espera'))).slice(1, -1) + '},b=!1,y=Promise.resolve(!1);const U=');
  t = troca(t, 'e.style.backgroundImage=J(a),', 'e.style.backgroundImage=J(a),e.style.backgroundOrigin="border-box",'); // o lugar vai até a borda do cartão; antes, um fio embaixo repetia o alto da ilustração
  t = troca(t, "'linear-gradient(180deg,rgba(9,19,19,.23),", "'linear-gradient(180deg,rgba(9,19,19,'+(\"home-snow\"===e.equipped?.home?.42:.23)+'),"); // o nome do pet é branco, e o céu da neve é o mais claro: ali o alto do cartão escurece um pouco mais
  return troca(troca(t, LIA, LE), '),!0)}catch{return!1}}})})(globalThis);', '),!0)}catch{return!1}})())}})})(globalThis);');
}
module.exports = {NOVAS, foto, lugares, fotos, bloco};
