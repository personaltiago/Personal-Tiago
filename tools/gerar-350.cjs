'use strict';
// Gera o 1.12.350 / 456 (sem assinatura) a partir da referência 1.12.349 / 455.
// Mudança única, pedida pelo Tiago em 07/12/2026 11:01: no aluno, o fundo das abas Medidas, Peso e Composição da Evolução fica preto.
// Esse fundo é azul-marinho na imagem de referência e, com tema verde/amarelo etc., a recoloração o tornava oliva. Agora, antes de
// recolorir, os pixels de fundo (azul saturado) são escurecidos para preto; cartões (roxo/rosa), textos e ícones não mudam.
// Uso: node tools/gerar-350.cjs [pacote-1.12.349.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.350', SEQUENCE = 456, BASE_VERSION = '1.12.349';
const BASE_SHA = '3f3e10ed070868d604b8aa37ac63e448f492ab0c90e4c34ee1e192173354d004';
const TITLE = 'Evolução do aluno: fundo preto';
const SUMMARY = 'Nas abas Medidas, Peso e Composição da Evolução, o fundo passa a ser preto em qualquer cor de tema.';
const NOTES = 'Aluno, tela de Evolução: o fundo das abas Medidas, Peso e Composição fica preto (antes era azul-marinho, e com tema verde ou amarelo virava oliva). Cartões, textos, abas e a imagem de Compartilhar não mudam. Não mexe no professor, no descanso, nos alarmes, nas notificações nem nos dados. Inclui tudo do 1.12.349.';
const VELHO = `  if(accent.toLowerCase()!=='#f52283'){
    bg.onload=()=>{
      if(!root.isConnected)return;
      const c=document.createElement('canvas');c.width=w;c.height=h;
      c.getContext('2d').drawImage(bg,0,0,w,h);
      recolor341(c,accent,true);bg.onload=null;bg.src=c.toDataURL();
    };
  }`;
const NOVO = `  {
    bg.onload=()=>{
      if(!root.isConnected)return;
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const cx=c.getContext('2d');cx.drawImage(bg,0,0,w,h);
      try{const im=cx.getImageData(0,0,w,h),a=im.data,n=w*h,seen=new Uint8Array(n),st=new Int32Array(n);let sp=0; // Fundo preto (Tiago, 07/12/2026): só o azul-marinho do fundo, alcançado a partir das bordas da imagem; o interior dos cartões, textos e ícones ficam como estão
        const kf=p=>{const i=p*4,r=a[i],g=a[i+1],b=a[i+2],max=Math.max(r,g,b),d=max-Math.min(r,g,b);
          if(a[i+3]===0)return 0;if(max<8)return 1;if(d<16||b!==max)return 0;
          const hue=60*(4+(r-g)/d),wl=hue<=175?0:hue>=190?1:(hue-175)/15,wh=hue<=232?1:hue>=248?0:(248-hue)/16;return wl*wh*Math.min(1,d/max/.5);};
        const add=p=>{if(!seen[p]&&kf(p)>0){seen[p]=1;st[sp++]=p;}};
        for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
        while(sp){const p=st[--sp],i=p*4,k=kf(p),v=Math.max(a[i],a[i+1],a[i+2])*.1;
          a[i]+=(v-a[i])*k;a[i+1]+=(v-a[i+1])*k;a[i+2]+=(v-a[i+2])*k;
          const x=p%w;if(x>0)add(p-1);if(x<w-1)add(p+1);if(p>=w)add(p-w);if(p<n-w)add(p+w);}
        cx.putImageData(im,0,0);}catch(_){}
      if(accent.toLowerCase()!=='#f52283')recolor341(c,accent,true);
      bg.onload=null;bg.src=c.toDataURL();
    };
  }`;
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.349');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files };
  const html = files['index.html'];
  const a = html.indexOf('<script id="ap-evolucao-relatorio">'), e = html.indexOf('</script>', a);
  assert.ok(a > 0 && e > a, 'bloco ap-evolucao-relatorio não encontrado');
  const b = html.slice(a, e);
  assert.equal(b.split(VELHO).length, 2, 'trecho esperado uma vez');
  files['index.html'] = html.slice(0, a) + b.replace(VELHO, () => NOVO) + html.slice(e);
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.350-Fundo-Preto-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
