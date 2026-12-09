'use strict';
// Testes do motor de interpretação do relatório do professor (tools/relatorio-professor-362/relatorio-professor.js): os mesmos do
// 1.12.357 mais o caso do arredondamento (1.12.362: o guia usa o mesmo arredondamento do relatório, Intl pt-BR).
// TODOS os casos são FICTÍCIOS (o repositório é público: nunca usar dados de aluno real aqui).
// Uso (da raiz): node --test equipe/testes/relatorio-professor-362/regras.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ARQ = path.join(__dirname, '../../../tools/relatorio-professor-362/relatorio-professor.js');
const R = require(ARQ);

// Composição como o app calcula (Jackson-Pollock 7 e 3 dobras + Siri), só para montar casos realistas.
function compor({ sexo, idade, peso, altura, protocolo = 'jp7', dobras, ...resto }) {
  const s = dobras.reduce((x, y) => x + y, 0);
  const d = protocolo === 'jp3'
    ? (sexo === 'male' ? 1.10938 - 0.0008267 * s + 0.0000016 * s ** 2 - 0.0002574 * idade : 1.0994921 - 0.0009929 * s + 0.0000023 * s ** 2 - 0.0001392 * idade)
    : (sexo === 'male' ? 1.112 - 0.00043499 * s + 0.00000055 * s ** 2 - 0.00028826 * idade : 1.097 - 0.00046971 * s + 0.00000056 * s ** 2 - 0.00012828 * idade);
  const gordura = 495 / d - 450, massaGorda = peso * gordura / 100, h = altura / 100;
  const p = resto.perimetros || {};
  return { ...resto, sexo, idade, peso, altura, protocolo, somaDobras: s, gordura, massaGorda, massaLivre: peso - massaGorda, imc: peso / (h * h),
    rcq: p.waist && p.hip ? p.waist / p.hip : undefined };
}
const ids = r => r.alertas.map(a => a.id);
const textos = obj => { const out = []; (function andar(v) { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(andar); else if (v && typeof v === 'object') Object.values(v).forEach(andar); })(obj); return out; };

// 1. Homem fictício muito musculoso, primeira avaliação, objetivo reduzir gordura
const homem = compor({ sexo: 'male', idade: 30, peso: 101, altura: 182, objetivo: 'fatLoss', data: '2026-11-02', dobras: [7, 7, 7, 7, 7, 7, 8],
  perimetros: { armLeft: 41, armRight: 41.5, thighLeft: 64, thighRight: 64.5, calfLeft: 40, calfRight: 40.3, waist: 88, hip: 104 } });
// 2. O mesmo homem fictício seis semanas depois, mesmo protocolo
const homem2 = compor({ ...homem, peso: 100.2, data: '2026-12-14', dobras: [6.5, 6.5, 6.5, 6.5, 7, 7, 7], perimetros: { ...homem.perimetros, waist: 87 } });
// 3. Mesmo homem fictício, mas a nova avaliação usou 3 dobras
const homem3 = compor({ ...homem, data: '2026-12-14', protocolo: 'jp3', dobras: [7, 7, 7], perimetros: { ...homem.perimetros, waist: 87.5 } });
// 5. Aluna fictícia, ganho de massa, peso perto do limite inferior do IMC, coxa com dobra maior (padrão feminino normal)
const aluna = compor({ sexo: 'female', idade: 29, peso: 47.9, altura: 160, objetivo: 'muscleGain', data: '2026-10-05', dobras: [11, 6, 5.5, 5, 5.5, 6.5, 20],
  perimetros: { armLeft: 23, armRight: 23.4, thighLeft: 50, thighRight: 50.2, calfLeft: 30, calfRight: 31, waist: 63, hip: 85 } });
// 6. Aluna fictícia de 66 anos: faixa de IMC de pessoas idosas
const idosa = compor({ sexo: 'female', idade: 66, peso: 66, altura: 158, objetivo: 'maintenance', data: '2026-09-10', dobras: [20, 17, 18, 14, 16, 19, 16],
  perimetros: { waist: 84, hip: 102 } });

test('caso 1: primeira avaliação de homem muito musculoso dispara R1, R3, R4 e R5', () => {
  const r = R.interpretar(homem, null);
  assert.equal(r.modo, 'ponto-inicial');
  for (const id of ['R1', 'R3', 'R4', 'R5', 'R10']) assert.ok(ids(r).includes(id), id);
  for (const id of ['R2', 'R6', 'R8', 'R9', 'R11']) assert.ok(!ids(r).includes(id), id);
  const r1 = r.alertas.find(a => a.id === 'R1');
  assert.match(r1.texto, /não foi adotada como meta individual/);
  assert.match(r1.texto, /abaixo de 82,8 kg/);
  assert.match(r.alertas.find(a => a.id === 'R3').titulo, /muito alto/);
  assert.equal(r.evolucao.disponivel, false);
  assert.match(r.roteiro[0].paraAluno, /ponto de partida/);
  assert.ok(r.resumo.naoConcluir.some(t => /primeira avaliação/.test(t)));
});

test('caso 2: reavaliação comparável mostra variações e trata 3 mm nas dobras como possível variação de técnica (R8)', () => {
  const r = R.interpretar(homem2, homem);
  assert.equal(r.modo, 'reavaliacao');
  assert.ok(ids(r).includes('R8'));
  assert.ok(!ids(r).includes('R9'));
  const linha = n => r.evolucao.linhas.find(l => l.indicador === n);
  assert.equal(linha('Peso').variacao, -0.8);
  assert.equal(linha('Cintura').variacao, -1);
  assert.equal(linha('Soma das dobras').variacao, -3);
  assert.ok(r.evolucao.linhas.every(l => l.comparavel));
  assert.match(r.evolucao.leitura[0], /mudanças medidas, não conclusões/);
  assert.match(r.roteiro[0].paraAluno, /02\/11\/2026/);
  assert.match(r.roteiro[0].paraAluno, /variação da medida/);
});

test('caso 3: protocolo trocado de 7 para 3 dobras limita a comparação (R9) e não usa R8', () => {
  const r = R.interpretar(homem3, homem);
  assert.ok(ids(r).includes('R9'));
  assert.ok(!ids(r).includes('R8'));
  const l = Object.fromEntries(r.evolucao.linhas.map(x => [x.indicador, x.comparavel]));
  assert.equal(l['Peso'], true);
  assert.equal(l['Cintura'], true);
  assert.equal(l['Gordura estimada'], false);
  assert.equal(l['Soma das dobras'], false);
});

test('caso 4: dados faltando não quebram e viram conferência', () => {
  const r = R.interpretar({ sexo: 'male', idade: 40, peso: 80, altura: 175, data: '2026-12-01', perimetros: { waist: 90 } }, null);
  assert.ok(ids(r).includes('DADOS'));
  assert.ok(ids(r).includes('R5'));
  assert.match(r.alertas.find(a => a.id === 'DADOS').texto, /gordura estimada/);
  assert.match(r.alertas.find(a => a.id === 'DADOS').texto, /quadril/);
  assert.deepEqual(r.indicadores.map(i => i.id), ['peso', 'imc', 'cintura']);
});

test('caso 5: aluna com ganho de massa perto do limite do IMC (R11), sem alerta de dobra isolada', () => {
  const r = R.interpretar(aluna, null);
  assert.ok(ids(r).includes('R11'));
  assert.ok(ids(r).includes('R5'));
  assert.match(r.alertas.find(a => a.id === 'R5').texto, /redução de gordura não se aplicam/);
  assert.ok(ids(r).includes('R5b'));
  assert.equal(r.alertas.find(a => a.id === 'R5b').nivel, 'info');
  assert.ok(!ids(r).includes('R6'), 'panturrilha com 1 cm não passa do limite de 2 cm');
  assert.ok(!ids(r).some(id => id === 'R7'));
  assert.match(r.alertas.find(a => a.id === 'R11').texto, /0,5 kg acima/);
  assert.equal(r.lados.length, 3);
});

test('caso 6: 60 anos ou mais usa a faixa de IMC de pessoas idosas', () => {
  const r = R.interpretar(idosa, null);
  assert.ok(r.indicadores.find(i => i.id === 'imc').interpretacao.includes('Ministério da Saúde'));
  assert.match(r.indicadores.find(i => i.id === 'imc').interpretacao, /dentro da faixa/);
  assert.ok(!ids(r).includes('R4'));
  assert.ok(!ids(r).includes('R11'));
});

test('faixas usam a gordura como aparece no texto (13,96% vira 14,0% e está dentro da faixa atlética feminina)', () => {
  const r = R.interpretar({ sexo: 'female', idade: 29, peso: 50, altura: 160, objetivo: 'muscleGain', gordura: 13.96, massaGorda: 6.98, massaLivre: 43.02, somaDobras: 60, protocolo: 'jp7', data: '2026-10-05', perimetros: { waist: 63, hip: 85 } });
  assert.ok(!ids(r).includes('R5b'));
  assert.match(r.indicadores.find(i => i.id === 'gordura').interpretacao, /14,0%, na faixa atlética/);
});

test('gordura muito baixa: pode ser erro ou pessoa muito magra; muito alta: acompanhar cintura e peso (R12)', () => {
  const base = { idade: 30, peso: 70, altura: 175, objetivo: 'maintenance', somaDobras: 40, protocolo: 'jp7', data: '2026-12-01', perimetros: { waist: 80, hip: 95 } };
  const caso = (sexo, gordura) => R.interpretar({ ...base, sexo, gordura, massaGorda: 70 * gordura / 100, massaLivre: 70 - 70 * gordura / 100 });
  const baixo = caso('male', 2.9).alertas.find(a => a.id === 'R5b');
  assert.equal(baixo.nivel, 'conferir');
  assert.match(baixo.paraVoce, /erro de medida ou uma pessoa muito magra/);
  assert.match(baixo.paraVoce, /se repetir, é característica da pessoa/);
  assert.equal(caso('male', 3).alertas.find(a => a.id === 'R5b').nivel, 'info');
  assert.equal(caso('female', 10.9).alertas.find(a => a.id === 'R5b').nivel, 'conferir');
  const alto = caso('male', 24.1);
  assert.ok(ids(alto).includes('R12'));
  assert.match(alto.alertas.find(a => a.id === 'R12').paraVoce, /Não é erro seu/);
  assert.match(alto.roteiro[3].paraAluno, /cintura e o peso/);
  assert.ok(!ids(caso('male', 24)).includes('R12'));
  assert.ok(ids(caso('female', 31.1)).includes('R12'));
  assert.ok(!ids(caso('female', 31)).includes('R12'));
});

test('limites aprovados: lados 2 cm, dobras 4 mm, índice 25/27, margem 1 kg, massas 0,1 kg', () => {
  const base = { sexo: 'male', idade: 30, peso: 80, altura: 180, objetivo: 'performance', gordura: 15, massaGorda: 12, massaLivre: 68, somaDobras: 80, protocolo: 'jp7', data: '2026-12-01' };
  assert.ok(ids(R.interpretar({ ...base, perimetros: { armLeft: 40, armRight: 42 } })).includes('R6'));
  assert.ok(!ids(R.interpretar({ ...base, perimetros: { armLeft: 40, armRight: 41.9 } })).includes('R6'));
  const ant = { ...base, data: '2026-11-01' };
  assert.ok(ids(R.interpretar({ ...base, somaDobras: 83.9 }, ant)).includes('R8'));
  assert.ok(!ids(R.interpretar({ ...base, somaDobras: 84 }, ant)).includes('R8'));
  const alto = ml => R.interpretar({ ...base, altura: 200, peso: 110, massaLivre: ml, massaGorda: 110 - ml }).alertas.find(a => a.id === 'R3');
  assert.equal(alto(99.9), undefined);
  assert.match(alto(100).titulo, /alto/);
  assert.doesNotMatch(alto(100).titulo, /muito/);
  assert.match(alto(108).titulo, /muito alto/);
  const perto = peso => ids(R.interpretar({ ...base, altura: 160, peso, massaGorda: peso * 0.2, massaLivre: peso * 0.8 })).includes('R11');
  assert.equal(perto(47.36 + 0.99), true);
  assert.equal(perto(47.36 + 1.01), false);
  assert.ok(ids(R.interpretar({ ...base, massaGorda: 12.2 })).includes('R2'));
  assert.ok(!ids(R.interpretar({ ...base, massaGorda: 12.05 })).includes('R2'));
});

test('todos os casos: textos sem lacunas, sem palavras acusatórias, determinísticos', () => {
  const casos = [[homem, null], [homem2, homem], [homem3, homem], [aluna, null], [idosa, null],
    [{ sexo: 'male', idade: 40, peso: 80, altura: 175, data: '2026-12-01', perimetros: { waist: 90 } }, null]];
  for (const [a, b] of casos) {
    const r = R.interpretar(a, b);
    assert.deepEqual(R.interpretar(a, b), r, 'mesma entrada, mesma saída');
    for (const t of textos(r)) {
      assert.doesNotMatch(t, /undefined|NaN|Infinity|\[object|\bnull\b/, t);
      assert.doesNotMatch(t, /anaboliz|esteroid|doping|fraude|mentir|culpa/i, t);
      assert.doesNotMatch(t, /\d\.\d/, 'número com ponto decimal: ' + t);
    }
    assert.ok(r.roteiro.length === 5);
    assert.ok(r.conclusao.devolutiva.length > 40);
  }
});

test('o bloco pode ir para dentro de <script> em avaliacoes.html', () => {
  const s = fs.readFileSync(ARQ, 'utf8');
  assert.ok(!/<\/script/i.test(s));
  assert.ok(!/\brequire\(|\bfetch\(|XMLHttpRequest|localStorage|indexedDB/.test(s), 'sem rede, sem armazenamento');
});

// 1.12.362: arredondamento igual ao do relatório. Aluna FICTÍCIA com peso de duas casas (42,65 kg): toFixed(1) dava 42,6 no guia e o
// relatório (Intl pt-BR) mostrava 42,7; o texto de R11 dizia "42,6 kg está 0,5 kg acima de 42,2 kg" (a conta mostrada dá 0,4).
test('1.12.362: peso de duas casas aparece com o mesmo arredondamento do relatório e a conta do R11 fecha', () => {
  const fina = compor({ sexo: 'female', idade: 31, peso: 42.65, altura: 151, objetivo: 'muscleGain', data: '2026-10-19', dobras: [10.1, 5.8, 5, 5.2, 5.3, 5.9, 20.8],
    perimetros: { armLeft: 22, armRight: 22, thighLeft: 43.2, thighRight: 43, calfLeft: 27.5, calfRight: 28.4, waist: 64, hip: 83.5 } });
  const r = R.interpretar(fina, null);
  const relatorio = v => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
  const r11 = r.alertas.find(a => a.id === 'R11');
  assert.ok(r11, 'R11 (peso perto do limite inferior do IMC)');
  assert.match(r11.texto, new RegExp('O peso \\(' + relatorio(42.65) + ' kg\\)'));
  assert.equal(relatorio(42.65), '42,7');
  const [, peso, margem, limite] = r11.texto.match(/\(([\d,]+) kg\) está ([\d,]+) kg acima do limite inferior da faixa do IMC \(([\d,]+) kg\)/);
  const n = s => Number(s.replace(',', '.'));
  assert.equal(Math.round((n(peso) - n(limite)) * 10) / 10, n(margem), 'a diferença mostrada fecha com os números mostrados: ' + r11.texto);
  assert.ok(!textos(r).some(t => /42,6 kg/.test(t)), 'nenhum texto do guia mostra 42,6 kg');
  assert.ok(textos(r).some(t => /42,7 kg/.test(t)));
});
test('1.12.362: zero negativo e valores de uma casa não mudam', () => {
  const fmtNovo = v => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v).replace(/^-0(,0+)?$/, '0$1');
  assert.equal(fmtNovo(-0), '0,0'); assert.equal(fmtNovo(-0.04), '0,0'); assert.equal(fmtNovo(-1.5), '-1,5'); assert.equal(fmtNovo(13.6), '13,6'); assert.equal(fmtNovo(101), '101,0');
});
