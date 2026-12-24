'use strict';
// Mede, na cena de verdade, o que o Tiago apontou no corpo 2D: andar de lado, cabeça que muda de forma, perna que estica e pata que escorrega.
//   node prova/passeio.cjs [segundos simulados, padrão 240]        (nove corpos: passeio livre + pulos, corridas e voltas)
const N = +process.argv[2] || 240, F = ['wolf', 'kitten', 'capybara'].flatMap(e => ['baby', 'teen', 'adult'].map(f => e + '/' + f + '/original'));
const QUADRO = `const m=C.pet.m,x=C.pet.mexe,E=C.tela(1,0)[0]-C.tela(0,0)[0];S.n=(S.n||0)+1;
const dist=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2]),O=m.olhos,s=m.s;
// cabeça: três medidas entre pontos dela, na pose
const h=[[-.8,0,0],[.8,0,0],[0,-.7,.4],[0,.8,-.3],[0,0,.7],[0,0,-1]].map(q=>C.pet.cabeca([q[0]*s,O[1]+q[1]*s,O[2]+q[2]*s])),t3=[dist(h[0],h[1]),dist(h[2],h[3]),dist(h[4],h[5])];S.h0=S.h0||t3;S.cab=Math.max(S.cab||0,...t3.map((v,i)=>Math.abs(v/S.h0[i]-1)));
// ossos das pernas: distância entre juntas vizinhas
const L=[];for(const p of x.pernas)for(let i=1;i<p.b.length;i++)L.push(dist(x.T[p.b[i]],x.T[p.b[i-1]]));S.l0=S.l0||L;S.per=Math.max(S.per||0,...L.map((v,i)=>Math.abs(v/S.l0[i]-1)));
// rumo: ângulo entre para onde ele anda e para onde aponta (recuo conta à parte)
if(S.u!==undefined){const X=(b.u-S.u)/C.ku(),Z=(b.v-S.v)/C.chao(),d=Math.hypot(X,Z);if(d>.002){let a=Math.abs(Math.atan2(X,Z)-S.psi)%(2*Math.PI);if(a>Math.PI)a=2*Math.PI-a;if(b.vel<0)S.re=(S.re||0)+d;else{S.d=(S.d||0)+d;S.a=(S.a||0)+a*d;S.amax=Math.max(S.amax||0,a);if(Z<0)S.fundo=(S.fundo||0)+d;}}}
S.u=b.u;S.v=b.v;S.psi=b.psi;
// pata apoiada: quanto o ponto de apoio anda no gramado, em pixels da tela
S.p=S.p||[];x.pernas.forEach((p,i)=>{const c=Math.cos(b.psi),k=Math.sin(b.psi),o=p.onde,w=[b.u+(o[0]*c+o[2]*k)*C.ku(),b.v+(o[2]*c-o[0]*k)*C.chao()],fixa=!p.ar&&p.lev<.01&&!b.y&&x.e.deita<.02&&x.e.senta<.02&&x.e.baixa<.02;if(fixa&&S.p[i]){const e=Math.hypot(w[0]-S.p[i][0],w[1]-S.p[i][1])*E;S.esc=(S.esc||0)+e;S.escN=(S.escN||0)+1;S.escM=Math.max(S.escM||0,e);if(Math.abs(b.vel)>.05){S.escV=(S.escV||0)+e;S.andou=(S.andou||0)+Math.abs(b.vel)*dt*C.ku()*E;}}S.p[i]=fixa?w:null;});
const g=C.naArea(b.u,b.v);S.fora=Math.max(S.fora||0,Math.hypot(g[0]-b.u,g[1]-b.v));S.est=S.est||{};S.est[b.faz]=(S.est[b.faz]||0)+dt;
if(!isFinite(b.u+b.v+b.psi+x.T[4][1]))S.nan=1;`;
const MEDE = `const g=180/Math.PI;return {cabeca:+(S.cab*100).toFixed(4),pernas:+(S.per*100).toFixed(4),desvio:+(S.a/S.d*g).toFixed(2),desvioMax:+(S.amax*g).toFixed(1),andou:+S.d.toFixed(0),paraOFundo:+((S.fundo||0)/S.d*100).toFixed(0),recuo:+(S.re||0).toFixed(1),escorregaMax:+S.escM.toFixed(2),escorregaPorc:+(S.escV/S.andou/4*100).toFixed(2),fora:+S.fora.toFixed(3),nan:S.nan||0,tempos:Object.fromEntries(Object.entries(S.est).map(([k,v])=>[k,Math.round(v)]))}`;
module.exports = {QUADRO, MEDE};
if (require.main === module) (async () => {
  const faz = []; for (let t = 5; t < N; t += 11) { faz.push([t, 'C.pula(1)']); if (t % 33 === 5) faz.push([t + 4, 'C.vai(b.u<.6?1:.2,.62+Math.random()*.24,true)']); faz.push([t + 6, 'b.ativo=C.tempo()']); }
  const {roteiros} = require('./roteiro.cjs'), R = await roteiros(F.map((chave, i) => ({chave, semente: 11 + i * 7, lado: 40, faz, em: [N], quadro: QUADRO, mede: MEDE, tela: [390, 844]}))); let ruim = 0;
  R.forEach((r, i) => { const m = r.mede, ok = !r.erros.length && !m.nan && m.cabeca < .01 && m.pernas < .01 && m.desvio < 3 && m.fora < .05; if (!ok) ruim++; console.log((ok ? 'ok   ' : 'RUIM ') + F[i].replace('/original', '').padEnd(16), JSON.stringify(m), r.erros.join(' | ')); }); process.exit(ruim ? 1 : 0);
})();
