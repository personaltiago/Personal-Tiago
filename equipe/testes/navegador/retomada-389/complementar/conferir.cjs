'use strict';
// Auditoria das amostras salvas. Não abre o navegador nem consulta o Firebase.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ler = nome => fs.readFileSync(path.join(__dirname, nome), 'utf8');
const grupos = nome => ler(nome).trim().split(/\r?\n/).map(l => JSON.parse(l));
const cargas = grupos('carga300.jsonl');
const replica = grupos('replica150.jsonl');
assert.equal(cargas.length, 4);
assert.equal(replica.length, 12);
function resumo(amostras, campo) {
  const n = amostras.map(x => x[campo]).sort((a,b) => a-b);
  assert.equal(n.length,30);
  assert(n.every(x => Number.isFinite(x) && x >= 0));
  return [(n[14]+n[15])/2,n[28],n[29]].map(x => +x.toFixed(2));
}
for (const densa of [false,true]) {
  for (const separados of [false,true]) {
    for (const nome of ['388','389-inicial','389-revista']) {
      const g = replica.find(x => x.nome===nome && x.densa===densa && x.separados===separados);
      assert.equal(g.n,30);
      assert.equal(Object.values(g.desenhos).reduce((a,b)=>a+b),30);
      if (nome==='388') assert.deepEqual(g.desenhos,{'4':30});
      if (nome==='389-revista') assert.deepEqual(g.desenhos,{'1':30});
    }
  }
  const [antes,depois] = ['1.12.388','1.12.389'].map(versao => {
    const g = cargas.find(x => x.versao===versao && x.densa===densa);
    for (const campo of ['ms','elapsed','instantaneo','serializacoes','desenhos','caracteres']) {
      assert.deepEqual(resumo(g.amostras,campo),g.stats[campo],campo);
    }
    for (const a of g.amostras) {
      assert.equal(a.desenhos,versao==='1.12.388'?4:1);
      assert(a.instantaneo<=a.ms && a.ms<=a.elapsed+0.01);
    }
    return g;
  });
  const a=antes.stats.ms[0], b=depois.stats.ms[0];
  console.log(densa?7:3,'dias por semana',a,'→',b,'ms',((a-b)*100/a).toFixed(4)+'% de redução');
  console.log('Máximo da soma de dadosDoPainel em ms',depois.stats.instantaneo[2],
              '• retomadas acima de 300 ms com intervalos',depois.amostras.filter(x=>x.elapsed>300).length);
}
const t = JSON.parse(ler('transicoes.json'));
assert.deepEqual(t.versoes,['1.12.388','1.12.389']);
assert(t.equivalentes && t.resultado.length===6 && t.fotos.length===5 && t.fotos.every(f=>f.ok));
for (const x of t.resultado) {
  assert.equal(x.a.dia,x.antes);
  assert.equal(x.d.dia,x.depois);
  assert.deepEqual(x.d,x.repetido);
  assert.deepEqual([x.a.vence,x.a.atraso,x.d.vence,x.d.atraso],x.todos?[10,0,0,10]:[4,0,0,4]);
  assert.deepEqual(x.d.aulas.map(v=>v[0]),x.todos?[]:['l5','l7','l9']);
}
const log = ler('verificacoes.txt');
for (const trecho of ['18 de 18 testes oficiais passaram','20 comparações com a referência aprovadas','RESULTADO: aprovado']) assert(log.includes(trecho));
console.log('Consistência dos arquivos conferida. Para repetir os ensaios, consulte o LEIA-ME.');
