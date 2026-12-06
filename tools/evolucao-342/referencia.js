// All coordinates refer to the approved raster; only data and controls are overlaid.
const REF=/* REF_ASSETS */ {};
function reference341(tab, rec, old, selected, records, model, previous, accent, fmt){
  const offsets={resumo:205,medidas:214,peso:214,composicao:218};
  const dims={resumo:[982,1319],medidas:[941,1283],peso:[941,1283],composicao:[941,1279]};
  const top=offsets[tab],[w,h]=dims[tab];
  const root=el('section',null,'ap341-reference');
  root.style.aspectRatio=w+'/'+h;
  const assetKey=tab==='medidas'&&model.protocol!==7?'medidas-jp3':tab;
  const bg=el('img');bg.alt='';bg.src=REF[assetKey];root.append(bg);
  const style=document.createElement('style');style.textContent='.ap341-reference{position:relative;width:100%;margin:0 auto;overflow:hidden}.ap341-reference>img,.ap341-reference>svg{position:absolute;inset:0;width:100%;height:100%;display:block}.ap341-reference>select{position:absolute;padding:0 2px;background:transparent;border:0;color:transparent;appearance:none;cursor:pointer;border-radius:6px}.ap341-reference>select:focus-visible{outline:2px solid white}.ap341-reference>select option{background:#101b34;color:white}.ap341-reference>svg text{font-family:Arial,sans-serif;fill:#fff}.ap341-reference .as-at{fill:#fff}';
  root.append(style);
  const ns='http://www.w3.org/2000/svg', imageText=document.createElementNS(ns,'svg');
  imageText.setAttribute('viewBox','0 0 '+w+' '+h);imageText.setAttribute('role','group');
  imageText.setAttribute('aria-label','Dados da avaliação física');root.append(imageText);
  const text=(s,x,y,size,align='start',bold=true,fill='#fff')=>{
    if(s===null||s===undefined||s==='')return;
    const t=document.createElementNS(ns,'text');
    for(const [key,val] of Object.entries({x,y:y-top,'dominant-baseline':'central','font-size':size,'font-weight':bold?700:400,'text-anchor':align}))t.setAttribute(key,val);
    t.style.fill=fill;t.textContent=s;imageText.append(t);
  };
  const select=(box,label,options,value,onchange)=>{
    const s=el('select');s.setAttribute('aria-label',label);
    const [x,y,bw,bh]=box;
    Object.assign(s.style,{left:x/w*100+'%',top:(y-top)/h*100+'%',width:bw/w*100+'%',height:bh/h*100+'%'});
    for(const [k,v] of options)s.add(new Option(v,k,false,String(k)===String(value)));
    s.onchange=()=>onchange(s.value);root.append(s);
  };
  const dates=records.map((r,i)=>[i,r.date]);
  const date=(x,y,size,box,anchor='middle')=>{text(rec.date,x,y,size,anchor,false);select(box,'Selecionar avaliação',dates,selected,i=>assSelectDate(Number(i)));};
  if(accent.toLowerCase()!=='#f52283'){
    bg.onload=()=>{
      if(!root.isConnected)return;
      const c=document.createElement('canvas');c.width=w;c.height=h;
      c.getContext('2d').drawImage(bg,0,0,w,h);
      recolor341(c,accent,true);bg.onload=null;bg.src=c.toDataURL();
    };
  }
  if(tab==='peso'){
    text(fmt(model.weight,'kg'),470,595,166,'middle');
    date(699,402,30,[625,370,254,68],'start');
  }
  if(tab==='medidas'){
    date(798,299,29,[673,272,207,58]);date(790,991,29,[673,966,207,54]);
    const ys=[379,424,469,512,556,601,644,688,732,776,819,862];
    const fs=[1067,1112,1157,1200,1244,1288,1333];
    model.girths.forEach((r,i)=>text(fmt(r.value,'cm'),875,ys[i],30,'end'));
    model.folds.forEach((r,i)=>{
      if(model.protocol===3)text(r.label,71,fs[i],30,'start',false);
      text(fmt(r.value,'mm'),875,fs[i],30,'end');
    });
  }
  if(tab==='composicao'){
    const m=model;
    if(m.fatPercent!==null){
      const arc=document.createElementNS(ns,'circle');
      for(const [k,v] of Object.entries({cx:516,cy:427-top,r:93,fill:'none',stroke:accent.toLowerCase()==='#f52283'?'#b23eea':accent,'stroke-width':31,'stroke-dasharray':(2*Math.PI*93*m.fatPercent/100)+' '+(2*Math.PI*93),transform:'rotate(-90 516 '+(427-top)+')'}))arc.setAttribute(k,v);
      imageText.append(arc);
      text(fmt(m.fatPercent)+'%',66,477,108);
      text(fmt(m.fatPercent)+'%',516,413,36,'middle');
    }
    text(fmt(m.fatMass,'kg'),719,374,44);
    text(fmt(m.leanMass,'kg'),719,500,44);
    text(fmt(m.weight,'kg'),87,953,62);
    text(fmt(m.bmi,'',2),535,953,62);
    text(fmt(m.whr,'',2),86,1276,62);
    text(fmt(m.foldSum,'mm'),535,1266,60);
    text(m.protocol||'',691,1154,30);
  }
  if(tab==='resumo'){
    const m=model, p=previous??{};
    const short=d=>typeof d==='string'?d.split('/').slice(0,2).join('/'):'';
    text([short(old?.date),short(rec.date)].filter(Boolean).join(' a '),815,411,24,'middle',false);
    text(assCompare==='previous'?'Anterior x Atual':'Inicial x Atual',751,941,25,'middle',false);
    select([660,910,250,54],'Tipo de comparação',[['initial','Inicial x Atual'],['previous','Anterior x Atual']],assCompare,assChangeComparison);
    const pair=(a,b,u)=>Number.isFinite(a)&&Number.isFinite(b)?fmt(a,u)+' → '+fmt(b,u):fmt(b,u);
    const delta=(a,b,u)=>Number.isFinite(a)&&Number.isFinite(b)?(b>a?'+':'')+fmt(b-a,u):'';
    text(pair(p.weight,m.weight,'kg'),516,520,24,'start',false);
    text(pair(p.leanMass,m.leanMass,'kg'),516,610,24,'start',false);
    text(pair(p.fatPercent,m.fatPercent,'%'),516,699,24,'start',false);
    text(delta(p.weight,m.weight,'kg'),831,506,23,'middle');
    text(delta(p.leanMass,m.leanMass,'kg'),831,603,23,'middle');
    text(delta(p.fatPercent,m.fatPercent,'%'),833,682,22,'middle');
    // 1.12.343: anel "Evolução geral" e frase do troféu. Evolução geral = variação % da massa magra menos variação % da massa gorda (kg),
    // comparando a avaliação atual com a base escolhida (Inicial ou Anterior). O anel enche até 25%. Sem avaliação anterior: sem número.
    const fatKg=o=>Number.isFinite(o?.fatMass)?o.fatMass:(Number.isFinite(o?.weight)&&Number.isFinite(o?.fatPercent)?o.weight*o.fatPercent/100:NaN);
    const pctChange=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>0?(b-a)/a*100:NaN;
    const score=pctChange(p.leanMass,m.leanMass)-pctChange(fatKg(p),fatKg(m));
    const has=Number.isFinite(score),pt=n=>n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
    const frac=has?Math.min(1,Math.max(0,score/25)):0;
    const [cx,cy,rr]=[220,400,125.5],arc=document.createElementNS(ns,'path');
    if(frac>=0.999){arc.setAttribute('d','M'+cx+' '+(cy-rr)+'A'+rr+' '+rr+' 0 1 1 '+(cx-0.01)+' '+(cy-rr));}
    else if(frac>0){const a=frac*2*Math.PI;arc.setAttribute('d','M'+cx+' '+(cy-rr)+'A'+rr+' '+rr+' 0 '+(a>Math.PI?1:0)+' 1 '+(cx+rr*Math.sin(a)).toFixed(2)+' '+(cy-rr*Math.cos(a)).toFixed(2));}
    if(frac>0){for(const [k,v] of Object.entries({fill:'none',stroke:accent,'stroke-width':24,'stroke-linecap':'round'}))arc.setAttribute(k,v);arc.style.filter='drop-shadow(0 0 6px '+accent+')';imageText.append(arc);}
    const shown=has?Math.round(score*10)/10:NaN;
    text(has?(shown>0?'+':'')+pt(shown===0?0:shown)+'%':'—',220,top+405,has?50:46,'middle');
    const phrase=!has?'Primeira avaliação registrada. Bora evoluir!':score>=10?'Resultado excelente! Continue nesse ritmo.':score>=3?'Você está evoluindo. Siga firme no plano!':score>-3?'Composição estável. Constância é o caminho.':'Vamos ajustar o plano? Fale com seu professor.';
    text(phrase,232,top+600,Math.min(27,660/(phrase.length*.55)),'start',true);
    const measure=(obj,id)=>obj?.girths?.find(x=>x.id===id)?.value;
    const stats=[[p.weight,m.weight,'kg',294,1123],[measure(p,'cintura'),measure(m,'cintura'),'cm',710,1123],[measure(p,'quadril'),measure(m,'quadril'),'cm',294,1384],[p.leanMass,m.leanMass,'kg',710,1384]];
    for(const [a,b,u,x,y] of stats){
      text(pair(a,b,u),x,y,30,'middle');
      if(Number.isFinite(a)&&Number.isFinite(b))text(short(old?.date)+'         '+short(rec.date),x,y+42,22,'middle',false);
      text(delta(a,b,u),x,y+82,29,'middle',true,accent);
    }
  }
  return root;
}
