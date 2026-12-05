(function(){
  'use strict';
  if(window.__AP_PUBLIC_REGISTER)return;
  const factory=/* FACTORY */ null, api=factory(), art=/* ARTE */ {};
  /* REPORT */
  const names=['tricipital','subescapular','suprailiaca','peitoral','axilarMedia','abdominal','coxa'];
  const keys=['triceps','subscapular','suprailiac','pectoral','midaxillary','abdominal','thigh'];
  const circum=['neck','shoulder','chest','armLeft','armRight','waist','abdomen','hip','thighLeft','thighRight','calfLeft','calfRight'];
  const labels=['pescoco','ombro','torax','bracoE','bracoD','cintura','abdomen','quadril','coxaE','coxaD','panturrilhaE','panturrilhaD'];
  const pair=(a,b,data)=>Object.fromEntries(a.map((key,i)=>[key,data?.[b[i]]]));
  function assessment(rec,variant,accent){
    const d=rec.details||{}, folds=pair(names,keys,d.folds),count=d.protocol;
    const points=Object.values(folds).filter(v=>Number.isFinite(v)&&v>0);
    const iso=String(rec.date).split('/').reverse().join('-');
    const m=api.model({date:iso,protocol:count,weight:rec.weight,fatPercent:rec.fat,leanMass:rec.massType==='magra'?rec.muscle:null,
      fatMass:Number.isFinite(rec.fat)&&Number.isFinite(rec.weight)?rec.weight*rec.fat/100:null,bmi:d.bmi,whr:rec.hip>0&&rec.waist>0?rec.waist/rec.hip:null,
      foldSum:count&&points.length===count?points.reduce((a,b)=>a+b,0):null,folds,girths:pair(labels,circum,rec)},{model:variant,accent});
    if(!count)m.folds=[];return m;
  }
  function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
  function panel(title){const box=el('section');box.append(el('h2',title));return box;}
  function table(box,rows){const dl=el('dl');for(const [label,value] of rows){const row=el('div');row.append(el('dt',label),el('dd',value));dl.append(row);}box.append(dl);return box;}
  async function asset(key){const i=new Image();i.src=art[key];await i.decode();return i;}
  function install(){
    const screen=document.getElementById('assessmentsScreen'),body=document.getElementById('assBody'),tabs=screen?.querySelector('.ass-tabs');
    if(!tabs)return;
    const extra=el('button','Compartilhar');extra.dataset.asstab='compartilhar';tabs.append(extra);
    const entry=el('button','Compartilhar','ap341-entry');
    entry.type='button';entry.onclick=()=>{openAssessments('medidas');extra.click();};
    document.querySelector('[data-evtab="medidas"]')?.parentElement.after(entry);
    screen.querySelector('.ass-header-label h1').textContent='Acompanhe sua evolução física.';
    screen.querySelector('.ass-header-label p').hidden=true;
    const original=window.renderAssessments,change=window.assTabChange;
    extra.onclick=()=>{assTab='compartilhar';window.renderAssessments();document.getElementById('assScroll').scrollTop=0;};
    window.assTabChange=function(tab){return tab==='compartilhar'?extra.click():change.call(this,tab);};
    let epoch=0,lastOwner,chosen;
    window.renderAssessments=function(...args){
      const ticket=++epoch,ctx=window.__AP_STUDENT_CONTEXT;
      if(lastOwner!==ctx?.storageId){chosen=null;lastOwner=ctx?.storageId;}
      if(!['medidas','peso','composicao','compartilhar'].includes(assTab))return original.apply(this,args);
      const pref=prefs(),g=String(ctx?.profile?.gender||APstudentStorage.getItem('agenda_demo_genero')||'').toLowerCase();
      const variant=chosen||(['feminino','masculino'].includes(g)?g:'masculino');
      const accent=/^#[0-9a-f]{6}$/i.test(pref.color)?pref.color:(variant==='feminino'?'#f52283':'#138cff');
      screen.style.setProperty('--ass-accent',accent);screen.classList.toggle('ass-light',pref.mode==='claro');
      screen.querySelectorAll('[data-ass-icon]').forEach(n=>{n.innerHTML=evIcon(n.dataset.assIcon);});
      screen.querySelectorAll('[data-assnav]').forEach(n=>{n.innerHTML=iconSvg(pref.icons||'padrao',n.dataset.assnav);});
      for(const b of tabs.querySelectorAll('[data-asstab]')){const on=b.dataset.asstab===assTab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}
      const root=el('div',null,'ap341');body.replaceChildren(root);
      const list=assReadData(),idx=Math.min(Math.max(0,assSelected),list.length-1);
      if(idx<0){root.append(panel('Nenhuma avaliação ainda'));return;}
      const select=el('select');select.setAttribute('aria-label','Selecionar avaliação');list.forEach((r,i)=>select.add(new Option(r.date,String(i),false,i===idx)));select.onchange=()=>assSelectDate(Number(select.value));root.append(select);
      const rec=list[idx],m=assessment(rec,variant,accent),fmt=api.fmt;
      if(assTab==='peso'){
        const box=panel(idx===list.length-1?'Peso atual':'Peso da avaliação');box.className='peso';
        const icon=el('span',null,'peso-icon');icon.innerHTML=evIcon('weight');box.prepend(icon);
        box.append(el('p',idx===list.length-1?'Avaliação atual':'Avaliação selecionada'),select,el('strong',fmt(m.weight,'kg'),'weight'));root.append(box);return;
      }
      if(assTab==='medidas'){
        for(const [label,rows,unit] of [['Medidas corporais',m.girths,'cm'],[m.protocol?'Dobras cutâneas · JP'+m.protocol:'Dobras cutâneas',m.folds,'mm']]){
          const box=panel(label);box.append(el('p',unit==='cm'?'Circunferências em centímetros.':'Espessura em milímetros.'));
          if(!rows.length)box.append(el('p','Não informadas nesta avaliação.'));
          root.append(table(box,rows.map(r=>[r.label,fmt(r.value,unit)])));
        }return;
      }
      if(assTab==='composicao'){
        const box=panel('Gordura corporal estimada');box.className='composition';
        const percent=fmt(m.fatPercent)+(m.fatPercent===null?'':'%'),ring=el('div',percent,'ring');
        ring.append(el('small','gordura'));ring.style.setProperty('--part',(m.fatPercent||0)+'%');
        box.append(el('strong',percent,'percent'),ring);root.append(table(box,[['Massa gorda',fmt(m.fatMass,'kg')],['Massa magra',fmt(m.leanMass,'kg')]]));
        const heading=el('header');heading.append(el('h2','Leitura rápida da avaliação'),el('p','Principais indicadores do seu estado atual.'));root.append(heading);
        const grid=el('div',null,'grid');for(const [label,value,icon] of [['Peso corporal',fmt(m.weight,'kg'),'weight'],['IMC',fmt(m.bmi,'',2),'ruler'],['Relação cintura-quadril (RCQ)',fmt(m.whr,'',2),'ruler'],[m.protocol?'Soma das '+m.protocol+' dobras cutâneas':'Soma das dobras cutâneas',fmt(m.foldSum,'mm'),'reps']]){
          const card=el('section'),symbol=el('span');symbol.innerHTML=evIcon(icon);card.append(symbol,el('span',label),el('strong',value));grid.append(card);
        }root.append(grid,el('p','Massa magra estimada pelas dobras cutâneas: é tudo o que não é gordura, não só o músculo.'));return;
      }
      if(!['feminino','masculino'].includes(g)){const v=el('select');v.setAttribute('aria-label','Modelo');for(const name of ['masculino','feminino'])v.add(new Option(name,name,false,name===variant));v.onchange=()=>{chosen=v.value;window.renderAssessments();};root.append(v);}
      const poster=el('div',null,'poster '+variant),canvas=el('canvas'),btn=el('button','Preparando imagem…'),notice=el('p','A imagem contém seus dados de avaliação.');btn.disabled=true;poster.append(canvas,btn);root.append(poster,notice);
      const current=()=>epoch===ticket&&canvas.isConnected&&ctx?.storageId===window.__AP_STUDENT_CONTEXT?.storageId;
      (async()=>{const bg=await asset('relatorio-'+variant),buttonArt=await asset('botao-'+variant);if(!current())return;
        drawReport(canvas,m,bg,fmt);const file=await api.prepare(canvas);if(!current())return;
        const save=()=>{if(current()&&!screen.hidden)api.download(file,document,URL);};
        let can=false;try{can=!!navigator.share&&navigator.canShare?.({files:[file]});}catch{}
        btn.textContent=can?'Compartilhar':'Salvar imagem';btn.disabled=false;if(can){btn.style.backgroundImage='url('+buttonArt.src+')';btn.classList.add('original');}
        btn.onclick=can?async()=>{if(!current()||screen.hidden)return;if(await api.share(file,navigator)==='salvar'&&current()){btn.classList.remove('original');btn.style.backgroundImage='';btn.textContent='Salvar imagem';btn.onclick=save;}}:save;
      })().catch(()=>{if(current()){btn.disabled=false;btn.textContent='Tentar novamente';btn.onclick=()=>window.renderAssessments();}});
    };
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
