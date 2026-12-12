'use strict';
function inteiro(n,min,max){const s=String(n??'');return /^\d+$/.test(s)&&Number(s)>=min&&Number(s)<=max?Number(s):null}
const palavra=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const numero=s=>{const n=inteiro(s,1,100);return n===null?'':String(n)};
const parametro=s=>{
 const str=String(s??'').trim();
 return str.length<=240&&/^(?:(?:\d{1,3}(?:\s*[-–—]\s*\d{1,3})?\s*(?:s|min|seg|segundos|minutos|reps)?)(?:\s*\/\s*(?:\d{1,3}(?:\s*[-–—]\s*\d{1,3})?\s*(?:s|min|seg|segundos|minutos|reps)?))*|AMRAP|até a falha|conforme técnica)$/i.test(str)?str.trim():'';
};
const seguro=(s,opcoes)=>opcoes.includes(String(s??''))?String(s):'';
const TECNICAS=['Bi-set','Tri-set','Drop set','Rest-pause','Pirâmide crescente','Pirâmide decrescente','Pirâmide','Série simples','Isometria','Cluster set','Super-série','Pré-exaustão','Pós-exaustão','Repetições da dupla'];
function tecnica(raw){
 if(!raw||!Array.isArray(raw.rows)||!raw.rows.length||raw.rows.length>100)return null;
 const rows=raw.rows.map(r=>{
  const sets=inteiro(r?.sets,1,100),reps=parametro(r?.reps),restSeconds=inteiro(r?.restSeconds,0,3600);
  return sets&&reps&&restSeconds!==null?{sets,reps,restSeconds,load:''}:null;
 });
 if(rows.includes(null)||rows.reduce((sum,x)=>sum+x.sets,0)>100)return null;
 return {version:1,presetId:'',name:TECNICAS.find(t=>palavra(t)===palavra(raw.name))||'Técnica personalizada',rows,observations:'',...(raw.sharedBiSet===true?{sharedBiSet:true}:{})};
}
function copiarFicha(source,destination,{novoId,hoje,agora,catalogo=[],categorias=[],musculos=[]}={}){
 if(!source?.id||typeof source.studentId!=='string'||!source.studentId||
    typeof destination!=='string'||!destination||destination===source.studentId||
    source.archived===true||!Array.isArray(source.days)||!source.days.length||
    typeof novoId!=='function'||!/^\d{4}-\d{2}-\d{2}$/.test(hoje??'')||
    typeof agora!=='string'||!Number.isFinite(Date.parse(agora)))throw Error('Origem ou destino inválido.');
 const ids=new Set([source.id,...source.days.flatMap(d=>[d?.id,...(d?.exercises||[]).map(e=>e?.id),...(d?.bisets||[]).map(g=>g?.id)])]);
 const criarId=()=>{
  const n=novoId();if(typeof n!=='string'||!n||ids.has(n))throw Error('Não foi possível gerar um identificador para a cópia.');
  ids.add(n);return n;
 };
 let personalizados=0, tecnicasRevisar=0;
 const days=source.days.map((d,i)=>{
  if(!d||!Array.isArray(d.exercises))throw Error('Dia de treino inválido.');
  const map=new Map();
  const exercises=d.exercises.map((e,index)=>{
   if(!e||typeof e.id!=='string'||!e.id||map.has(e.id))throw Error('Exercício de origem inválido.');
   const id=criarId();map.set(e.id,id);
   // Só o catálogo original do aplicativo, nunca campos livres da ficha ou catálogo editado.
   const matches=catalogo.filter(t=>t&&[t.name,...(Array.isArray(t.aliases)?t.aliases:[])].some(n=>palavra(n)===palavra(e.name)));
   const t=matches.find(x=>x.id===e.catalogId)||(matches.length===1?matches[0]:null);
   if(!t)personalizados++;
   const tec=tecnica(e.technique);
   if(e.technique&&!tec)tecnicasRevisar++;
   const durationSeconds=inteiro(e.durationSeconds,1,86400);
   return {id,catalogId:t?.id||'',name:t?.name||'Exercício personalizado '+(index+1),
    muscle:seguro(e.muscle,musculos)||seguro(t?.muscle,musculos),
    category:seguro(e.category,categorias)||seguro(t?.category,categorias),
    sets:numero(e.sets),reps:parametro(e.reps),rest:parametro(e.rest),load:'',
    video:'',notes:'',observations:'',...(durationSeconds?{durationSeconds}:{}),...(tec?{technique:tec}:{})};
  });
  const used=new Set();
  const bisets=(Array.isArray(d.bisets)?d.bisets:[]).flatMap(g=>{
   const es=g?.exerciseIds;
   if(!Array.isArray(es)||es.length!==2||es[0]===es[1]||es.some(k=>!map.has(k)||used.has(k)))return [];
   const rounds=inteiro(g.rounds,1,100),restSeconds=inteiro(g.restSeconds,0,3600);
   if(rounds===null||restSeconds===null)return [];
   es.forEach(k=>used.add(k));return [{id:criarId(),exerciseIds:es.map(k=>map.get(k)),rounds,restSeconds}];
  });
  return {id:criarId(),name:'Treino '+(i<26?String.fromCharCode(65+i):String(i+1)),notes:'',weekday:inteiro(d.weekday,0,6),
    exercises,bisets,...(inteiro(d.duration,1,480)?{duration:inteiro(d.duration,1,480)}:{})};
 });
 if(!days.some(d=>d.exercises.length))throw Error('Esta ficha não tem exercícios para copiar.');
 const plan={id:criarId(),studentId:destination,name:'Treino copiado',goal:'',notes:'',organization:source.organization==='sequence'?'sequence':'week',archived:false,visibility:'hidden',
   startDate:hoje,endDate:'',autoArchive:false,createdAt:agora,updatedAt:agora,days};
 const duration=inteiro(source.duration,1,480);if(duration)plan.duration=duration;
 return {plan,personalizados,tecnicasRevisar};
}
module.exports={copiarFicha};
