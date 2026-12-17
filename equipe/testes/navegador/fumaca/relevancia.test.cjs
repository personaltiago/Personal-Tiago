'use strict';
// Controles positivos (deve dispensar) e negativos (NÃO pode dispensar) da decisão de relevância e da classificação final.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {execFileSync} = require('node:child_process');
const {decidir, lerNameStatusZ} = require('./relevancia.cjs');
const {classificar} = require('./classificar.cjs');
const RAIZ = path.resolve(__dirname, '../../../..');
const A = 'app-fonte/AgendaPersonal_AndroidStudio/';
const z = pares => pares.map(([s, c]) => s + '\0' + c + '\0').join('');
const de = pares => decidir(lerNameStatusZ(z(pares)).itens);
const roda = (pares, msg) => assert.equal(de(pares).rodar, true, msg || JSON.stringify(pares));
const dispensa = (pares, msg) => assert.equal(de(pares).rodar, false, msg || JSON.stringify(pares));

// Executa o script como o workflow faz e devolve exatamente o que ele gravou em GITHUB_OUTPUT.
function saidaGithub(bruto) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'relev-'));
  const ent = path.join(d, 'in.z'), out = path.join(d, 'out');
  if (bruto !== null) fs.writeFileSync(ent, bruto);
  fs.writeFileSync(out, '');
  execFileSync(process.execPath, [path.join(__dirname, 'relevancia.cjs'), ent], {env: {...process.env, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: ''}, stdio: 'pipe'});
  const r = fs.readFileSync(out, 'utf8'); fs.rmSync(d, {recursive: true, force: true}); return r;
}

test('positivo: documentação, relatório, simulação e código nativo Android dispensam', () => {
  dispensa([['M', 'equipe/ESTADO.md']]);
  dispensa([['M', 'CLAUDE.md'], ['A', 'equipe/relatorios/2026-12-14-x.md']]);
  dispensa([['M', 'equipe/seguranca/AUDITORIA.md']]);
  dispensa([['M', 'simulacao/avaliar.py'], ['A', 'simulacao/LEIA-ME.md']]);
  dispensa([['M', A + 'app/src/main/java/com/tiagolima/agendapersonal/AlarmScheduler.java'], ['A', A + 'app/src/test/java/x/Teste.java']]);
  dispensa([['D', 'equipe/relatorios/antigo.md']], 'excluir relatório');
});

test('negativo: conteúdo e qualquer fonte da montagem rodam', () => {
  roda([['A', 'AgendaPersonal-Nova-Correcao-Para-Revisar.agenda.json']]);
  roda([['M', 'equipe/canonico/manifesto.json']]); roda([['M', 'tools/treino-texto/parser.js']]);
  roda([['M', 'tools/treino-texto/parser.js'], ['M', 'equipe/ESTADO.md']], 'misto');
});

test('negativo: renomear/mover relevante para diretório ou extensão dispensável roda (D antigo + A novo)', () => {
  roda([['D', 'tools/treino-texto/parser.js'], ['A', 'equipe/relatorios/parser.md']]);
  roda([['D', 'equipe/canonico/lib.cjs'], ['A', 'simulacao/lib.cjs']]);
  roda([['D', A + 'tools/prepare_assets.cjs'], ['A', A + 'app/src/main/java/x/prepare.java']]);
  roda([['D', 'AgendaPersonal-Copiar-Treino-Para-Revisar.agenda.json']], 'só excluir correção da raiz');
});

test('negativo: critérios estreitos — extensão ou pasta dispensável não basta', () => {
  roda([['A', 'equipe/relatorios/script.cjs']]); roda([['A', 'equipe/seguranca/scan.cjs']]);
  roda([['A', 'tools/copiar-treino/LEIA-ME.md']], '.md dentro de tools/');
  roda([['M', 'equipe/testes/texto-prescricao/exemplo-ficticio.md']], '.md lido pelo teste');
  roda([['A', 'equipe/relatorios/sub/x.md']], 'subpasta não listada');
  roda([['M', A + 'app/src/main/assets/professor.html']]); roda([['M', A + 'app/build.gradle']]); roda([['M', A + 'release.json']]);
  roda([['A', A + 'app/src/main/java/x/pagina.html']], 'html dentro de java/');
  roda([['M', '.github/workflows/simular-descanso.yml']]);
});

test('negativo: nomes com espaço, acento, quebra de linha ou NUL não enganam a decisão', () => {
  dispensa([['A', 'equipe/relatorios/relatório com espaço.md']]);
  roda([['A', 'tools/treino-texto/com espaço.js']]);
  roda([['A', 'equipe/relatorios/a\nrodar=false.md']], 'caractere de controle roda');
  roda([['A', 'equipe/relatorios/a\nrodar=false.md'], ['M', 'tools/treino-texto/parser.js']]);
  assert.equal(saidaGithub(z([['A', 'equipe/relatorios/x\nrodar=false\n.md'], ['M', 'tools/treino-texto/parser.js']])), 'rodar=true\n', 'GITHUB_OUTPUT tem só a decisão');
  assert.equal(saidaGithub(z([['A', 'equipe/relatorios/x\nrodar=true\n.md']])), 'rodar=true\n', 'nome não injeta saída');
  assert.equal(saidaGithub(z([['M', 'equipe/ESTADO.md']])), 'rodar=false\n');
});

test('negativo: entrada vazia, malformada, status desconhecido ou arquivo ausente rodam', () => {
  roda([]); assert.equal(decidir(undefined).rodar, true);
  assert.ok(lerNameStatusZ('M\0equipe/ESTADO.md\0A\0').erro);
  roda([['R100', 'equipe/ESTADO.md']]); roda([['X', 'equipe/ESTADO.md']]); roda([['M', '']]);
  assert.equal(saidaGithub(''), 'rodar=true\n'); assert.equal(saidaGithub('M\0equipe/ESTADO.md\0A\0'), 'rodar=true\n');
  assert.equal(saidaGithub(null), 'rodar=true\n', 'arquivo de entrada ausente');
});

test('toda fonte consumida pela fumaça (rastreada no git ou citada nos scripts) roda', () => {
  const ls = execFileSync('git', ['ls-files', '-z', '--', 'equipe/testes/navegador/fumaca', 'equipe/testes/texto-prescricao', 'equipe/canonico', '.github/workflows/fumaca-navegador.yml', '*.agenda.json'], {cwd: RAIZ}).toString().split('\0').filter(Boolean);
  assert.ok(ls.length > 20, 'git ls-files trouxe poucos arquivos: ' + ls.length);
  for (const f of ls) roda([['M', f]], 'consumido: ' + f);
  const citados = new Set();
  for (const s of ['fumaca.cjs', 'montar-paginas.cjs', 'classificar.cjs', 'relevancia.cjs']) {
    const t = fs.readFileSync(path.join(__dirname, s), 'utf8');
    for (const m of t.matchAll(/['"]((?:equipe|tools)\/[^'"]+)['"]/g)) citados.add(m[1]);
    for (const m of t.matchAll(/require\(['"](\.{1,2}\/[^'"]+)['"]\)/g)) citados.add(path.relative(RAIZ, path.resolve(__dirname, m[1])));
    for (const m of t.matchAll(/['"](AgendaPersonal-[^'"]+\.agenda\.json)['"]/g)) citados.add(m[1]);
  }
  assert.ok(citados.size >= 4, [...citados].join());
  for (const c of citados) roda([['M', c]], 'citado: ' + c);
});

test('classificação: quatro estados distintos e sem dispensa silenciosa', () => {
  const ok = {RODAR: 'true', PREPARO: 'success', MONTAGEM: 'success', CONTROLE: '0', SUITE: '0'};
  assert.equal(classificar(ok).estado, 'EXECUTADO E APROVADO'); assert.equal(classificar(ok).codigo, 0);
  assert.equal(classificar({...ok, SUITE: '1'}).estado, 'EXECUTADO E REPROVADO');
  assert.equal(classificar({...ok, CONTROLE: '1'}).estado, 'EXECUTADO E REPROVADO');
  assert.equal(classificar({...ok, MONTAGEM: 'failure'}).estado, 'EXECUTADO E REPROVADO');
  assert.equal(classificar({RODAR: 'false', PREPARO: 'skipped', MONTAGEM: 'skipped', CONTROLE: '', SUITE: ''}).estado, 'DISPENSADO');
  assert.equal(classificar({RODAR: 'false'}).codigo, 0);
  for (const e of [{...ok, PREPARO: 'failure'}, {...ok, SUITE: '2'}, {...ok, SUITE: ''}, {...ok, CONTROLE: undefined},
    {...ok, RODAR: ''}, {...ok, RODAR: 'talvez'}, {...ok, RODAR: undefined}, {RODAR: 'false', PREPARO: 'success'}]) {
    const r = classificar(e);
    assert.equal(r.estado, 'FALHA DE INFRAESTRUTURA', JSON.stringify(e)); assert.notEqual(r.codigo, 0);
  }
  assert.equal(classificar({...ok, SUITE: '2', CONTROLE: '1'}).estado, 'FALHA DE INFRAESTRUTURA', 'infra prevalece: resultado incompleto não vira reprovação');
});

test('SEMPRE prevalece mesmo se alguém ampliar DISPENSAVEIS demais', () => {
  const {DISPENSAVEIS} = require('./relevancia.cjs');
  DISPENSAVEIS.push(/.*/);
  try {
    dispensa([['M', 'qualquer/coisa.txt']], 'o padrão amplo de teste está ativo');
    for (const f of ['.github/workflows/fumaca-navegador.yml', 'equipe/testes/navegador/fumaca/fumaca.cjs', 'equipe/canonico/lib.cjs',
      'tools/treino-texto/parser.js', 'AgendaPersonal-Copiar-Treino-Para-Revisar.agenda.json', 'package.json']) roda([['M', f]], f);
  } finally { DISPENSAVEIS.pop(); }
});
