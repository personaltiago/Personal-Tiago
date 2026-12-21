'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { aplicar, sha256 } = require('./proposta.cjs');

const caminho = path.resolve(
  __dirname,
  '../../../../AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json',
);
const raw = fs.readFileSync(caminho);
assert.equal(sha256(raw), 'eb897904a8a26f04e75d8a910600beae9c9ec2cc36cc7f787f3d4e0ca5e6d84f');
const base = JSON.parse(raw).files;
function candidato(arquivo) {
  if (arquivo === '--correcao-a') {
    const A = require('../../desempenho-treino/correcao-a.cjs');
    const html = A.aplicar(base['professor.html'], A.montar());
    const hash = sha256(html);
    assert.equal(hash, 'dbf1b22577bf3b6b4487fa21d83037b18985d3ca46dc87548a4bf78aae09d9ef');
    console.log('Correção A em memória, SHA-256 do professor.html', hash);
    return html;
  }
  if (arquivo) {
    const pacote = fs.readFileSync(arquivo);
    console.log('Pacote externo, SHA-256', sha256(pacote));
    return JSON.parse(pacote).files['professor.html'];
  }
  const html = aplicar(base['professor.html']);
  console.log('Proposta em memória, SHA-256 do professor.html', sha256(html));
  return html;
}

function abrir() {
  return chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ['--disable-background-networking'],
  });
}
module.exports = { abrir, base, candidato, sha256 };
