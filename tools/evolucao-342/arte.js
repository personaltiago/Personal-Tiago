// Recolor the existing raster artwork, without resampling its contours or replacing it.
function recolor341(canvas, accent, female) {
  const preferred=(female?'#f52283':'#138cff');
  if(accent.toLowerCase()===preferred)return;
  const channels=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16));
  const high=Math.max(...channels),low=Math.min(...channels),spread=high-low;
  const hue=(r,g,b,max,d)=>d===0?0:max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
  const shift=hue(...channels,high,spread)-(female?5.22:3.55);
  const ctx=canvas.getContext('2d'),pixels=ctx.getImageData(0,0,canvas.width,canvas.height),a=pixels.data;
  for(let i=0;i<a.length;i+=4){
    const r=a[i],g=a[i+1],b=a[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    if(d<10||a[i+3]===0)continue; // leave near-neutrals and transparent pixels intact
    const mix=Math.min(1,(d-9)/16);
    const h=(hue(r,g,b,max,d)+shift+12)%6,x=d*(1-Math.abs(h%2-1));
    const colors=spread<18?null:h<1?[d,x,0]:h<2?[x,d,0]:h<3?[0,d,x]:h<4?[0,x,d]:h<5?[x,0,d]:[d,0,x];
    const avg=(max+min)/2;
    a[i]=r+( (colors?colors[0]+min:avg)-r)*mix;
    a[i+1]=g+( (colors?colors[1]+min:avg)-g)*mix;
    a[i+2]=b+( (colors?colors[2]+min:avg)-b)*mix;
  }
  ctx.putImageData(pixels,0,0);
}
// Modelo 4:5 do Tiago (06/12/2026 17:50). O fundo (relatorio-*.webp, 1122 x 1402) traz todo o desenho; aqui só se escrevem os valores
// e o anel de gordura. Coordenadas na arte nativa. "w" é a largura do texto de exemplo na arte: a fonte do aparelho é esticada
// na horizontal para ter a mesma largura (fonte diferente da arte, mesma mancha de texto).
const REPORT_SPEC = {
  feminino: {
    weight:{ref:'42,7 kg',w:176,capH:33,x:213,base:424,align:'left'}, pct:{ref:'13,6%',w:116,capH:27.5,x:569,base:392,align:'center'},
    fatMass:{ref:'5,8 kg',w:124,capH:30,x:843,base:368,align:'left'}, leanMass:{ref:'36,8 kg',w:165,capH:31,x:850,base:467,align:'left'},
    digit:{ref:'7',w:22,capH:21.5,x:286,base:573,align:'center'},
    fold:{ref:'10,1 mm',w:106,capH:18.5,x:444,ends:[713,759,803,849,893,937,982],dy:-7,max:140},
    girth:{ref:'29,0 cm',w:96,capH:15.8,x:976.5,ends:[679,711,743,774,805,837,867,898,928,958,989,1020],dy:-4,max:128},
    soma:{ref:'58,1 mm',w:112,capH:15.8,x:456.5,base:1029,max:140},
    ring:{cx:565,cy:398.5,r:95},
    base:[[0,[251,59,214]],[20,[247,43,212]],[40,[240,14,213]],[60,[238,19,214]],[80,[239,46,218]],[100,[237,65,221]],[120,[242,85,226]],[140,[247,119,231]],[160,[249,149,235]],[180,[250,174,238]],[200,[250,191,241]],[220,[251,187,241]],[240,[251,167,236]],[260,[252,158,236]],[300,[252,110,228]],[340,[252,57,214]],[360,[251,59,214]]],
    arc:[[270,[240,2,214]],[280,[235,2,211]],[300,[217,2,195]],[320,[174,1,158]],[360,[174,1,158]]]},
  masculino: {
    weight:{ref:'42,7 kg',w:185,capH:36,x:204,base:404,align:'left'}, pct:{ref:'13,6%',w:118,capH:27,x:568.5,base:369,align:'center'},
    fatMass:{ref:'5,8 kg',w:126,capH:31,x:859,base:345,align:'left'}, leanMass:{ref:'36,8 kg',w:156,capH:30,x:863,base:448,align:'left'},
    digit:{ref:'7',w:19,capH:21,x:295.5,base:553,align:'center'},
    fold:{ref:'10,1 mm',w:106,capH:18.5,x:445,ends:[697,743,787,831,874,917,961],dy:-6,max:140},
    girth:{ref:'29,0 cm',w:94,capH:16.5,x:977.5,ends:[664,695,725,755,785,815,846,876,906,937,967,999],dy:-4,max:128},
    soma:{ref:'58,1 mm',w:109,capH:15.4,x:454,base:1014,max:140},
    ring:{cx:562,cy:376.5,r:96},
    base:[[0,[0,158,253]],[20,[0,172,253]],[40,[0,186,252]],[60,[0,199,253]],[80,[0,209,253]],[100,[5,215,253]],[120,[55,216,252]],[140,[89,220,252]],[160,[112,225,251]],[180,[130,230,252]],[200,[147,234,252]],[220,[147,235,253]],[240,[114,223,253]],[260,[84,215,253]],[300,[30,180,253]],[320,[0,160,253]],[340,[0,148,253]],[360,[0,158,253]]],
    arc:[[270,[0,165,253]],[280,[1,154,253]],[300,[0,131,253]],[320,[0,96,254]],[360,[0,96,254]]]},
};
function drawReport(canvas, model, background, fmt) {
  const W=1122, H=1402;
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  ctx.scale(1080 / W, 1350 / H);
  ctx.drawImage(background, 0, 0, W, H);
  const spec = REPORT_SPEC[model.female ? 'feminino' : 'masculino'];
  const FONT = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';
  const val = (v, unit, digits) => Number.isFinite(v) ? fmt(v, unit, digits) : '—';
  function put(str, o, x, base, color, max) {
    if (str === '' || str == null) return;
    const size = o.capH / 0.716;
    ctx.font = '700 ' + size + 'px ' + FONT;
    const ref = ctx.measureText(o.ref).width;
    let sx = Math.min(1.5, Math.max(0.8, o.w / ref));
    const cap = max || o.max;
    const width = ctx.measureText(str).width * sx;
    if (cap && width > cap) sx *= cap / width;
    ctx.save();
    ctx.translate(x, base); ctx.scale(sx, 1);
    ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.05; ctx.strokeStyle = color;
    ctx.strokeText(str, 0, 0); ctx.fillText(str, 0, 0);
    ctx.restore();
  }
  const WHITE = '#ffffff', INK = '#0b0b1f';
  // anel de gordura: base em degradê cônico (cores medidas na arte) e arco mais escuro por cima
  const stops = list => list.map(([deg, c]) => [deg / 360, 'rgb(' + c.join(',') + ')']);
  const ring = spec.ring;
  if (Number.isFinite(model.fatPercent)) {
    const cone = (list, from) => {
      if (ctx.createConicGradient) { const g = ctx.createConicGradient(from || 0, ring.cx, ring.cy); for (const [p, c] of stops(list)) g.addColorStop(p, c); return g; }
      const g = ctx.createLinearGradient(ring.cx - ring.r, ring.cy, ring.cx + ring.r, ring.cy); const mid = list[Math.floor(list.length / 2)][1];
      g.addColorStop(0, 'rgb(' + mid.join(',') + ')'); g.addColorStop(1, 'rgb(' + list[0][1].join(',') + ')'); return g;
    };
    ctx.lineWidth = 32; ctx.lineCap = 'butt';
    ctx.strokeStyle = cone(spec.base); ctx.beginPath(); ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2); ctx.stroke();
    if (model.fatPercent > 0) {
      const end = -Math.PI / 2 + Math.PI * 2 * Math.min(100, model.fatPercent) / 100;
      ctx.strokeStyle = cone(spec.arc); ctx.beginPath(); ctx.arc(ring.cx, ring.cy, ring.r, -Math.PI / 2, end); ctx.stroke();
    }
  }
  put(val(model.weight, 'kg'), spec.weight, spec.weight.x, spec.weight.base, WHITE, 200);
  put(Number.isFinite(model.fatPercent) ? fmt(model.fatPercent) + '%' : '—', spec.pct, spec.pct.x, spec.pct.base, WHITE, 120);
  put(val(model.fatMass, 'kg'), spec.fatMass, spec.fatMass.x, spec.fatMass.base, WHITE, 165);
  put(val(model.leanMass, 'kg'), spec.leanMass, spec.leanMass.x, spec.leanMass.base, WHITE, 180);
  if (model.protocol === 3 || model.protocol === 7) put(String(model.protocol), spec.digit, spec.digit.x, spec.digit.base, WHITE, 34);
  const ids = ['tricipital','subescapular','suprailiaca','peitoral','axilarMedia','abdominal','coxa'];
  ids.forEach((id, i) => {
    const row = (model.folds || []).find(r => r.id === id);
    put(val(row && row.value, 'mm'), spec.fold, spec.fold.x, spec.fold.ends[i] + spec.fold.dy, INK);
  });
  spec.girth.ends.forEach((end, i) => put(val(model.girths[i] && model.girths[i].value, 'cm'), spec.girth, spec.girth.x, end + spec.girth.dy, INK));
  put(val(model.foldSum, 'mm'), spec.soma, spec.soma.x, spec.soma.base, WHITE);
  recolor341(canvas, model.accent, model.female);
  return canvas;
}
