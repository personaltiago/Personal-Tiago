'use strict';
// As peças recortadas, montadas de novo na pose parada, têm de dar a mesma ilustração. node prova/recorte.cjs [saida.png]
// Mostra, por ilustração, a fração de pixels visíveis que mudou de forma perceptível; reprova acima de 1%. O que sobra nos filhotes de gato e lobo
// é a pata de trás de lá: na ilustração só aparece um pedaço dela, e a peça usa uma pata inteira copiada da outra (`doador`).
const fs = require('node:fs'), path = require('node:path'), {chromium} = require('playwright'), A = require('./artes.cjs'), D = path.join(__dirname, '..');
(async () => {
  const rigs = JSON.parse(fs.readFileSync(path.join(D, 'dados/rigs.json'), 'utf8')), nav = await chromium.launch({args: ['--no-sandbox']}), p = await nav.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({content: fs.readFileSync(path.join(D, 'motor/motor.js'), 'utf8') + ';window.M = AP_PET_MOTOR;'});
  const R = []; for (const [k, rig] of Object.entries(rigs)) R.push([k, ...await p.evaluate(async ([uri, rig, quer]) => {
    const im = new Image(); im.src = uri; await im.decode(); const pet = M.montar(im, rig), S = 512, A = pet.atlas.width, novo = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#4d8f3a'; g.fillRect(0, 0, S, S); return [c, g]; };
    const [, a] = novo(), [cb, b] = novo(); a.drawImage(im, 0, 0, S, S); for (const q of pet.camadas) { const [u0, v0, u1, v1] = q.uvc.map(v => v * A); b.drawImage(pet.atlas, u0, v0, u1 - u0, v1 - v0, q.caixa[0] * S, q.caixa[1] * S, u1 - u0, v1 - v0); }
    const x = a.getImageData(0, 0, S, S).data, I = b.getImageData(0, 0, S, S), y = I.data, so = document.createElement('canvas').getContext('2d'); so.canvas.width = so.canvas.height = S; so.drawImage(im, 0, 0, S, S); const al = so.getImageData(0, 0, S, S).data; let ruim = 0, visto = 0, pior = 0;
    for (let i = 0; i < x.length; i += 4) { if (al[i + 3] > 60) visto++; const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 40) { ruim++; y[i] = 255; y[i + 1] = 0; y[i + 2] = 255; } pior = Math.max(pior, d); }
    b.putImageData(I, 0, 0); return [ruim / visto, pior, quer ? cb.toDataURL() : null];
  }, [A.retrato(k), rig, !!process.argv[2]])]);
  await nav.close(); for (const [k, f, d] of R) if (f > .002) console.log(k.padEnd(24), (f * 100).toFixed(2) + '%', 'maior diferença', d); const pior = Math.max(...R.map(r => r[1])); console.log(R.length + ' ilustrações; pior ' + (pior * 100).toFixed(2) + '%');
  if (process.argv[2]) { const os = require('node:os'), cp = require('node:child_process'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-')), F = R.map((r, i) => { const f = path.join(d, i + '.png'); fs.writeFileSync(f, Buffer.from(r[3].split(',')[1], 'base64')); return f; }); cp.execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nF=[Image.open(f).convert('RGB').resize((250,250)) for f in sys.argv[2:]]\nS=Image.new('RGB',(2000,250*(-(-len(F)//8))))\nfor i,f in enumerate(F): S.paste(f,(i%8*250,i//8*250))\nS.save(sys.argv[1])`, process.argv[2], ...F]); fs.rmSync(d, {recursive: true}); }
  if (pior > .01) process.exitCode = 1;
})();
