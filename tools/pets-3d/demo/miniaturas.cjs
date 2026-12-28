// As miniaturas dos ambientes, para os botões do painel da demonstração: node demo/miniaturas.cjs  →  demo/miniaturas/*.webp
// Saem das mesmas ilustrações que o jogo usa. O botão tem uns 113 × 64 pontos na tela do celular; a miniatura tem três vezes isso.
const fs = require('fs'), path = require('path'), {chromium} = require('playwright'), artes = require('../prova/artes.cjs'), L = 340, A = 192;
// onde começa o recorte e a largura dele, na ilustração de 960 × 640: o que distingue o lugar fica acima do nome
const CORTE = {yard: [330, 96, 630], bamboo: [40, 10, 800], forest: [60, 0, 780], lake: [100, 60, 800], cabin: [360, 110, 600], night: [60, 20, 760], beach: [0, 60, 820], snow: [260, 60, 700], autumn: [300, 60, 660]};
(async () => { const n = await chromium.launch({args: ['--no-sandbox']}), p = await n.newPage(); let soma = 0;
  for (const [c, corte] of Object.entries(CORTE)) { const u = await p.evaluate(async ([uri, x, y, w, L, A]) => { const i = new Image(); i.src = uri; await i.decode(); const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = L; t.height = A; g.imageSmoothingQuality = 'high'; g.drawImage(i, x, y, w, w * A / L, 0, 0, L, A); return t.toDataURL('image/webp', .8); }, [artes.casa('home-' + c), ...corte, L, A]);
    if (!u.startsWith('data:image/webp;base64,')) throw Error('miniatura de ' + c); const b = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(__dirname, 'miniaturas', c + '.webp'), b); soma += b.length; }
  await n.close(); console.log(Object.keys(CORTE).length, 'miniaturas,', (soma / 1024).toFixed(0), 'KB'); })();
