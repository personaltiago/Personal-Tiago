'use strict';
// O caminho de todo dia (1.12.411): aqui ninguém chama a sincronização. O professor grava, espera, sai do aplicativo, volta, fica sem internet, o
// Android fecha o aplicativo. Quem manda para a conta é o relógio, a gravação e a saída da tela. A consulta de 30 s fica desligada: o que chega
// à conta não dependeu dela. Dois aparelhos, dados FICTÍCIOS, blocos REAIS do pacote.
// Uso (da raiz): node --test equipe/testes/sincronizacao-sem-travar/automatico.test.cjs     ROTEIROS=n (padrão 150)   SEMENTE=n
const test = require('node:test'), assert = require('node:assert/strict');
const {NOVO, passo, comBloco} = require('../sincronizacao-leve/comum.cjs'), {sorteio} = require('../sincronizacao-leve/aparelho.cjs');
const {APK, ENVIO, mundo, mexer, treino, conferir} = require('../sincronizacao-leve/registros.cjs');
const ANTES = passo('AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json'), N = +process.env.ROTEIROS || 150, SEMENTE = +process.env.SEMENTE || 1000;
const JUNTA = 15000, FOLGA = 1000; // no máximo um envio a cada 15 s; a folga é o 0,9 s que a gravação espera

// Só este aparelho tem mudança: a conta está na revisão que ele conhece e não há nada do outro que possa entrar agora.
async function soDaqui(m, x) { const b = x.base(), M = x.w.APTeacherSyncModel; if (b?.revision !== revisao(m)) return false; if (!x.w.__eu.pode()) return true; const d = await x.w.__eu.foto(); return M.same(M.merge(b.snapshot, d, m.c.agenda(), '').data, d); }
// Passa o tempo e roda, na ordem, o que cada aparelho marcou no relógio. Anota os envios feitos com o aplicativo na tela e com mudança só daqui.
const revisao = m => m.c.agenda() && [...m.c.banco].find(([k]) => k.endsWith('/agenda/atual'))[1].fields.revision.stringValue;
async function passa(m, ms) {
  const ate = m.relogio.agora + ms;
  for (;;) {
    const prox = [m.A, m.B].flatMap(x => x.vida.morta ? [] : [...x.marcados].map(([id, k]) => ({x, id, ...k}))).filter(k => k.quando <= ate).sort((a, b) => a.quando - b.quando || a.id - b.id)[0]; if (!prox) break;
    const {x} = prox; x.marcados.delete(prox.id); m.relogio.agora = Math.max(m.relogio.agora, prox.quando); const antes = m.c.enviou, sozinho = await soDaqui(m, x); prox.f(); await x.sossegar(); escolhas(m, x);
    if (m.c.enviou > antes) { if (sozinho && !x.doc.hidden && x.ultimo?.vida === x.vida) m.intervalos.push(m.relogio.agora - x.ultimo.quando); x.ultimo = {vida: x.vida, quando: m.relogio.agora}; }
  }
  m.relogio.agora = ate;
}
function escolhas(m, x) { if (x.conflitos()) m.conflitos.push(x.quem); }
// O que este aparelho tem gravado e a conta ainda não tem (criado aqui, ou apagado aqui e ainda lá).
function falta(m, x) {
  const s = m.c.agenda(), a = x.agenda(), aval = x.aval(), F = [];
  for (const [id, {lista, apagado}] of m.registros) if (id.startsWith(x.quem)) { const tem = lista === 'avaliacoes' ? s.assessments.clients.some(k => k.assessments.some(v => v.id === id)) : (s.agenda[lista] || []).some(r => r.id === id) && !(lista === 'workoutFeedbackRequests' && s.agenda.workoutFeedbackDeleted?.[id]);
    const aqui = lista === 'avaliacoes' ? aval.clients.some(k => k.assessments.some(v => v.id === id)) : (a[lista] || []).some(r => r.id === id); if (!apagado && aqui && !tem || apagado && !aqui && tem) F.push(id + (apagado ? ' (apagado)' : '')); }
  return F;
}
async function roteiro(semente, pacote) {
  const r = sorteio(semente), m = await mundo([pacote, pacote], [APK, APK], true, {automatico: true}), F = {esperou: [], saiu: [], voltouInternet: [], intervalos: null}; m.intervalos = []; m.saiuNoMeio = 0;
  // Avaliações gravam em outro lugar e avisam por APTeacherSync.changed(), como avaliacoes.html faz. A tela delas aberta não entra aqui.
  const grava = x => { mexer(m, x, r); x.w.APTeacherSync.changed(); }, volta = x => { if (x.doc.hidden) x.naTela(true); };
  for (let i = 0; i < 26; i++) {
    const x = m[r.um(['A', 'B'])], k = r();
    if (k < .45) { volta(x); grava(x); if (r() < .25) x.durante = {metodo: 'PATCH', fim: r.um(ENVIO), f: () => grava(x)}; if (r() < .5) await passa(m, r.n(1200)); } // grava, às vezes de novo durante o envio
    else if (k < .62) await passa(m, r.n(9000));                                                                    // alguns segundos sem mexer
    else if (k < .74) { x.durante = null; await passa(m, JUNTA + FOLGA); if (x.rede && !x.vida.morta) F.esperou.push(...falta(m, x).map(f => i + ' ' + x.quem + ' ' + f)); } // parado: tudo dele já está na conta
    else if (k < .84) { volta(x); grava(x); await passa(m, r.n(4000)); const rede = x.rede; x.durante = null; x.naTela(false); await x.sossegar(); await passa(m, FOLGA); if (rede) F.saiu.push(...falta(m, x).map(f => i + ' ' + x.quem + ' ' + f)); if (r() < .6) x.naTela(true); } // grava e sai do aplicativo
    else if (k < .88) { volta(x); grava(x); const rede = x.rede; let saiu = false; x.durante = {metodo: 'PATCH', fim: r.um(ENVIO), f: () => { grava(x); x.naTela(false); saiu = true; }}; await passa(m, JUNTA + FOLGA); x.durante = null; if (saiu) { m.saiuNoMeio++; await passa(m, FOLGA); if (rede) F.saiu.push(...falta(m, x).map(f => i + ' (no meio) ' + x.quem + ' ' + f)); } } // grava e sai no meio de um envio
    else if (k < .91) { volta(x); grava(x); await passa(m, r.n(1500)); x.durante = null; x.rede = false; x.naTela(false); await x.sossegar(); await passa(m, r.n(9000)); x.rede = true; x.ouvir('online'); await passa(m, FOLGA); F.voltouInternet.push(...falta(m, x).map(f => i + ' ' + x.quem + ' ' + f)); } // grava e sai sem internet; ela volta com o aplicativo fora da tela
    else if (k < .94) { x.rede = !x.rede; if (x.rede) x.ouvir('online'); }
    else if (k < .97) treino(x);
    else { x.matar(); x.abrir(); await x.sossegar(); }
  }
  for (const x of [m.A, m.B]) { x.rede = true; volta(x); x.ouvir('online'); } await passa(m, 2 * JUNTA + FOLGA); F.fim = [m.A, m.B].flatMap(x => falta(m, x)); F.intervalos = m.intervalos.filter(d => d < JUNTA); F.envios = m.c.enviou; F.medidos = m.intervalos.length; F.noMeioSaiu = m.saiuNoMeio;
  return {...F, ...await conferir(m)};
}
async function rodada(n, semente, pacote) {
  const t = {roteiros: n, envios: 0, medidos: 0, noMeioSaiu: 0, registros: 0, esperou: [], saiu: [], voltouInternet: [], fim: [], intervalos: [], perdidos: [], voltaram: [], valores: [], conflitos: []};
  for (let i = 0; i < n; i++) { const f = await roteiro(semente + i, pacote); t.envios += f.envios; t.medidos += f.medidos; t.noMeioSaiu += f.noMeioSaiu; t.registros += f.registros; for (const k of ['esperou', 'saiu', 'voltouInternet', 'fim', 'intervalos', 'perdidos', 'voltaram', 'valores', 'conflitos']) if (f[k].length) t[k].push(semente + i + ': ' + f[k].slice(0, 3).join(' | ')); }
  return t;
}
const LIMPO = {esperou: [], saiu: [], voltouInternet: [], fim: [], intervalos: [], perdidos: [], voltaram: [], valores: [], conflitos: []}, so = t => Object.fromEntries(Object.keys(LIMPO).map(k => [k, t[k]]));

test('caminho automático: ' + N + ' roteiros; nada se perde, parado 16 s está tudo na conta, sair do aplicativo manda na hora, um envio a cada 15 s', async () => {
  const t = await rodada(N, SEMENTE, NOVO); console.log('  ' + t.roteiros + ' roteiros, ' + t.registros + ' registros, ' + t.envios + ' envios (' + t.medidos + ' intervalos medidos), ' + t.noMeioSaiu + ' saídas no meio de um envio');
  assert.deepEqual(so(t), LIMPO); assert.ok(t.medidos > N && t.noMeioSaiu > N / 3, 'a amostra tem envios seguidos do mesmo aparelho e saídas no meio de um envio');
});
test('CONTROLE: a 1.12.410 não manda ao sair do aplicativo e faz envios seguidos', async () => { const t = await rodada(20, SEMENTE, ANTES); assert.ok(t.saiu.length > 5, 'sair'); assert.ok(t.intervalos.length > 5, 'envios seguidos'); assert.deepEqual([t.perdidos, t.valores], [[], []]); });
const troca = (de, para) => comBloco(NOVO, 'ap-teacher-sync-core', s => { assert.equal(s.split(de).length, 2, de); return s.replace(de, () => para); });
for (const [nome, de, para, campo] of [
  ['não junta', 'function apJuntar(){', 'function apJuntar(){return!1;', 'intervalos'], ['não junta quando algo é salvo durante o envio', 'if(au&&(z||!j())&&l.revision===c?.revision&&apJuntar())return', '', 'intervalos'], ['junta e esquece de enviar', 'u=setTimeout(apRelogio,e),!0)', '!0)', 'esperou'], ['não envia com a tela apagada', 'if(document.hidden&&!o&&!apFalta)return;', 'if(document.hidden&&!o)return;', 'saiu'],
  ['sair não apressa o que estava junto', 'document.hidden?apFalta&&I():R()', 'document.hidden||R()', 'saiu'], ['o que estava junto não conta como falta', '(apFalta=!0,clearTimeout(u)', '(clearTimeout(u)', 'saiu'], ['saiu sem internet e ela voltou', 'fa&&(apFalta=!0),', '', 'voltouInternet']
]) test('CONTROLE: defeito de propósito "' + nome + '" é acusado', async () => { const t = await rodada(20, SEMENTE, troca(de, para)); assert.ok(t[campo].length > 0, campo); });
