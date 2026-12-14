'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {decidir} = require('./relevancia.cjs');
const A = 'app-fonte/AgendaPersonal_AndroidStudio/';
const roda = f => assert.equal(decidir(f).rodar, true, JSON.stringify(f));
const dispensa = f => assert.equal(decidir(f).rodar, false, JSON.stringify(f));
test('conteúdo (pacote, correção, canônico, fontes das correções) sempre roda', () => {
  roda(['AgendaPersonal-Nova-Correcao-Para-Revisar.agenda.json']);
  roda(['equipe/canonico/manifesto.json']); roda(['tools/copiar-treino/painel-copiar.js']); roda(['tools/treino-texto/parser.js']);
  roda(['tools/treino-texto/parser.js', 'equipe/ESTADO.md']);
});
test('Android: só código nativo dispensa; assets, gradle, ferramentas e release.json rodam', () => {
  dispensa([A + 'app/src/main/java/com/tiagolima/agendapersonal/AlarmScheduler.java', A + 'app/src/test/java/x/Teste.java']);
  roda([A + 'app/src/main/assets/professor.html']); roda([A + 'tools/prepare_assets.cjs']); roda([A + 'app/build.gradle']); roda([A + 'release.json']);
  roda([A + 'app/src/main/java/x/A.java', A + 'tools/prepare_assets.cjs']);
});
test('documentação e relatórios dispensam', () => {
  dispensa(['equipe/ESTADO.md']); dispensa(['CLAUDE.md', 'equipe/relatorios/2026-12-14-x.md']); dispensa(['equipe/seguranca/AUDITORIA.md']);
});
test('segurança: documentos dispensam, mas o scanner e seus testes rodam', () => {
  dispensa(['equipe/seguranca/AUDITORIA.md']); roda(['tools/verificar-segredos.cjs']); roda(['.github/workflows/verificar-regressao.yml']);
});
test('simulação dispensa; o próprio teste de fumaça e o workflow rodam', () => {
  dispensa(['simulacao/avaliar.py', 'simulacao/LEIA-ME.md']);
  roda(['equipe/testes/navegador/fumaca/fumaca.cjs']); roda(['.github/workflows/fumaca-navegador.yml']);
});
test('dúvida roda: lista vazia, arquivo desconhecido, mistura', () => {
  roda([]); roda(['']); roda(undefined); roda(['arquivo-que-ninguem-conhece.bin']);
  roda(['equipe/ESTADO.md', 'professor.html']);
});
test('.md lido pelo teste e qualquer arquivo de workflow rodam', () => {
  roda(['equipe/testes/texto-prescricao/exemplo-ficticio.md']); roda(['.github/workflows/simular-descanso.yml']);
});
