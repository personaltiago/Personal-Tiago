'use strict';
// Teste rápido (sem navegador) da correção A. Protege contra regressões em três frentes:
//  1. a chave memorizada é IDÊNTICA à original para todos os nomes do catálogo da página, casos-limite e textos aleatórios,
//     na primeira chamada, na repetição (memória) e depois que a memória enche e é limpa (20.000 textos);
//  2. a correção por área só troca o bloco ap-cardio-teacher e mantém o código do cardio byte a byte (o protótipo só é acrescentado);
//  3. o protótipo não embrulha duas vezes e não toca em armazenamento, alarmes ou ponte nativa.
// Uso (da raiz): node equipe/testes/desempenho-treino/testar-chave-de-busca.cjs [pacote-base.agenda.json]
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const {montar, aplicar, BLOCO} = require('./correcao-a.cjs');
const RAIZ = path.resolve(__dirname, '../../..');
const PACOTE = process.argv.find(a => a.endsWith('.agenda.json')) || 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json';
const html = JSON.parse(fs.readFileSync(path.resolve(RAIZ, PACOTE), 'utf8')).files['professor.html'];
const PROTOTIPO = fs.readFileSync(path.join(__dirname, 'prototipos/a-chave-de-busca.js'), 'utf8');
let falhas = 0;
const conferir = (nome, ok, d = '') => { console.log((ok ? 'OK    ' : 'FALHOU ') + nome + (ok || !d ? '' : ' :: ' + d)); if (!ok) falhas++; };

// A função original, tirada da própria página (não reescrita à mão).
const ini = html.indexOf('function workoutSearchKey(');
const fonte = html.slice(ini, html.indexOf('\n', ini));
conferir('a página tem exatamente uma função workoutSearchKey', ini >= 0 && html.indexOf('function workoutSearchKey(', ini + 1) < 0);

function ambiente() {
  // Sem localStorage, Android, fetch ou document: se o protótipo tocar em algo disso, o teste quebra.
  const ctx = {String, Map, console};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  return ctx;
}
const original = ambiente().workoutSearchKey;
const ctx = ambiente();
vm.runInContext(PROTOTIPO, ctx);
conferir('o protótipo substitui a função global', ctx.workoutSearchKey !== original && ctx.workoutSearchKey.__apMemo === true);
const memo = ctx.workoutSearchKey;
vm.runInContext(PROTOTIPO, ctx);
conferir('rodar o protótipo duas vezes não embrulha de novo', ctx.workoutSearchKey === memo);

// Corpus: todos os textos entre aspas das listas do catálogo da página (nomes, apelidos, músculos, categorias), mais casos-limite
// e textos aleatórios fixos (gerador determinístico).
const corpus = new Set();
const regiao = html.slice(html.indexOf('WORKOUT_BASIC_EXERCISES='), html.indexOf('const WORKOUT_STARTER_EXERCISES'));
for (const s of regiao.matchAll(/"((?:[^"\\\n]|\\.){1,300})"|'((?:[^'\\\n]|\\.){1,300})'/g)) corpus.add((s[1] ?? s[2]).replace(/\\(.)/g, '$1'));
const nomes = corpus.size;
const limites = [undefined, null, '', ' ', 0, 1, false, true, NaN, 12.5, [], ['Supino', 'Reto'], {}, 'Supino Reto', '  supino   RETO  ', 'Supino\tReto\n',
  'Elevação Pélvica', 'Elevac\u0327a\u0303o Pe\u0301lvica', 'ELEVAÇÃO PÉLVICA', 'İstanbul', 'ẞ', 'Ǆ', 'Ação 😀 Ç', '\u00a0Agachamento\u2003livre\u00a0'];
let semente = 7;
const aleatorio = () => { semente = (Math.imul(semente, 1103515245) + 12345) >>> 0; return semente >>> 8; };
const letras = 'aáàâãäeéêiíoóôõuúüçcAÁÂÃEÉÊIÍOÓÔÕUÚÇ \t\u0301\u0303\u0327-/()0123456789';
for (let i = 0; i < 3000; i++) { let t = ''; const n = aleatorio() % 24; for (let k = 0; k < n; k++) t += letras[aleatorio() % letras.length]; corpus.add(t); }
const todos = [...limites, ...corpus];
conferir(`corpus com os nomes do catálogo da página (${nomes} textos) e ${todos.length} entradas no total`, nomes > 1000 && todos.length > 4000, nomes + ' textos');

const comparar = rotulo => {
  const diferentes = todos.filter(v => memo(v) !== original(v));
  conferir(`${rotulo}: chave idêntica à original em ${todos.length} entradas`, !diferentes.length, diferentes.slice(0, 3).map(String).join(' | '));
};
comparar('primeira chamada');
comparar('repetição (resposta da memória)');
for (let i = 0; i < 25000; i++) memo('enche a memória ' + i);
comparar('depois de a memória encher e ser limpa');

// A correção: só o bloco do cardio muda, e o código dele fica intacto (o protótipo vem depois).
const correcao = montar(PACOTE), mudanca = correcao.changes[0];
const tag = `<script id="${BLOCO}">`, a = html.indexOf(tag) + tag.length, antes = html.slice(a, html.indexOf('</script', a));
conferir('a correção tem uma única mudança, no bloco ap-cardio-teacher do professor', correcao.changes.length === 1 && mudanca.id === BLOCO && mudanca.page === 'professor.html');
conferir('o código do cardio continua byte a byte no início do bloco', mudanca.content.startsWith(antes) && mudanca.content.slice(antes.length).includes("window.workoutSearchKey = memo;"));
const corrigida = aplicar(html, correcao);
const fora = (h) => h.slice(0, h.indexOf(tag)) + h.slice(h.indexOf('</script', h.indexOf(tag)));
conferir('fora desse bloco, a página corrigida é idêntica à original', fora(corrigida) === fora(html));
let recusou = false; try { aplicar(corrigida, correcao); } catch (e) { recusou = /conflito/.test(e.message); }
conferir('aplicada sobre ela mesma, a mudança é recusada (o app mostra "já está presente", não duplica)', recusou);
const extra = mudanca.content.slice(antes.length);
conferir('o trecho acrescentado não menciona armazenamento, alarmes, descanso, cronômetro nem ponte nativa',
  !/localStorage|indexedDB|Android|syncNativeAlarms|Rest|Timer|setTimeout|setInterval|fetch|state\b/.test(extra));
console.log('antes  ' + mudanca.before + '\ndepois ' + mudanca.after + '\nprofessor corrigido ' + crypto.createHash('sha256').update(corrigida).digest('hex'));
console.log(falhas ? `REPROVADO (${falhas})` : 'APROVADO');
process.exit(falhas ? 1 : 0);
