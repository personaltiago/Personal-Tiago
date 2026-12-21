'use strict';
// Monta e aplica, SÓ PARA TESTE, a correção por área que leva o protótipo B (catálogo montado uma vez por área de aluno) para o
// fim do bloco ap-workout-timed-series do professor.html. Mesmo modelo da correcao-a.cjs (#341): nenhum .agenda.json de teste fica
// no repositório; o arquivo oficial é o de tools/areas-alunos-rapidas/gerar.cjs, que usa esta mesma montagem.
// Uso: node equipe/testes/desempenho-treino/correcao-b.cjs --saida /caminho/fora/do/repo/Teste.agenda.json [pacote-base.agenda.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {aplicar} = require('./correcao-a.cjs');
const RAIZ = path.resolve(__dirname, '../../..');
const BASE = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const BLOCO = 'ap-workout-timed-series';
const sha = x => crypto.createHash('sha256').update(x, 'utf8').digest('hex');

// O conteúdo do protótipo sem as linhas de comentário de cabeçalho (o comportamento é o mesmo do arquivo injetado nos testes).
function prototipo() {
  return fs.readFileSync(path.join(__dirname, 'prototipos/b-catalogo-por-area.js'), 'utf8').split('\n').filter(l => !l.startsWith('//')).join('\n').trim();
}

function textoDoBloco(html) {
  const tag = `<script id="${BLOCO}">`, i = html.indexOf(tag);
  if (i < 0 || html.indexOf(tag, i + 1) >= 0) throw new Error(`bloco ${BLOCO} ausente ou repetido`);
  const ini = i + tag.length;
  return html.slice(ini, html.indexOf('</script', ini));
}

// pagina: o professor.html sobre o qual a correção é montada (o da referência; com ou sem o #341, o bloco é o mesmo).
function montar(pacoteBase = BASE, pagina) {
  const pk = JSON.parse(fs.readFileSync(path.resolve(RAIZ, pacoteBase), 'utf8'));
  const antes = textoDoBloco(pagina || pk.files['professor.html']);
  const depois = antes + '\n' + prototipo() + '\n';
  return {format: 'agenda-patch/2', appId: pk.appId, bridgeVersion: pk.bridgeVersion, dataSchema: pk.dataSchema,
    id: 'professor-areas-alunos-rapidas', area: 'professor', module: 'exercicios', version: '1.0.0',
    title: 'Volta ao app mais rápida com vários alunos',
    notes: 'TESTE ISOLADO. Monta o catálogo uma vez por área de aluno; não muda dados, alarmes, descansos, cronômetros nem o que vai aos alunos.',
    changes: [{page: 'professor.html', id: BLOCO, before: sha(antes), after: sha(depois), content: depois}]};
}

module.exports = {montar, aplicar, prototipo, BLOCO};

if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--saida');
  const destino = i >= 0 ? path.resolve(args[i + 1]) : '';
  if (!destino || destino.startsWith(RAIZ + path.sep)) { console.error('Informe --saida FORA do repositório.'); process.exit(2); }
  const correcao = montar(args.find(a => a.endsWith('.agenda.json') && a !== args[i + 1]) || BASE);
  fs.writeFileSync(destino, JSON.stringify(correcao));
  const c = correcao.changes[0];
  console.log(`${destino}\n${c.id}: antes ${c.before}\n${' '.repeat(c.id.length)}  depois ${c.after}`);
}
