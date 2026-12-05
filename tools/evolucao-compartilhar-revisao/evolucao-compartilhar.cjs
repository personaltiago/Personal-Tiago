'use strict';
// Projeto de revisão isolado, não conectado ao app ou ao Firebase.
// Nenhum dado real. O adaptador do app deve mapear a avaliação selecionada e ativos oficiais.
const createEvolutionReview = function createEvolutionReview(){
  'use strict';
  const folds=Object.freeze([['tricipital','Tricipital'],['subescapular','Subescapular'],['suprailiaca','Supra-ilíaca'],['peitoral','Peitoral'],['axilarMedia','Axilar média'],['abdominal','Abdominal'],['coxa','Coxa']]);
  const girths=Object.freeze([['pescoco','Pescoço'],['ombro','Ombro'],['torax','Tórax'],['bracoE','Braço esquerdo'],['bracoD','Braço direito'],['cintura','Cintura'],['abdomen','Abdômen'],['quadril','Quadril'],['coxaE','Coxa esquerda'],['coxaD','Coxa direita'],['panturrilhaE','Panturrilha esquerda'],['panturrilhaD','Panturrilha direita']]);
  const hex=/^#[0-9a-f]{6}$/i;
  function number(v,min=0,max=Infinity){return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null}
  function rows(input,labels){return labels.map(([id,label])=>({id,label,value:number(input?.[id],0.000001)}))}
  function model(record,profile){
    if(!record||typeof record!=='object')return null;
    const protocol=record.protocol===3||record.protocol===7?record.protocol:null;
    // Protocolo de 3 pontos: somente os campos que vieram da avaliação; nunca completar com zero.
    const allFolds=rows(record.folds,folds);
    const date=typeof record.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(record.date)?record.date:null;
    const female=profile?.model==='feminino';
    const accent=hex.test(profile?.accent||'')?profile.accent:(female?'#F331B0':'#00BCEB');
    return {date,protocol,female,accent,weight:number(record.weight,0.000001),fatPercent:number(record.fatPercent,0,100),fatMass:number(record.fatMass),leanMass:number(record.leanMass),bmi:number(record.bmi,0.000001),whr:number(record.whr,0.000001),foldSum:number(record.foldSum,0.000001),folds:protocol===3?allFolds.filter(r=>r.value!==null):allFolds,girths:rows(record.girths,girths)};
  }
  const fmt=(value,unit='',digits=1)=>value===null||value===undefined?'—':value.toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits})+(unit?' '+unit:'');
  function dateText(d){return d?d.split('-').reverse().join('/'):'Data não informada'}
  function rgb(c){return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16))}
  function tint(c,amount){return '#'+rgb(c).map(v=>Math.round(v+(255-v)*amount).toString(16).padStart(2,'0')).join('')}
  // Canvas próprio: nenhum screenshot do DOM, nenhuma captura do botão ou dados de contato.
  // As imagens oficiais devem ser transparentes e pré-carregadas no tema; sem logo, não exportar.
  function render(canvas,m,assets){
    if(!m||!assets?.logo||m.female&&!assets.butterfly)throw Error('Avaliação ou identidade visual indisponível');
    canvas.width=1080;canvas.height=1620;
    const c=canvas.getContext('2d');if(!c)throw Error('Canvas indisponível');
    const a=m.accent,light=tint(a,.65),ink='#F8FAFF';
    const bg=c.createLinearGradient(0,0,1080,1620);bg.addColorStop(0,'#060816');bg.addColorStop(.55,'#090D1A');bg.addColorStop(1,'#050611');c.fillStyle=bg;c.fillRect(0,0,1080,1620);
    function txt(s,x,y,size=28,weight=400,color=ink,align='left',maxWidth){c.font=`${weight} ${size}px Arial, sans-serif`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;if(maxWidth)c.fillText(s,x,y,maxWidth);else c.fillText(s,x,y)}
    function box(x,y,w,h,r=24){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle='#0C1225';c.fill();c.strokeStyle=a;c.lineWidth=2.5;c.shadowColor=a;c.shadowBlur=8;c.stroke();c.restore()}
    function line(x,y,x2,y2,color='#49536A'){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=1;c.stroke()}
    function chip(s,x,y,w,h){c.beginPath();c.roundRect(x,y,w,h,11);c.fillStyle=light;c.fill();txt(s,x+w/2,y+h/2,24,700,'#080B13','center',w-8)}
    function asset(img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!(iw>0&&ih>0))throw Error('Ativo inválido');const scale=Math.min(w/iw,h/ih);c.drawImage(img,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale)}
    function section(title,subtitle,x,y,w,h,list,unit){box(x,y,w,h);txt(title,x+20,y+34,30,700,ink,'left',w-40);txt(subtitle,x+20,y+72,21,400,light,'left',w-40);const rowH=Math.min(62,(h-120)/Math.max(1,list.length));list.forEach((r,i)=>{const yy=y+102+i*rowH;txt(r.label,x+20,yy+rowH/2,24,400,ink,'left',w-174);chip(fmt(r.value,unit),x+w-150,yy+5,130,rowH-10);if(i<list.length-1)line(x+20,yy+rowH,x+w-20,yy+rowH)});}
    txt('Minha Evolução Física',40,70,49,700,ink,'left',m.female?880:1000);
    txt('Avaliação atual do seu corpo',42,120,28,400,light);
    txt(dateText(m.date),42,160,23,400,light);
    if(m.female)asset(assets.butterfly,928,38,110,110);
    box(30,205,1020,250);
    txt('Peso atual',64,280,28);txt(fmt(m.weight,'kg'),64,336,49,700,ink,'left',260);
    line(350,243,350,415);line(700,243,700,415);
    const cx=525,cy=330,r=86;c.lineWidth=32;c.strokeStyle=light;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();
    if(m.fatPercent!==null){c.strokeStyle=a;c.beginPath();c.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*m.fatPercent/100);c.stroke()}
    txt(fmt(m.fatPercent,'%'),cx,316,38,700,ink,'center');txt('gordura corporal',cx,361,19,400,ink,'center');
    txt('Massa gorda',735,267,26);txt(fmt(m.fatMass,'kg'),735,307,39,700);line(735,337,1014,337);
    txt('Massa magra',735,370,26);txt(fmt(m.leanMass,'kg'),735,410,39,700);
    const title=m.protocol===7?'As 7 dobras cutâneas':m.protocol===3?'As 3 dobras cutâneas':'Dobras cutâneas';
    section(title,'Leitura em milímetros (mm)',30,480,500,820,m.folds,'mm');
    section('Perímetros corporais','Medidas em centímetros (cm)',550,480,500,820,m.girths,'cm');
    txt('Soma das dobras',50,1246,25,700,light);chip(fmt(m.foldSum,'mm'),365,1227,145,40);
    asset(assets.logo,178,1350,170,170);line(372,1370,372,1494,light);txt('Personal',406,1432,47,700);txt('Tiago',626,1432,47,700,a);
    // Não desenhar botão de compartilhamento nem informações pessoais nesta superfície.
    return canvas;
  }
  function prepare(canvas,FileCtor=File){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new FileCtor([blob],'minha-evolucao-fisica.png',{type:'image/png'})):reject(Error('Não foi possível gerar a imagem')),'image/png'))}
  function share(file,nav){if(!file)return Promise.resolve('indisponivel');let supported=false;try{supported=typeof nav?.share==='function'&&typeof nav.canShare==='function'&&nav.canShare({files:[file]})}catch{}if(!supported)return Promise.resolve('salvar');try{return Promise.resolve(nav.share({files:[file]})).then(()=> 'enviado',e=>e?.name==='AbortError'?'cancelado':'salvar')}catch(e){return Promise.resolve(e?.name==='AbortError'?'cancelado':'salvar')}}
  function download(file,doc,urls){if(!file)throw Error('Imagem indisponível');const url=urls.createObjectURL(file);const link=doc.createElement('a');link.href=url;link.download=file.name;doc.body.appendChild(link);try{link.click()}finally{link.remove();setTimeout(()=>urls.revokeObjectURL(url),1000)}}
  return Object.freeze({model,fmt,dateText,render,prepare,share,download});
};
if(typeof module==='object'&&module.exports)module.exports=createEvolutionReview;
