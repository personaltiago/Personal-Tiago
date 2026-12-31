
/* Importar treino por PDF: idade, sexo, peso, estatura, objetivo e nível nas formas comuns de escrever (professor-importar-pdf-perfil). */
(function(){
 'use strict';
 if(typeof workoutImportReadPdf!=='function'||window.APPdfPerfil)return;
 const norm=workoutImportNorm,texto=workoutImportText,FIM='(?![A-Za-zÀ-ÿ])';
 const ROTULOS='nome(?: completo)?|alun[oa](?:\\(a\\))?|idade|sexo|g[eê]nero|peso(?: corporal| atual)?|altura|estatura|imc|objetivo(?: principal)?|n[ií]vel(?: final| operacional| atual| de treino)?|frequ[eê]ncia|dura[cç][aã]o(?: dispon[ií]vel)?|profiss[aã]o|local(?: de treino)?|hor[aá]rio|limita[cç][oõ]es|restri[cç][oõ]es|observa[cç][oõ]es|cardio(?: informado)?|prioridade(?: muscular)?';
 const LIGA='\\s*(?:\\((?:kg|cm|m|anos)\\)\\s*)?[:=–—-]?\\s*',re=s=>new RegExp(s,'i'),INICIO='(?:^|[^A-Za-zÀ-ÿ])';
 const IDADE=INICIO+'idade'+LIGA+'(\\d{1,3})(?!\\d)',SEXO=INICIO+'(?:sexo|g[eê]nero)'+LIGA+'(feminino|masculino|fem|masc|mulher|homem|f|m)'+FIM;
 const PESO=INICIO+'peso(?: corporal| atual)?'+LIGA+'(\\d{2,3}(?:[.,]\\d{1,2})?)(?!\\d)',MEDIDA='(\\d\\s*m\\s*\\d{2}|\\d[.,]\\d{1,2}|\\d{2,3}(?:[.,]\\d)?)(?!\\d)',ALTURA=INICIO+'(?:altura|estatura)'+LIGA+MEDIDA;
 const sexo=v=>{const k=norm(v);return /^(f|fem|feminino|mulher)$/.test(k)?'feminino':/^(m|masc|masculino|homem)$/.test(k)?'masculino':''};
 const faixa=(v,min,max)=>{const n=Number(String(v||'').replace(',','.'));return Number.isFinite(n)&&n>=min&&n<=max?String(n):''};
 const idade=v=>faixa(v,3,110),peso=v=>faixa(v,20,350);
 // Estatura sempre em centímetros: "165", "165,5", "1,65", "1.6", "1m65".
 const estatura=v=>{const t=String(v||'').replace(/\s+/g,'').replace(',','.'),m=t.match(/^(\d)m(\d{2})$/i),n=m?Number(m[1])*100+Number(m[2]):Number(t);return faixa(n>0&&n<3?Math.round(n*100):n,80,250)};
 const primeiro=(linhas,fonte,ler)=>{const r=re(fonte);for(const l of linhas){const m=l.match(r),v=m&&ler(m[1]);if(v)return v}return ''};
 // Valor em texto de um rótulo com dois-pontos, até o próximo rótulo da mesma linha.
 function rotulo(linhas,nomes){
  const r=re('(?:^|[|·•;,.–—-]\\s*|\\s{1,})(?:'+nomes+')\\s*:\\s*(.+)$'),prox=re('\\s*(?:[|·•;,.–—-]\\s*|\\s)(?:'+ROTULOS+')\\s*:.*$');
  for(const l of linhas){const m=l.match(r),v=m&&texto((' '+m[1]).replace(prox,'').replace(/[\s|·•;,.–—-]+$/,''));if(v)return v}
  return '';
 }
 // Capa: tudo antes do primeiro treino com exercícios. Rótulo sozinho na linha recebe o valor da linha de baixo.
 function capa(pages){
  const linhas=pages.flat().map(texto),serie=linhas.findIndex(l=>/^S[eé]ries(?:\s+e\s+repeti[cç][oõ]es)?\s*:/i.test(l)),ate=serie<0?linhas.length:serie;
  let fim=ate;for(let i=ate-1;i>=0;i--)if(/^(?:DIA|TREINO)\s+(?:[A-Z]|\d{1,2})(?:\s*[\/:–—-]|\s*$)/i.test(linhas[i])){fim=i;break}
  const c=linhas.slice(0,fim).filter(Boolean),so=re('^(?:'+ROTULOS+')\\s*(?:\\((?:kg|cm|m|anos)\\)\\s*)?:?$');
  return c.flatMap((l,i)=>so.test(l)&&c[i+1]&&!so.test(c[i+1])?[l.replace(/\s*:?$/,': ')+c[i+1]]:[l]);
 }
 // "Feminino · 30 anos · 70,5 kg · 1,65 m", em qualquer ordem e separador, sem rótulos.
 function porUnidade(linhas){
  for(const l of linhas){
   if(/\b(meta|perder|ganhar|eliminar|h[aá]\s+\d)/i.test(l))continue;
   const p={sex:sexo((l.match(re(INICIO+'(feminino|masculino)'+FIM))||[])[1]),age:idade((l.match(/(\d{1,3})\s*anos/i)||[])[1]),weight:peso((l.match(/(\d{2,3}(?:[.,]\d{1,2})?)\s*kg/i)||[])[1]),
    height:estatura((l.match(/(\d{2,3}(?:[.,]\d)?)\s*cm/i)||l.match(/(\d[.,]\d{1,2}|\d\s*m\s*\d{2})(?:\s*m)?(?![\d%A-Za-zÀ-ÿ])(?!\s*(?:kg|cm|anos))/i)||[])[1])};
   if((p.age&&(p.sex||p.height||p.weight))||(p.weight&&p.height))return p;
  }
  return {};
 }
 const escolher=(v,lista)=>lista.map(x=>[norm(v).indexOf(norm(x)),x]).filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0]||b[1].length-a[1].length).map(x=>x[1])[0]||'';
 function completar(perfil,pages){
  const c=capa(pages),todas=pages.flat().map(texto).filter(l=>/^(?:sexo|g[eê]nero|altura|estatura)\s*:/i.test(l)),u=porUnidade(c),p={...perfil};
  p.age=primeiro(c,IDADE,idade)||p.age||u.age||'';
  p.sex=primeiro(c,SEXO,sexo)||p.sex||u.sex||primeiro(todas,SEXO,sexo);
  p.weight=primeiro(c,PESO,peso)||p.weight||u.weight||'';
  p.height=primeiro(c,ALTURA,estatura)||estatura(p.height)||u.height||primeiro(todas,ALTURA,estatura);
  // O que está escrito em "Objetivo:" e "Nível:" vale mais do que a palavra solta em outra parte do PDF.
  const objetivo=rotulo(c,'objetivo(?: principal)?'),nivel=rotulo(c,'n[ií]vel(?: final| operacional| atual| de treino)?');
  if(objetivo)p.goal=escolher(objetivo,['Hipertrofia','Recomposição corporal','Recomposição','Emagrecimento','Definição','Força'])||objetivo.slice(0,120);
  if(nivel)p.level=escolher(nivel,['Iniciante','Intermediário','Avançado'])||nivel.slice(0,80);
  const nome=rotulo(c,'nome(?: completo)?|alun[oa](?:\\(a\\))?');
  if(nome&&nome.length<=160&&!/\d/.test(nome))p.name=nome;
  if(p.currentLevel)p.currentLevel=texto(p.currentLevel.replace(/\s+(?:DIA|TREINO)\s+(?:[A-Z]|\d{1,2})(?![A-Za-zÀ-ÿ]).*$/i,''));
  return p;
 }
 const ler=workoutImportReadPdf;
 workoutImportReadPdf=async function(file){
  const dados=await ler(file);
  try{return {...dados,profile:completar(dados.profile,dados.pages)}}catch(erro){console.error(erro);return dados}
 };
 window.APPdfPerfil=Object.freeze({completar});
})();
