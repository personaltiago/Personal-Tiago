// Coordinates are in the native 1024 × 1536 artwork. Only static artwork is bundled.
function drawReport(canvas, model, background, fmt) {
  canvas.width = 1080;
  canvas.height = 1620;
  const ctx = canvas.getContext('2d');
  ctx.scale(1080 / 1024, 1080 / 1024);
  ctx.drawImage(background, 0, 0, 1024, 1536);
  const pink = model.female;
  function text(value, x, y, size, width, align='left', bold=true, color='#fff') {
    ctx.textBaseline='middle'; ctx.textAlign=align; ctx.fillStyle=color;
    ctx.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';
    ctx.fillText(value,x,y,width);
  }
  text(fmt(model.weight,'kg'),pink?163:168,340,53,197);
  text(fmt(model.fatMass,'kg'),pink?773:790,pink?280:284,44,198);
  text(fmt(model.leanMass,'kg'),pink?773:790,pink?388:390,44,198);
  const cx=515, cy=pink?329:330, r=pink?100:97;
  function arc(from,to,color) {
    ctx.beginPath(); ctx.lineWidth=32; ctx.strokeStyle=color;
    ctx.arc(cx,cy,r,from,to);ctx.stroke();
  }
  const grad=ctx.createLinearGradient(cx-r,cy-r,cx+r,cy+r);
  grad.addColorStop(0,pink?'#ffc4f0':'#b1f4ff');grad.addColorStop(1,pink?'#e825d4':'#00caf7');
  arc(0,Math.PI*2,grad);
  if(model.fatPercent>0)arc(-Math.PI/2,-Math.PI/2+Math.PI*2*model.fatPercent/100,pink?'#e800be':'#0878ff');
  text(fmt(model.fatPercent).replace(/,0$/,'')+(model.fatPercent===null?'':'%'),cx,cy-22,42,154,'center');
  text('gordura',cx,cy+15,25,144,'center',false);text('corporal',cx,cy+41,25,144,'center',false);
  const titleX=pink?182:195;
  text(model.protocol?'As '+model.protocol+' dobras':'Dobras',titleX,pink?515:503,36,287);
  text('cutâneas',titleX,pink?548:536,36,287);
  const top=pink?637:626,end=pink?1024:989;
  const step=(end-top)/Math.max(1,model.folds.length);
  for(const [i,row] of model.folds.entries()){
    const y=top+(i+0.5)*step,x=314,w=155;
    text(row.label,70,y,29,237,'left',false);
    const chip=ctx.createLinearGradient(0,y-21,0,y+21);
    chip.addColorStop(0,pink?'#ffe5fa':'#d9efff');chip.addColorStop(1,pink?'#f29be4':'#86beff');
    ctx.fillStyle=chip;ctx.beginPath();ctx.roundRect(x,y-21,w,42,13);ctx.fill();
    text(fmt(row.value,'mm'),x+w/2,y+1,26,w-12,'center',true,'#08091a');
    if(i+1<model.folds.length){ctx.fillStyle='#7f8392';ctx.fillRect(62,y+step/2,408,1);}
  }
  if(!model.folds.length)text('Não informadas',72,top+48,28,370,'left',false);
  const sx=pink?318:334,sy=pink?1048:1015;
  const total=ctx.createLinearGradient(sx,sy,sx+145,sy+45);
  total.addColorStop(0,pink?'#ff4de9':'#02bcff');total.addColorStop(1,pink?'#cb009e':'#0055cb');
  ctx.fillStyle=total;ctx.beginPath();ctx.roundRect(sx,sy,147,43,11);ctx.fill();
  text(fmt(model.foldSum,'mm'),pink?389:408,pink?1069:1038,26,135,'center');
  model.girths.forEach((row,i)=>text(fmt(row.value,'cm'),903,(pink?629:619)+i*(pink?38.35:35.6),24,145,'center',true,'#090a16'));
}
