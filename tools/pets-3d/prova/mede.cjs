// Mede o movimento sem navegador: junta descolada, pata que escorrega, osso que muda de tamanho, giro que deforma, pata dentro do chão
const fs=require('fs'),path=require('path'),X=require('../motor/mexe.js'),B=path.join(__dirname,'../dados/corpos');
const pulo=(v0,g)=>{const S={};return(t,bi)=>{const T=t-1;if(T<0)return{};if(T<.16)return{agacha:X.suave(0,.13,T)};const q=T-.16,tv=2*v0/g;if(q<tv)return{noAr:true,vAlt:v0-g*q,alt:v0*q-g*q*q/2};if(!S.p){S.p=1;bi.pouso(5.2);}return{};};};
const R={parado:()=>()=>({}),anda:()=>()=>({v:1}),corre:()=>()=>({v:1,corre:1}),arco:()=>()=>({v:1,w:1.0}),vira:()=>()=>({w:2.2}),pula:()=>pulo(6.4,16),senta:()=>t=>({senta:t>1?1:0}),deita:()=>t=>({deita:t>1?1:0}),come:()=>t=>({baixa:t>1?1:0}),espreguica:()=>t=>({estica:t>1&&t<3.4?1:0}),freia:()=>t=>({v:t<2?1:0,corre:t<2?1:0}),'anda e vira':()=>t=>({v:t<2?1:.0,w:t>2?-2:0})};
const n9=fs.readdirSync(B).filter(f=>/\.json$/.test(f)).map(f=>f.slice(0,-5)),lin=[];
for(const n of n9){const m=JSON.parse(fs.readFileSync(path.join(B,n+'.json'),'utf8')),J=X.JEITO[m.especie];
 for(const[r,cria]of Object.entries(R)){const bi=X.criar(m),f=cria(),dt=1/120;let falta=0,desl=0,tam=0,orto=0,fundo=0,psi=0,x=0,z=0;const ant={},qf={};
  for(let t=0;t<5;t+=dt){const c={v:0,w:0,corre:0,...f(t,bi)};if(c.v)c.v*=(c.corre?J.corre*J.cadC:J.passo*J.cad)*bi.e.ALTO;bi.passa(dt,c);x+=Math.sin(psi)*c.v*dt;z+=Math.cos(psi)*c.v*dt;psi+=c.w*dt;if(t<.6)continue;
   for(const p of bi.pernas){if(p.falta>falta){falta=p.falta;qf.k=p.k,qf.i=p.i;qf.t=t.toFixed(2);qf.f=(X.frac(bi.e.fase)).toFixed(2);}const w=[x+p.p[0]*Math.cos(psi)+p.p[2]*Math.sin(psi),z+p.p[2]*Math.cos(psi)-p.p[0]*Math.sin(psi)];if(!p.ar&&ant[p.i]&&!c.noAr&&!c.senta&&!c.deita){desl=Math.max(desl,Math.hypot(w[0]-ant[p.i][0],w[1]-ant[p.i][1]));}ant[p.i]=p.ar?null:ant[p.i]||w;
    const T=bi.T,b=p.b;for(let i=1;i<b.length-(p.tras?1:0);i++){const d=X.comp(X.sub(T[b[i]],T[b[i-1]]));tam=Math.max(tam,Math.abs(d/p.L[i-1]-1));}}
   for(const g of bi.G){const d=[0,1,2].map(i=>g[i]*g[i]+g[3+i]*g[3+i]+g[6+i]*g[6+i]);orto=Math.max(orto,...d.map(v=>Math.abs(v-1)));}}
  lin.push([n,r,falta/m.s,desl,tam,orto,qf]);}}
const mx=(i,f)=>{const l=lin.filter(f||(()=>true)).sort((a,b)=>b[i]-a[i]);return l.slice(0,7).map(l=>l[0]+' '+l[1]+' '+l[i].toFixed(4)+(i===2?' '+JSON.stringify(l[6]):'')).join('\n   ');};
console.log('junta descolada (cabeças):\n   '+mx(2)+'\npata que escorrega (unid):\n   '+mx(3)+'\nosso muda de tamanho:\n   '+mx(4)+'\ngiro deforma:\n   '+mx(5));
