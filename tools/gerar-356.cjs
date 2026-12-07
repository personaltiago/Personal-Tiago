'use strict';
// Gera o 1.12.356 / 462 (sem assinatura) a partir da referência 1.12.349 / 455 (assinada).
// Uma só mudança, em avaliacoes.html, bloco ap-fotos-medidas: as 17 fotos de referência (perímetros e dobras) passam a WebP
// (tools/fotos-medidas-356/fotos.json, gerado por codificar.py: mesmas dimensões, qualidade 78). O código do bloco, os nomes e as telas não mudam.
// Uso: node tools/gerar-356.cjs [pacote-1.12.349.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const VERSION = '1.12.356', SEQUENCE = 462, BASE_VERSION = '1.12.349';
const BASE_SHA = '3f3e10ed070868d604b8aa37ac63e448f492ab0c90e4c34ee1e192173354d004';
const TITLE = 'Fotos de referência das medidas mais leves';
const SUMMARY = 'As 17 fotos de referência das medidas e dobras ficam com o mesmo tamanho e aparência, ocupando ~8x menos espaço.';
const NOTES = 'Avaliação física: as 17 fotos de referência (perímetros e dobras cutâneas) que abrem em "Ver foto" foram recodificadas em WebP, com as mesmas dimensões. As telas, os botões, as miniaturas, o Anterior/Próxima e a troca Masculina/Feminina do peitoral continuam iguais. O pacote diminui cerca de 3,2 MB. Não mexe em dados, descanso, alarmes, notificações nem no professor. Inclui tudo do 1.12.349.';
const FOTOS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fotos-medidas-356', 'fotos.json'), 'utf8'));
function trocarFotos(html) {
  const a = html.indexOf('<script id="ap-fotos-medidas">'), e = html.indexOf('</script>', a);
  assert.ok(a > 0 && e > a && html.indexOf('<script id="ap-fotos-medidas">', a + 1) < 0, 'bloco ap-fotos-medidas não encontrado uma vez');
  let n = 0;
  const bloco = html.slice(a, e).replace(/"([\w.-]+)":"data:image\/\w+;base64,[A-Za-z0-9+\/=]+"/g, (todo, nome) => {
    assert.ok(FOTOS[nome], 'foto sem substituta: ' + nome); n++; return JSON.stringify(nome) + ':' + JSON.stringify(FOTOS[nome]);
  });
  assert.equal(n, 17, 'esperava 17 fotos, achei ' + n);
  assert.equal(Object.keys(FOTOS).length, 17);
  return html.slice(0, a) + bloco + html.slice(e);
}
function gerar(basePath) {
  const bruto = fs.readFileSync(basePath);
  assert.equal(crypto.createHash('sha256').update(bruto).digest('hex'), BASE_SHA, 'a base não é o pacote 1.12.349');
  const { agendaSignature, ...base } = JSON.parse(bruto);
  assert.equal(base.version, BASE_VERSION);
  const files = { ...base.files, 'avaliacoes.html': trocarFotos(base.files['avaliacoes.html']) };
  return { ...base, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.349-Sem-Importar-Pdf-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.356-Fotos-Medidas-Leves-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', crypto.createHash('sha256').update(json).digest('hex'), 'bytes', json.length);
}
module.exports = { gerar, VERSION, SEQUENCE };
