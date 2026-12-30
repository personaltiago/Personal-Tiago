'use strict';
// A junção do pet (tools/pet-na-conta-426/bloco.js) com o modelo REAL do pet, tirado do pacote. Dados fictícios. Uso: node --test equipe/testes/pet-na-conta/juntar.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.resolve(__dirname, '../../..'), pacote = fs.readdirSync(RAIZ).filter(f => /^AgendaPersonal-1\.12\.42[56]-.*\.agenda\.json$/.test(f)).sort().pop();
const html = JSON.parse(fs.readFileSync(path.join(RAIZ, pacote), 'utf8')).files['index.html'], i = html.indexOf('>', html.indexOf('id="ap-student-mascot-model"')) + 1;
const w = {addEventListener() {}, document: {addEventListener() {}}, setInterval() {}, navigator: {onLine: false}}; w.globalThis = w.window = w; vm.createContext(w);
vm.runInContext(html.slice(i, html.indexOf('</script>', i)), w); vm.runInContext(fs.readFileSync(path.join(RAIZ, 'tools/pet-na-conta-426/bloco.js'), 'utf8'), w);
const M = w.APMascotModel, J = w.APPetNaConta.juntar, limpo = v => JSON.parse(JSON.stringify(v)), copia = limpo;
const DIA = 86400000, T0 = new Date(2026, 0, 4, 10).getTime();
const treina = (s, d, id = 't' + d) => M.reward(s, {id, startedAt: T0 + d * DIA, finishedAt: T0 + d * DIA + 3600000, incomplete: false, exerciseRecords: [{done: [true]}]}, 3).state;
const faz = (s, a, x, t = T0) => { const r = M.change(s, a, x, t); assert.ok(r.ok, r.error); return r.state; };
const pet = (dias, nome = 'Mimi') => { let s = faz(faz(M.fresh(3), 'species', 'kitten'), 'name', nome); for (const d of dias) s = treina(s, d); s.petRevision = 10; return s; };
const eq = (a, b) => assert.deepEqual(limpo({...a, petRevision: 0}), limpo({...b, petRevision: 0}));

test('celular novo, com um pet vazio que já ganhou pontos: vale o da conta, e o treino novo soma uma vez', () => {
  let conta = pet([1, 2, 8]); conta = faz(faz(conta, 'buy', 'cap'), 'use', 'cap');
  let novo = treina(treina(M.fresh(3), 8), 9); novo.petRevision = 999; // presencial repetido (dia 8) e um treino novo (dia 9)
  const s = J(null, novo, conta); assert.equal(s.species, 'kitten'); assert.equal(s.name, 'Mimi'); assert.equal(s.equipped.head, 'cap'); assert.equal(s.xp, 400); assert.equal(s.coins, 250); assert.equal(s.rewards.length, 4);
});
test('dois aparelhos: compras, comida e escolhas dos dois lados se somam', () => {
  const base = pet([1, 2, 8, 9]), a = faz(faz(copia(base), 'buy', 'cap'), 'buy', 'fruit'), b = faz(treina(copia(base), 10), 'name', 'Tigre'); a.petRevision = 20; b.petRevision = 30;
  const s = J(base, a, b); assert.ok(s.owned.includes('cap')); assert.equal(s.food.fruit, 1); assert.equal(s.name, 'Tigre'); assert.equal(s.coins, 500 - 150 - 25); assert.equal(s.xp, b.xp); eq(J(b, b, s), s);
});
test('a mesma peça comprada nos dois aparelhos é paga uma vez', () => { const base = pet([1, 2, 8, 9]), s = J(base, faz(copia(base), 'buy', 'cap'), faz(copia(base), 'buy', 'cap')); assert.equal(s.coins, 250); });
test('comida servida some; cor comprada com XP também entra', () => {
  let base = faz(pet([1, 2, 8]), 'buy', 'fruit'), a = faz(copia(base), 'use', 'fruit'), b = faz(copia(base), 'buy', M.colorItemId('kitten', 'white')); a.petRevision = 5; b.petRevision = 6;
  const s = J(base, a, b); assert.equal(s.food.fruit, 0); assert.equal(s.xpSpent, 100); assert.equal(s.colors.kitten, 'white'); assert.equal(s.xp, base.xp);
});
test('mudança só na conta vale mesmo com o aparelho mais recente; se os dois mudaram, vale o mais recente', () => {
  const base = pet([1]), a = {...copia(base), petRevision: 90}, b = {...faz(copia(base), 'name', 'Novo'), petRevision: 50}; assert.equal(J(base, a, b).name, 'Novo'); assert.equal(J(base, {...a, name: 'Outro'}, b).name, 'Outro'); assert.equal(J(base, {...a, name: 'Outro', petRevision: 1}, b).name, 'Novo');
});
test('item que esta versão não conhece não se perde', () => { const c = pet([1]); c.owned.push('chapeu-do-futuro'); assert.ok(J(null, M.fresh(3), c).owned.includes('chapeu-do-futuro')); });
test('sorteio: dois aparelhos e a conta sempre chegam ao mesmo pet, sem perder treino nem compra e sem moeda negativa', () => {
  let n = 7; const sorte = k => (n = n * 48271 % 2147483647) % k, loja = M.catalog.filter(c => ['head', 'neck', 'body', 'food', 'home', 'toy'].includes(c.kind) && c.price).map(c => c.id);
  for (let r = 0; r < 300; r++) {
    let conta = pet([0]); const ap = [0, 1].map(() => ({pet: copia(conta), base: copia(conta)})), dias = new Set([0]), comprou = new Set(); let dia = 1;
    const sincroniza = x => { const s = J(x.base, x.pet, conta); s.petRevision = Math.max(x.pet.petRevision, conta.petRevision) + 1; x.pet = copia(limpo(s)); x.base = copia(x.pet); conta = copia(x.pet); };
    for (let k = 0; k < 25; k++) {
      const x = ap[sorte(2)], q = sorte(5);
      if (q === 0) { const antes = x.pet.rewards.length; x.pet = treina(x.pet, dia); if (x.pet.rewards.length > antes) dias.add(dia); dia += 1 + sorte(3); }
      else if (q === 1) { const id = loja[sorte(loja.length)], c = M.change(x.pet, 'buy', id, T0); if (c.ok) { x.pet = c.state; if (M.catalog.find(i => i.id === id).kind !== 'food') comprou.add(id); } }
      else if (q === 2) x.pet = faz(x.pet, 'name', 'N' + k); else sincroniza(x);
      x.pet.petRevision = (x.pet.petRevision || 0) + 1 + k; assert.ok(conta.coins >= 0);
    }
    for (const x of [...ap, ...ap]) sincroniza(x); eq(ap[0].pet, ap[1].pet); eq(ap[0].pet, conta);
    for (const id of comprou) assert.ok(conta.owned.includes(id)); const semana = {}; for (const p of conta.rewards) semana[p.week] = (semana[p.week] || 0) + 1; assert.ok(Object.values(semana).every(v => v <= 3));
    assert.equal(conta.xp, conta.rewards.reduce((t, p) => t + p.xp, 0)); assert.equal(new Set(conta.rewards.map(p => p.day)).size, conta.rewards.length);
  }
});
