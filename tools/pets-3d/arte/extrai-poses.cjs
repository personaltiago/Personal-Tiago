'use strict';
// Tira do pacote de referência as ilustrações das poses que arte/poses.py lê (arte/tmp/poses, fora do git). node arte/extrai-poses.cjs
const fs = require('fs'), path = require('path'), A = require('../prova/artes.cjs'), D = path.join(__dirname, 'tmp/poses'), P = A.json('ap-mascot-pose-assets'); fs.mkdirSync(D, {recursive: true}); let n = 0;
const grava = (nome, uri) => { fs.writeFileSync(path.join(D, nome.join('__') + '.webp'), Buffer.from(uri.split(',')[1], 'base64')); n++; };
for (const e in A.ORDEM) for (const q in P[e]) for (const c in P[e][q]) for (const f in P[e][q][c]) grava([e, q, f, c], P[e][q][c][f].uri);
// lobo e gato sentados trocam de desenho no carinho (afago) e no toque (pata erguida)
for (const q in A.GESTO) for (const e of ['wolf', 'kitten']) { const L = A.json(A.GESTO[q])[e]; for (const c in L) for (const f in L[c]) grava([e, q, f, c], A.retrato([e, f, c, q].join('/'))); }
console.log(n, 'ilustrações');
