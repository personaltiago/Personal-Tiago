(function(){
  'use strict';
  if(window.__AP_PUBLIC_REGISTER)return;
  const factory=/* FACTORY */ null, api=factory(), art=/* ARTE */ {};
  /* REPORT */
  /* REFERENCE */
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
    const iconPaths={composicao:'<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>'},shareIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/></svg>';
    for(const [key,label] of [['resumo','Resumo'],['medidas','Medidas'],['peso','Peso'],['composicao','Composição']]){
      const b=tabs.querySelector('[data-asstab="'+key+'"]'),icon=b.querySelector('[data-ass-icon]')||el('span');
      icon.setAttribute('aria-hidden','true');
      if(iconPaths[key])icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[key]+'</svg>';
      b.replaceChildren(icon,el('span',label,'ap341-tab-label'));
    }
    const shareBtn=el('button',null,'ap342-share');
    shareBtn.type='button';shareBtn.innerHTML='<span class="ap342-share-icon">'+shareIcon+'</span><span class="ap342-share-label">Compartilhar</span>';shareBtn.hidden=true;tabs.append(shareBtn);
    const bar={set hidden(v){shareBtn.hidden=!!v;}};
    const sendBtn=el('button',null,'ap342-send');sendBtn.type='button';sendBtn.innerHTML='<span class="ap342-share-icon">'+shareIcon+'</span><span class="ap342-send-label">Compartilhar</span>';
    const shareLabel=text=>{sendBtn.querySelector('.ap342-send-label').textContent=text;};
    let preview=false,previewUrl=null;
    tabs.addEventListener('click',e=>{if(e.target.closest('[data-asstab]'))preview=false;},true);
    let job=null,busy=false;
    screen.querySelector('.ass-header-label h1').textContent='Acompanhe sua evolução física.';
    screen.querySelector('.ass-header-label p').hidden=true;
    const original=window.renderAssessments;
    function prepareShare(rec,m,variant,fmt,ticket){
      const key=JSON.stringify([ctxId(),variant,m]);
      if(!job||job.key!==key){
        const mine=job={key,can:null,promise:(async()=>{
          const bg=await asset('relatorio-'+variant),canvas=document.createElement('canvas');
          drawReport(canvas,m,bg,fmt);const file=await api.prepare(canvas);
          let can=false;try{can=!!navigator.share&&!!navigator.canShare?.({files:[file]});}catch{}
          mine.can=can;if(job===mine&&!busy)shareLabel(can?'Compartilhar':'Salvar imagem');return file;
        })()};
        mine.promise.catch(()=>{});
      }
      shareLabel(job.can===false?'Salvar imagem':'Compartilhar');
    }
    const ctxId=()=>window.__AP_STUDENT_CONTEXT?.storageId;
    shareBtn.onclick=()=>{if(screen.hidden||!job)return;preview=true;window.renderAssessments();el('assScroll').scrollTop=0;};
    sendBtn.onclick=async()=>{
      if(busy||!job||screen.hidden)return;
      const mine=job;busy=true;sendBtn.disabled=true;
      try{
        const file=await mine.promise;
        if(await api.share(file,navigator)==='salvar')api.download(file,document,URL);
        shareLabel(mine.can===false?'Salvar imagem':'Compartilhar');
      }catch{
        job=null;shareLabel('Tentar novamente');
      }finally{busy=false;sendBtn.disabled=false;}
    };
    const previewView=()=>{
      const root=el('div',null,'ap342-preview'),box=el('div',null,'ap342-preview-box'),img=el('img');img.alt='Prévia da imagem de evolução que será compartilhada';
      box.append(el('span','Gerando a prévia…','ap342-preview-wait'));
      const mine=job;
      mine.promise.then(file=>{if(job!==mine||!root.isConnected)return;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);img.src=previewUrl;box.replaceChildren(img);}).catch(()=>{box.replaceChildren(el('span','Não foi possível gerar a prévia.','ap342-preview-wait'));});
      root.append(el('p','Prévia da imagem que será compartilhada','ap342-preview-title'),box,sendBtn);
      return root;
    };

    // Tela cheia: a arte vai de borda a borda, sem as faixas pretas e sem sobra embaixo.
    const BARS={resumo:[62,52]};
    const frame=(root,tab)=>{
      const [w,h]=root.style.aspectRatio.split('/').map(Number),[l,r]=BARS[tab]||[0,0],cw=w-l-r;
      const wrap=el('div',null,'ap342-frame'),crop=el('div',null,'ap342-crop'),fill=el('div',null,'ap342-fill');
      crop.style.aspectRatio=cw+'/'+h;root.style.width=(w/cw*100)+'%';root.style.marginLeft=(-l/cw*100)+'%';root.style.maxWidth='none';
      crop.append(root);wrap.append(crop,fill);
      const img=root.querySelector('img');
      const paint=()=>{try{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);
        const y=c.height-2,px=i=>{const d=x.getImageData(Math.round((c.width-1)*i),y,1,1).data;return 'rgb('+d[0]+','+d[1]+','+d[2]+')';};
        wrap.style.background='linear-gradient(90deg,'+px(l/w+.02)+','+px(.5)+','+px(1-r/w-.02)+')';}catch(e){}};
      if(img.complete&&img.naturalWidth)paint();else img.addEventListener('load',paint,{once:true});
      const size=()=>{if(!wrap.isConnected)return;const sc=screen.getBoundingClientRect(),sr=document.getElementById('assScroll');
        wrap.style.marginLeft='0px';const left=wrap.getBoundingClientRect().left;wrap.style.marginLeft=(sc.left-left)+'px';wrap.style.width=sc.width+'px';
        const room=sr.clientHeight-(crop.getBoundingClientRect().bottom-sr.getBoundingClientRect().top+sr.scrollTop);fill.style.height=Math.max(0,Math.ceil(room))+'px';};
      requestAnimationFrame(()=>{size();requestAnimationFrame(size);});addEventListener('resize',size);
      return wrap;
    };
    let epoch=0,lastOwner;
    window.renderAssessments=function(...args){
      const ticket=++epoch,ctx=window.__AP_STUDENT_CONTEXT;
      if(lastOwner!==ctx?.storageId){lastOwner=ctx?.storageId;job=null;}
      if(!['resumo','medidas','peso','composicao'].includes(assTab)){preview=false;bar.hidden=true;return original.apply(this,args);}
      const pref=prefs(),g=String(ctx?.profile?.gender||APstudentStorage.getItem('agenda_demo_genero')||'').toLowerCase();
      const variant=g==='feminino'?'feminino':'masculino';
      const accent=/^#[0-9a-f]{6}$/i.test(pref.color)?pref.color:(variant==='feminino'?'#f52283':'#138cff');
      screen.style.setProperty('--ass-accent',accent);screen.classList.toggle('ass-light',pref.mode==='claro');
      screen.querySelectorAll('[data-ass-icon]').forEach(n=>{n.innerHTML=evIcon(n.dataset.assIcon);});
      screen.querySelectorAll('[data-assnav]').forEach(n=>{n.innerHTML=iconSvg(pref.icons||'padrao',n.dataset.assnav);});
      for(const b of tabs.querySelectorAll('[data-asstab]')){const on=!preview&&b.dataset.asstab===assTab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));}
      const list=assReadData(),idx=Math.min(Math.max(0,assSelected),list.length-1);
      const fmt=(v,...args)=>Number.isFinite(v)?api.fmt(v,...args):'';
      if(idx<0)preview=false;
      shareBtn.classList.toggle('active',preview);shareBtn.setAttribute('aria-pressed',String(preview));
      if(preview){
        const rec=list[idx],m=assessment(rec,variant,accent);
        prepareShare(rec,m,variant,fmt,ticket);bar.hidden=false;screen.removeAttribute('data-ref-resumo');
        body.replaceChildren(previewView());return;
      }
      screen.toggleAttribute('data-ref-resumo',assTab==='resumo'&&idx>=0);
      if(assTab==='resumo'){
        const result=original.apply(this,args);
        if(idx<0)return result;
        const rec=list[idx],old=idx>0?list[assCompare==='previous'?idx-1:0]:null;
        for(const section of body.querySelectorAll('.ass-section')){
          if(section.querySelector('h2')?.textContent==='Comparativo geral')section.hidden=true;
        }
        body.replaceChildren(frame(reference341('resumo',rec,old,idx,list,assessment(rec,variant,accent),idx>0?assessment(old,variant,accent):null,accent,fmt),'resumo'));
        return result;
      }
      bar.hidden=idx<0;
      if(idx>=0){
        const rec=list[idx],m=assessment(rec,variant,accent);
        prepareShare(rec,m,variant,fmt,ticket);
        body.replaceChildren(frame(reference341(assTab,rec,null,idx,list,m,null,accent,fmt),assTab));
        return;
      }
      const root=el('div',null,'ap341');body.replaceChildren(root);root.append(panel('Nenhuma avaliação ainda'));
    };
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
