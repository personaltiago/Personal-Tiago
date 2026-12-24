// Junta o esqueleto original com o registro elástico das pelagens: um esqueleto por ilustração, já em coordenadas 0..1 da imagem.
const fs=require('fs'),path=require('path');globalThis.document={createElement(){throw 1}};
const RIG=require('../motor/esqueleto.js'),M=require('../motor/motor.js');
const campo=JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(__dirname,'campo.json.gz'))));
const n4=v=>Math.round(v*1e4)/1e4;
function mapa(c){const G=c.length-1;return(x,y)=>{const a=Math.min(Math.max(x,0),1)*G,b=Math.min(Math.max(y,0),1)*G,i=Math.min(G-1,Math.floor(a)),j=Math.min(G-1,Math.floor(b)),u=a-i,v=b-j,p=(k)=>(c[j][i][k]*(1-u)+c[j][i+1][k]*u)*(1-v)+(c[j+1][i][k]*(1-u)+c[j+1][i+1][k]*u)*v;return[p(0)+(x-Math.min(Math.max(x,0),1)),p(1)+(y-Math.min(Math.max(y,0),1))]}}
// h: cabeça em 3D [u,v,tamanho,giro]; g: colarinho [u,v,tamanho,giro] — referência para encaixar acessórios (giro no espaço do pet, que olha para a direita)
const H3=JSON.parse(fs.readFileSync(path.join(__dirname,'cabeca3d.json'))),PS=JSON.parse(fs.readFileSync(path.join(__dirname,'pescoco.json')));
// v: molde das roupas em % da imagem — gola (nuca→peito), barra (lombo→barriga) e o fim das mangas da camiseta (c) e do moletom (m), perna de cá e de lá
const RP=JSON.parse(fs.readFileSync(path.join(__dirname,'roupa.json'))),pc=a=>a.map(v=>v/100);
function encaixes(b,k){const q=RP[k];b.v={gola:pc(q.gola),barra:pc(q.barra),c:q.c.map(pc),m:q.m.map(pc)};const h=H3[k],p=PS[k];b.h3=[h.cx,h.cy,h.s,h.roll];b.g3=[b.meio+p[0]*b.lado,b.chao-p[1],p[2],p[3]];return b}
function levaEncaixe(e,f,lado){const[x,y,s,a]=e,d=s*.8,c=f(x,y),q=f(x+Math.cos(a)*d*lado,y-Math.sin(a)*d),t=f(x-Math.cos(a)*d*lado,y+Math.sin(a)*d),u=f(x-Math.sin(a)*d*lado,y-Math.cos(a)*d),w=[(q[0]-t[0])*lado,-(q[1]-t[1])];return[...c,s*(Math.hypot(...w)/(2*d)*.6+Math.hypot(u[0]-c[0],u[1]-c[1])/d*.4),Math.atan2(w[1],w[0])]}
function leva(r,f){const P=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(...f(a[i],a[i+1]));return o},esc=(x,y)=>{const e=.03,a=f(x-e,y),b=f(x+e,y),c=f(x,y-e),d=f(x,y+e);return{x:Math.hypot(b[0]-a[0],b[1]-a[1])/(2*e),y:Math.hypot(d[0]-c[0],d[1]-c[1])/(2*e),g:Math.atan2(b[1]-a[1],b[0]-a[0])}};
 const o={lado:r.lado,pernas:{}};for(const[k,p]of Object.entries(r.pernas)){const pt=f(...p.pata);const q={corte:P(p.corte),y0:f(p.pata[0],p.y0)[1],pata:pt};if(p.poli)q.poli=P(p.poli);if(p.segue)q.segue=P(p.segue);if(p.doador){const m=p.doador,cx=m.poli.filter((_,i)=>i%2===0).reduce((a,b)=>a+b)/(m.poli.length/2),cy=.9,A=f(cx,cy),B=f(cx+m.dx,cy+m.dy);q.doador={poli:P(m.poli),dx:B[0]-A[0],dy:B[1]-A[1],escuro:m.escuro}}o.pernas[k]=q}
 if(r.tira)o.tira=P(r.tira);if(r.cauda){const e=esc(...r.cauda.base);o.cauda={poli:P(r.cauda.poli),base:P(r.cauda.base),ponta:P(r.cauda.ponta),comp:r.cauda.comp*(e.x+e.y)/2}}
 const c=r.cabeca,e=esc(...c.c);o.cabeca={c:P(c.c),r:[c.r[0]*e.x,c.r[1]*e.y],pescoco:P(c.pescoco),nariz:P(c.nariz),boca:P(c.boca),queixo:P(c.queixo),orelhas:P(c.orelhas),olhos:[]};
 for(let i=0;i<c.olhos.length;i+=5){const[x,y,a,b,g]=c.olhos.slice(i,i+5),q=esc(x,y);o.cabeca.olhos.push(...f(x,y),a*q.x,b*q.y,g+q.g)}
 const pes=Object.values(o.pernas).map(p=>p.pata),x0=r.meio-r.w/2,x1=r.meio+r.w/2,ch=f(r.pernas.NF.pata[0],r.chao);o.chao=ch[1];const L=f(x0,.6),R=f(x1,.6),T=f(r.cabeca.c[0],r.chao-r.h);o.meio=(L[0]+R[0])/2;o.w=R[0]-L[0];o.h=ch[1]-T[1];o.h3=levaEncaixe(r.h3,f,r.lado);o.g3=levaEncaixe(r.g3,f,r.lado);o.v={gola:P(r.v.gola),barra:P(r.v.barra),c:r.v.c.map(P),m:r.v.m.map(P)};return o}
const arred=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?n4(v):v));
const COR={kitten:['black','white','ginger','tabby','calico'],wolf:['black','white','sand',null,'brown'],capybara:[null,'chocolate','sand','ash','ivory']},R={};
for(const[k,r]of Object.entries(RIG)){const b=encaixes(M.naImagem(r),k);R[k+'/original']=arred(b);const[sp,ph]=k.split('/');COR[sp].forEach((c,i)=>{if(c)R[`${sp}/${ph}/${c}`]=arred(leva(b,mapa(campo[`${sp}/${ph}/${i}`])))})}
const fino=path.join(__dirname,'olhos.json');if(fs.existsSync(fino))for(const[k,v]of Object.entries(JSON.parse(fs.readFileSync(fino))))if(!k.endsWith('/original'))R[k].cabeca.olhos=v;
fs.writeFileSync(path.join(__dirname,'../dados/rigs.json'),JSON.stringify(R));console.log(Object.keys(R).length,'esqueletos',JSON.stringify(R).length,'bytes',require('zlib').gzipSync(JSON.stringify(R)).length,'gz');
