'use strict';
// Tamanho da evolução publicada (usuarios/{uid}/evolucao/atual) antes e depois da marca dos tempos feitos (PR #331).
// Usa o modelo REAL de cada pacote (bloco ap-servidor-firebase do professor.html) e o mesmo corte de publicarEvolucao
// (850.000 caracteres: tira os registros mais antigos). Históricos FICTÍCIOS de 100, 500 e 1.000 sessões, um perto do limite e um
// acima. Sessão típica: 4 exercícios convencionais × 3 séries, 1 por tempo × 3 séries e 1 cardio.
// Reprova se: uma sessão sem série por tempo crescer; uma sessão típica crescer mais de 3%; a perda no limite passar de 3%; ou, com a
// compactação da publicação (T7, auditoria de 18/12), o aluno receber menos sessões do que antes da correção.
// Uso: node equipe/testes/servidor-firebase/evolucao-tamanho.cjs [pacote] [--limite-perda N]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const lib = require(path.join(root, 'equipe/canonico/lib.cjs'));
const G = require(path.join(root, 'tools/gerar-388.cjs'));
const LIMITE = 850000, args = process.argv.slice(2), limitePerda = Number(args[args.indexOf('--limite-perda') + 1]) || 3;
function modelo(pacote) {
  const h = pacote.files['professor.html'], b = lib.blocos(h).get('ap-servidor-firebase'), w = {fetch: async () => new Response('{}'), location: {origin: 'x'}, localStorage: {getItem: () => null, setItem() {}, removeItem() {}}};
  const fonte = h.slice(b.inicio, b.fim); new Function('window', 'globalThis', fonte)(w, w); const M = w.APTeacherEvolutionModel;
  // Registro como é PUBLICADO: com a compactação do pacote (função real compactarEvolucao, quando existe), senão o de fromTeacher.
  const i = fonte.indexOf('function compactarEvolucao('), f = i < 0 ? null : fonte.slice(i, fonte.indexOf('\n// Documentos da evolução', i));
  const compactar = f ? new Function(f + '\nreturn compactarEvolucao;')() : x => x;
  return {fromTeacher: e => compactar(M.fromTeacher(e)), valid: M.valid, compacta: !!f, bruto: M};
}
const seg = (n, r) => ({round: r, unit: 'seconds', seconds: n, reps: n, done: true, load: ''});
function sessoes(n) {
  return Array.from({length: n}, (_, i) => ({id: 'treino-' + String(i).padStart(5, '0'), studentId: 'st1', planId: 'ficha-principal', dayId: 'treino-a', dayName: 'Treino A', date: new Date(Date.UTC(2023, 0, 1) + i * 86400000).toISOString().slice(0, 10), totalExercises: 6, exercises: [
    ...['Agachamento livre', 'Supino reto', 'Remada curvada', 'Desenvolvimento'].map((nome, k) => ({exerciseId: 'ex' + k, name: nome, prescribed: {sets: '3', reps: '12', load: String(20 + k * 5)}, performedSets: [1, 2, 3].map(r => ({round: r, reps: 12, load: String(20 + k * 5 + (i % 3)), done: true}))})),
    {exerciseId: 'ex9', name: 'Prancha isométrica', prescribed: {sets: '3', reps: '30 s'}, unit: 'seconds', performedSets: [seg(28 + i % 5, 1), seg(30 + i % 4, 2), seg(25 + i % 6, 3)]},
    {exerciseId: 'ex10', name: 'Bicicleta', prescribed: {sets: '1', reps: '10 min'}, unit: 'seconds', performedSets: [seg(600 + (i % 7) * 30, 1)]}]}));
}
function publicar(M, execs) {
  let all = execs.map(M.fromTeacher).filter(Boolean).sort((a, b) => a.finishedAt - b.finishedAt || a.teacherRecordId.localeCompare(b.teacherRecordId)), json = JSON.stringify(all);
  const total = all.length; while (json.length > LIMITE && all.length) { all = all.slice(1); json = JSON.stringify(all); }
  return {total, enviados: all.length, fora: total - all.length, chars: json.length, bytes: Buffer.byteLength(json)};
}
const novo = modelo(JSON.parse(fs.readFileSync(args.find(a => a.endsWith('.agenda.json')) || path.join(root, G.ARQUIVO), 'utf8')));
const antes = modelo(G.gerar(G.referencia(), G.ORDEM, {semTempos: true}));
let falhas = 0; const linhas = []; const sinal = v => (Number(v) > 0 ? '+' : '') + v;
const umaSessao = JSON.stringify(sessoes(1).map(novo.fromTeacher)).length, umaAntes = JSON.stringify(sessoes(1).map(antes.fromTeacher)).length;
console.log('Compactação na publicação: antes ' + (antes.compacta ? 'sim' : 'não') + ', depois ' + (novo.compacta ? 'sim' : 'não'));
// O registro publicado tem de passar no validador do pacote e no do pacote anterior (o do 1.12.382 é conferido no teste do Chrome).
for (const r of sessoes(50).map(novo.fromTeacher)) if (!novo.valid(r) || !antes.valid(r)) { falhas++; console.log('FALHOU registro publicado inválido'); break; }
const conv = execs => execs.map(e => ({...e, exercises: e.exercises.filter(x => x.unit !== 'seconds')}));
const c1 = JSON.stringify(conv(sessoes(1)).map(novo.fromTeacher)).length, c0 = JSON.stringify(conv(sessoes(1)).map(antes.fromTeacher)).length;
console.log('Sessão só com séries por repetição: ' + c0 + ' → ' + c1 + ' caracteres'); if (c1 > c0) { falhas++; console.log('FALHOU sessão sem série por tempo cresceu'); }
if (umaSessao / umaAntes - 1 > 0.03) { falhas++; console.log('FALHOU sessão típica cresceu mais de 3%'); }
console.log('Uma sessão típica (4 convencionais, 1 por tempo, 1 cardio): ' + umaAntes + ' → ' + umaSessao + ' caracteres (' + sinal(umaSessao - umaAntes) + ', ' + sinal(((umaSessao / umaAntes - 1) * 100).toFixed(1)) + '%)');
const perto = Math.floor(LIMITE / umaAntes) - 5, acima = Math.ceil(LIMITE / umaAntes) + 300;
for (const n of [100, 500, 1000, perto, acima]) {
  const e = sessoes(n), a = publicar(antes, e), d = publicar(novo, e);
  const perda = a.enviados ? (a.enviados - d.enviados) / a.enviados * 100 : 0;
  linhas.push({sessoes: n, antes: a, depois: d, crescimento: d.fora === 0 && a.fora === 0 ? sinal(d.chars - a.chars) + ' (' + sinal(((d.chars / a.chars - 1) * 100).toFixed(2)) + '%)' : 'corte', perdaPct: perda.toFixed(2)});
  console.log(String(n).padStart(5) + ' sessões | antes: ' + a.enviados + ' enviadas, ' + a.fora + ' fora, ' + a.chars + ' chars, ' + a.bytes + ' bytes | depois: ' + d.enviados + ' enviadas, ' + d.fora + ' fora, ' + d.chars + ' chars, ' + d.bytes + ' bytes | perda ' + perda.toFixed(2) + '%');
  if (perda > limitePerda) { falhas++; console.log('FALHOU perda de histórico acima de ' + limitePerda + '%'); }
  if (novo.compacta && d.enviados < a.enviados) { falhas++; console.log('FALHOU com a compactação o aluno não pode receber menos sessões do que antes'); }
}
console.log(falhas ? 'RESULTADO: REPROVADO (' + falhas + ')' : 'RESULTADO: APROVADO');
process.exit(falhas ? 1 : 0);
