'use strict';
// Tira do pacote de referência as ilustrações das poses que arte/poses.py lê (arte/tmp/poses, fora do git). node arte/extrai-poses.cjs
const fs = require('fs'), path = require('path'), A = require('../prova/artes.cjs'), D = path.join(__dirname, 'tmp/poses'), P = A.json('ap-mascot-pose-assets'); fs.mkdirSync(D, {recursive: true}); let n = 0;
for (const e in A.ORDEM) for (const q in P[e]) for (const c in P[e][q]) for (const f in P[e][q][c]) { fs.writeFileSync(path.join(D, [e, q, f, c].join('__') + '.webp'), Buffer.from(P[e][q][c][f].uri.split(',')[1], 'base64')); n++; }
console.log(n, 'ilustrações');
