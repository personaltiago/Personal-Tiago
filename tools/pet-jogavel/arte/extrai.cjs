'use strict';
// Tira do pacote de referência as ilustrações que os programas em Python desta pasta leem (arte/tmp/png, fora do git). node arte/extrai.cjs
const fs = require('fs'), path = require('path'), A = require('../prova/artes.cjs'), D = path.join(__dirname, 'tmp/png'); fs.mkdirSync(D, {recursive: true});
const grava = (n, uri) => fs.writeFileSync(path.join(D, n + '.webp'), Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')); let n = 0;
for (const e in A.ORDEM) for (const f of ['baby', 'teen', 'adult']) { grava(`image__${e}__${f}`, A.retrato(`${e}/${f}/original`)); n++; A.ORDEM[e].forEach((c, i) => { if (c) { grava(`coat__${e}__${i}__${f}`, A.retrato(`${e}/${f}/${c}`)); n++; } }); }
console.log(n, 'ilustrações em', path.relative(process.cwd(), D) || D);
