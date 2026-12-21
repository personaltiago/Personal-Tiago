'use strict';
// Monta e aplica, SÓ PARA TESTE, a correção por área C (foco no treino presencial): o protótipo prototipos/c-foco-no-treino.js entra no
// fim do bloco ap-student-archive do professor.html. Mesmo modelo da correcao-a.cjs e da correcao-b.cjs: nenhum .agenda.json de teste
// fica no repositório; o arquivo oficial é o de tools/foco-no-treino/gerar.cjs, que usa esta mesma montagem.
// Uso: node equipe/testes/desempenho-treino/correcao-c.cjs --saida /caminho/fora/do/repo/Teste.agenda.json [pacote-base.agenda.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {aplicar} = require('./correcao-a.cjs');
const RAIZ = path.resolve(__dirname, '../../..');
const BASE = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const BLOCO = 'ap-student-archive';
const sha = x => crypto.createHash('sha256').update(x, 'utf8').digest('hex');

// O protótipo sem as linhas de comentário de cabeçalho (as que começam na coluna 0 com //), como na correcao-b.cjs.
function prototipo(texto = fs.readFileSync(path.join(__dirname, 'prototipos/c-foco-no-treino.js'), 'utf8')) {
  return texto.split('\n').filter(l => !l.startsWith('//')).join('\n').trim();
}

function textoDoBloco(html) {
  const tag = `<script id="${BLOCO}">`, i = html.indexOf(tag);
  if (i < 0 || html.indexOf(tag, i + 1) >= 0) throw new Error(`bloco ${BLOCO} ausente ou repetido`);
  const ini = i + tag.length;
  return html.slice(ini, html.indexOf('</script', ini));
}

// pagina: o professor.html sobre o qual a correção é montada (o bloco é o mesmo com ou sem as correções #341, #342 e #344).
// codigo: outro texto de protótipo (só para os controles negativos dos testes).
function montar(pacoteBase = BASE, pagina, codigo) {
  const pk = JSON.parse(fs.readFileSync(path.resolve(RAIZ, pacoteBase), 'utf8'));
  const antes = textoDoBloco(pagina || pk.files['professor.html']);
  const depois = antes + '\n' + prototipo(codigo) + '\n';
  return {format: 'agenda-patch/2', appId: pk.appId, bridgeVersion: pk.bridgeVersion, dataSchema: pk.dataSchema,
    id: 'professor-foco-no-treino', area: 'professor', module: 'alunos', version: '1.0.0', title: 'Foco no treino presencial',
    notes: 'TESTE ISOLADO. Com o treino presencial aberto, a publicação das áreas dos alunos reaproveita a última área montada; não grava nada.',
    changes: [{page: 'professor.html', id: BLOCO, before: sha(antes), after: sha(depois), content: depois}]};
}

module.exports = {montar, aplicar, prototipo, textoDoBloco, BLOCO};

if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--saida');
  const destino = i >= 0 ? path.resolve(args[i + 1]) : '';
  if (!destino || destino.startsWith(RAIZ + path.sep)) { console.error('Informe --saida FORA do repositório.'); process.exit(2); }
  const correcao = montar(args.find(a => a.endsWith('.agenda.json') && a !== args[i + 1]) || BASE);
  fs.writeFileSync(destino, JSON.stringify(correcao));
  const c = correcao.changes[0];
  console.log(`${destino}\n${c.id}: antes ${c.before}\n${' '.repeat(c.id.length)}  depois ${c.after}`);
}
