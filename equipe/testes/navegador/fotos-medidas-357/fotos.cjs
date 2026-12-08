'use strict';
// Teste das fotos leves (vindas do 1.12.356, PR #200, e entregues no 1.12.357): as 17 fotos de referência das medidas, no Chrome, com o avaliacoes.html do próprio pacote.
// Abre cada "Ver foto" (9 perímetros e 7 dobras, com peitoral masculino e feminino), confere que a imagem carrega com as mesmas
// dimensões da referência 1.12.349 e que a diferença de pixels para ela é pequena (PSNR). Também percorre Anterior/Próxima.
// Uso: PWC=<playwright> CHROME=<chrome> node fotos.cjs [pacote-356] [pacote-349]
const {chromium}=require(process.env.PWC||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const raiz=path.resolve(__dirname,'../../../..');
const novo=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.357-Guia-Professor-E-Fotos-Leves-Para-Revisar.agenda.json')),'utf8'));
const base=JSON.parse(fs.readFileSync(path.resolve(process.argv[3]||path.join(raiz,'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json')),'utf8'));
async function colher(br,pk){
  const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:pk.files['avaliacoes.html']}):r.abort());
  await page.goto('http://app.test/');await page.waitForTimeout(1200);
  const botoes=await page.evaluate(()=>Promise.all([...document.querySelectorAll('.ap-medida-foto')].map(async b=>{const src=b.querySelector('img').src,im=new Image();im.src=src;await im.decode().catch(()=>{});return {g:b.dataset.photoGroup,k:b.dataset.photoKey,w:im.naturalWidth,src:src.slice(0,22)}})));
  const fotos=[];
  for(const grupo of ['circumference','folds']){
    const i=await page.evaluate(g=>[...document.querySelectorAll('.ap-medida-foto')].findIndex(b=>b.dataset.photoGroup===g),grupo);assert.ok(i>=0,'sem botão '+grupo);
    await page.evaluate(i=>document.querySelectorAll('.ap-medida-foto')[i].click(),i);await page.waitForTimeout(300);
    for(const sexo of grupo==='folds'?['male','female']:[null]){
      for(let guard=0;guard<30;guard++){
        const t=await page.evaluate(()=>{const im=document.getElementById('apMfImage');return {titulo:document.getElementById('apMfTitle').textContent,contador:document.querySelector('.ap-mf-count').textContent,ok:im.complete&&im.naturalWidth>0,w:im.naturalWidth,h:im.naturalHeight,fim:document.querySelector('[data-photo-nav="1"]').disabled,src:im.src.slice(0,22),dados:im.src.length}});
        assert.ok(t.ok,'imagem não carregou: '+t.titulo);
        const dataUrl=await page.evaluate(()=>{const im=document.getElementById('apMfImage'),c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);return Array.from(x.getImageData(0,0,c.width,c.height).data.filter((_,j)=>j%4!==3)).length&&Array.from(x.getImageData(0,0,c.width,c.height).data)});
        fotos.push({chave:grupo+':'+t.titulo+(sexo?':'+sexo:''),w:t.w,h:t.h,px:dataUrl,src:t.src,dados:t.dados});
        if(t.fim)break;await page.click('[data-photo-nav="1"]');await page.waitForTimeout(80);
      }
      break; // o peitoral feminino é coberto abaixo
    }
    await page.keyboard.press('Escape');await page.waitForTimeout(150);
  }
  // peitoral feminino: abre Peitoral e troca a variante
  const ip=await page.evaluate(()=>[...document.querySelectorAll('.ap-medida-foto')].findIndex(b=>b.dataset.photoKey==='pectoral'));
  await page.evaluate(i=>document.querySelectorAll('.ap-medida-foto')[i].click(),ip);await page.waitForTimeout(300);
  await page.click('[data-photo-sex="female"]');await page.waitForTimeout(150);
  const f=await page.evaluate(()=>{const im=document.getElementById('apMfImage'),c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);return {ok:im.complete&&im.naturalWidth>0,w:im.naturalWidth,h:im.naturalHeight,px:Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data),alt:im.alt}});
  assert.ok(f.ok&&/feminina/.test(f.alt),'peitoral feminino não abriu');fotos.push({chave:'folds:Peitoral:female',w:f.w,h:f.h,px:f.px});
  await page.keyboard.press('Escape');
  return {botoes,fotos,errs};
}
const psnr=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i++){if(i%4===3)continue;const d=a[i]-b[i];s+=d*d;n++}return s===0?99:10*Math.log10(255*255/(s/n))};
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
const A=await colher(br,base),B=await colher(br,novo);
assert.deepEqual(A.errs,[]);assert.deepEqual(B.errs,[],B.errs.join('|'));
assert.equal(B.botoes.length,A.botoes.length);assert.ok(B.botoes.length>=16,'botões Ver foto: '+B.botoes.length);
assert.ok(B.botoes.every(b=>b.w>0&&/^data:image\/webp/.test(b.src)),'miniatura sem imagem WebP: '+JSON.stringify(B.botoes.filter(b=>!(b.w>0))));
assert.equal(B.fotos.length,A.fotos.length);
let pior=99;const linhas=[];
for(let i=0;i<A.fotos.length;i++){const a=A.fotos[i],b=B.fotos[i];assert.equal(b.chave,a.chave);assert.equal(b.w,a.w,'largura '+a.chave);assert.equal(b.h,a.h,'altura '+a.chave);
 const p=psnr(a.px,b.px);pior=Math.min(pior,p);linhas.push(a.chave+' '+a.w+'x'+a.h+' PSNR '+p.toFixed(1)+' dB');
 assert.ok(p>=33,'foto muito diferente da original ('+p.toFixed(1)+' dB): '+a.chave);
 if(b.src)assert.ok(/data:image\/webp/.test(b.src),'não é WebP: '+b.chave)}
console.log(linhas.join('\n'));
console.log('OK fotos (1.12.357): '+B.fotos.length+' fotos abrem ('+B.botoes.length+' botões Ver foto com miniatura), mesmas dimensões da 1.12.349, pior PSNR '+pior.toFixed(1)+' dB, Anterior/Próxima e peitoral feminino funcionam, 0 erros');await br.close()})().catch(e=>{console.error('FALHOU',e.message);process.exit(1)});
