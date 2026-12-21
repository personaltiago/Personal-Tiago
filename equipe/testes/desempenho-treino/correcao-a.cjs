'use strict';
// Monta e aplica, SÓ PARA TESTE, a correção por área que leva o protótipo A (chave de busca memorizada) para o bloco
// ap-cardio-teacher do professor.html. Nenhum arquivo .agenda.json fica no repositório: o pacote de teste é gerado onde
// for pedido (fora da raiz) e serve para o mecanismo real e para os testes comparativos. Não é para assinar nem distribuir.
// Uso: node equipe/testes/desempenho-treino/correcao-a.cjs --saida /caminho/fora/do/repo/Teste.agenda.json [pacote-base.agenda.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAIZ = path.resolve(__dirname, '../../..');
const BASE = 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const BLOCO = 'ap-cardio-teacher';
const sha = x => crypto.createHash('sha256').update(x, 'utf8').digest('hex');

// O conteúdo do protótipo sem as linhas de comentário de cabeçalho (o comportamento é o mesmo do arquivo injetado nos testes).
function prototipo() {
  return fs.readFileSync(path.join(__dirname, 'prototipos/a-chave-de-busca.js'), 'utf8').split('\n').filter(l => !l.startsWith('//')).join('\n').trim();
}

function bloco(html, id) {
  const tag = `<script id="${id}">`, i = html.indexOf(tag);
  if (i < 0 || html.indexOf(tag, i + 1) >= 0) throw new Error(`bloco ${id} ausente ou repetido`);
  const ini = i + tag.length, fim = html.indexOf('</script', ini);
  return {ini, fim, texto: html.slice(ini, fim)};
}

function montar(pacoteBase = BASE) {
  const pk = JSON.parse(fs.readFileSync(path.resolve(RAIZ, pacoteBase), 'utf8'));
  const antes = bloco(pk.files['professor.html'], BLOCO).texto;
  const depois = antes + '\n' + prototipo() + '\n';
  return {format: 'agenda-patch/2', appId: pk.appId, bridgeVersion: pk.bridgeVersion, dataSchema: pk.dataSchema,
    id: 'professor-ficha-busca-rapida', area: 'professor', module: 'exercicios', version: '1.0.0',
    title: 'Ficha de treino mais rápida ao voltar ao app',
    notes: 'TESTE ISOLADO. Memoriza a chave de busca do catálogo; não muda dados, alarmes, descansos nem cronômetros.',
    changes: [{page: 'professor.html', id: BLOCO, before: sha(antes), after: sha(depois), content: depois}]};
}

// Aplica como o UpdateAreaPatch: confere o "antes", troca o bloco e confere o "depois".
function aplicar(html, correcao) {
  let saida = html;
  for (const c of correcao.changes) {
    const b = bloco(saida, c.id);
    if (sha(b.texto) !== c.before) throw new Error(`conflito em ${c.id}: o bloco não é o esperado`);
    if (sha(c.content) !== c.after) throw new Error(`conteúdo de ${c.id} não confere com o "depois"`);
    saida = saida.slice(0, b.ini) + c.content + saida.slice(b.fim);
  }
  return saida;
}

module.exports = {montar, aplicar, BLOCO};

if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--saida');
  const destino = i >= 0 ? path.resolve(args[i + 1]) : '';
  if (!destino || destino.startsWith(RAIZ + path.sep)) { console.error('Informe --saida FORA do repositório.'); process.exit(2); }
  const correcao = montar(args.find(a => a.endsWith('.agenda.json') && a !== args[i + 1]) || BASE);
  fs.writeFileSync(destino, JSON.stringify(correcao));
  const c = correcao.changes[0];
  console.log(`${destino}\n${c.id}: antes ${c.before}\n${' '.repeat(c.id.length)}  depois ${c.after}`);
}
