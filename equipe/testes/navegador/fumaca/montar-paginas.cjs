'use strict';
// Monta, numa pasta, as quatro páginas que o navegador vai abrir: a referência assinada (manifesto.json → referencia) com as
// correções por área da raiz aplicadas por cima, na ordem em que o app as aplicaria (L.aplicarCorrecao, a mesma regra do
// UpdateAreaPatch: bloco único, hash "antes" conferido, hash "depois" conferido). Conflito ou bloco ausente REPROVA: nunca
// se pula uma correção em silêncio, porque aí o teste passaria sobre uma página que o aluno/professor não receberia.
// Uso: node montar-paginas.cjs <pasta-de-saida> [correcao.agenda.json ...]
//      sem correções na linha de comando, usa as que estão em CORRECOES_PADRAO e existem na raiz.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../../canonico/lib.cjs');
process.chdir(L.RAIZ);

// Independentes entre si (blocos distintos). A da ficha completa é o complemento que forma a referência 1.12.369: já vem nela
// ("presente", como o app diria "Esta correção já está presente.") e não é aplicada de novo. A cópia de ficha e treino (15/12/2026)
// substitui a "Copiar treino entre alunos" do PR #248: as duas mudam os mesmos blocos, então só a nova entra (a antiga conflitaria).
const CORRECOES_PADRAO = [
  'AgendaPersonal-Copiar-Ficha-E-Treino-Para-Revisar.agenda.json',
  'AgendaPersonal-Importacao-Ficha-Treino-Completa-Para-Revisar.agenda.json',
];

function montar(saida, correcoes) {
  const m = L.lerJson('equipe/canonico/manifesto.json');
  const ler = (arquivo, sha) => {
    const bytes = fs.readFileSync(arquivo);
    assert.equal(L.sha256Bytes(bytes), sha, arquivo + ': não tem o SHA-256 do manifesto');
    return JSON.parse(bytes);
  };
  let pacote = L.referenciaEfetiva(m, ler);
  const versao = pacote.version, aplicadas = [], presentes = [];
  // Passo da própria cadeia até a referência (mesmo SHA-256 no manifesto): já está dentro dela, mesmo que um passo seguinte tenha
  // evoluído um dos blocos (a #453 evoluiu ap-treino-texto, da ficha completa). Fora da cadeia, conflito continua reprovando.
  const cadeia = m.pacotes.slice(0, m.pacotes.findIndex(p => p.arquivo === m.referencia.arquivo) + 1).filter(p => p.tipo === 'complemento');
  for (const f of correcoes) {
    const patch = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.equal(patch.format, 'agenda-patch/2', f + ': não é uma correção por área');
    // já presente por inteiro (todo bloco como ela deixa): o app recusa como "já presente"; qualquer outra situação aplica e lança em conflito
    if (patch.changes.length && patch.changes.every(c => L.situacaoMudanca(pacote, c) === 'presente')) { presentes.push(patch.id); continue; }
    if (cadeia.some(p => p.arquivo === path.basename(f) && p.sha256 === L.sha256Bytes(fs.readFileSync(f)))) { presentes.push(patch.id); continue; }
    pacote = L.aplicarCorrecao(pacote, patch);
    aplicadas.push(patch.id);
  }
  fs.mkdirSync(saida, {recursive: true});
  for (const p of L.PAGINAS) fs.writeFileSync(path.join(saida, p), pacote.files[p]);
  return {referencia: m.referencia.id, versao, aplicadas, presentes};
}

module.exports = {montar, CORRECOES_PADRAO};

if (require.main === module) {
  const [saida, ...resto] = process.argv.slice(2);
  assert(saida, 'uso: montar-paginas.cjs <pasta-de-saida> [correcao ...]');
  const lista = resto.length ? resto : CORRECOES_PADRAO.filter(f => fs.existsSync(f));
  console.log(JSON.stringify(montar(path.resolve(saida), lista)));
}
