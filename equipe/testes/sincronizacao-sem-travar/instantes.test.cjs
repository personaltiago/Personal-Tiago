'use strict';
// Sincronização sem travar (1.12.411), 3ª parte: em CADA espera do código. O roteiro sorteado não cobre janelas de milésimos; aqui cada
// situação é repetida uma vez para cada espera dela (banco do aparelho, rede e impressão digital), com uma gravação do professor exatamente
// naquele ponto. O registro gravado tem de chegar à conta e aos dois aparelhos, sem escolha pedida e sem nada voltar.
// CONTROLE: com defeitos colocados de propósito o teste reprova. Dados FICTÍCIOS, sem rede e sem navegador.
// Uso: PACOTE=<arquivo.agenda.json> node --test equipe/testes/sincronizacao-sem-travar/instantes.test.cjs
const {test} = require('node:test'), assert = require('node:assert/strict');
const {T, NOVO, comBloco} = require('../sincronizacao-leve/comum.cjs'), {conta, aparelho, vazio, DB_KEY} = require('../sincronizacao-leve/aparelho.cjs');
const inicial = () => ({...vazio(), students: [1, 2, 3].map(i => ({id: 's' + i, name: 'Aluno ' + i, phone: '', firebaseUid: 'conta' + i})), payments: [{id: 'g1', studentId: 's1', amount: '150,00'}]});
const paga = (x, id) => { x.state.payments.unshift({id, studentId: 's1', amount: '10,00'}); x.save(); }, ACEITO = {metodo: 'PATCH', fim: '/agenda/atual', depois: true}, tem = (g, id) => g.payments.some(p => p.id === id);
async function dois(pacote) { const c = conta(), a = aparelho(c, pacote), b = aparelho(c, pacote); a.guardado.set(DB_KEY, JSON.stringify(inicial())); a.abrir(); await a.sync(); await b.abrir().sync(); return {c, a, b}; }
const doOutro = async ({b}, id) => { await b.sync(); paga(b, id); await b.sync(); };

// Cada situação prepara os dois aparelhos; depois o aparelho "a" sincroniza e é nessa sincronização que a gravação entra.
const SITUACOES = {
  'só receber': async m => { await doOutro(m, 'doB'); return ['doB']; },
  'só enviar': async m => { paga(m.a, 'doA'); return ['doA']; },
  'enviar e receber': async m => { await doOutro(m, 'doB'); paga(m.a, 'doA'); return ['doA', 'doB']; },
  'enviar e receber com treino em andamento': async m => { await doOutro(m, 'doB'); m.a.state.workoutDrafts = {'p|d': {active: true}}; paga(m.a, 'doA'); return ['doA', 'doB']; },
  'envio anterior sem resposta, conta igual': async m => { paga(m.a, 'doA'); m.a.durante = {...ACEITO, f: () => m.a.matar()}; await m.a.sync(); m.a.durante = null; m.a.abrir(); return ['doA']; },
  'envio anterior sem resposta, outro aparelho enviou depois': async m => { paga(m.a, 'doA'); m.a.durante = {...ACEITO, f: () => m.a.matar()}; await m.a.sync(); m.a.durante = null; m.a.abrir(); await doOutro(m, 'doB'); return ['doA', 'doB']; },
  'envio anterior que não chegou, outro aparelho enviou depois': async m => { paga(m.a, 'doA'); m.a.rede = false; await m.a.sync(); m.a.durante = {metodo: 'PATCH', fim: '/agenda/atual', f: () => { m.a.rede = false; throw Error('Failed to fetch'); }}; m.a.rede = true; await m.a.sync(); m.a.durante = null; m.a.rede = true; await doOutro(m, 'doB'); return ['doA', 'doB']; }
};
// Uma sincronização com a gravação na espera k. Devolve null quando a sincronização tem menos esperas que k.
async function naEspera(pacote, prepara, k) {
  const m = await dois(pacote), {c, a, b} = m, ids = await prepara(m); let n = 0, onde = null; a.instante = q => { if (n++ === k) { onde = q; paga(a, 'NOVO'); } }; await a.sync(); a.instante = null; if (onde === null) return null;
  const conflitos = a.conflitos(), treino = Object.keys(a.state.workoutDrafts).length; a.state.workoutDrafts = {}; a.save(); for (let i = 0; i < 4; i++) for (const x of [a, b]) await x.sync();
  const faltas = []; for (const id of [...ids, 'NOVO', 'g1']) for (const [lugar, g] of [['conta', c.agenda().agenda], ['a gravado', a.agenda()], ['a na tela', a.state], ['b gravado', b.agenda()], ['b na tela', b.state]]) if (!tem(g, id)) faltas.push(id + ' falta em ' + lugar);
  return {k, onde, faltas, conflitos, repetidos: c.agenda().agenda.payments.length - ids.length - 2, treino};
}
async function todas(pacote, prepara) { const r = []; for (let k = 0; ; k++) { const x = await naEspera(pacote, prepara, k); if (!x) return r; r.push(x); assert.ok(k < 400); } }
for (const [nome, prepara] of Object.entries(SITUACOES)) test('uma gravação em cada espera: ' + nome, async () => {
  const r = await todas(NOVO, prepara); assert.ok(r.length > 15, 'esperas: ' + r.length); console.log('  ' + r.length + ' esperas');
  assert.deepEqual(r.filter(x => x.faltas.length || x.conflitos || x.repetidos), []); if (nome.includes('treino')) assert.ok(r.every(x => x.treino === 1), 'o treino em andamento continua no aparelho');
});
// Salvo bem na hora de receber: o recebimento é refeito em 0,9 s (R agenda), e não só na consulta de 30 s.
test('uma gravação que atrapalha o recebimento é enviada em seguida, sem esperar 30 s', async () => {
  const caso = async pacote => { const m = await dois(pacote), {a} = m; await doOutro(m, 'doB'); a.timers.clear(); a.instante = q => { if (q === 'gravar workspace') { a.instante = null; paga(a, 'NOVO'); } }; await a.sync(); return {texto: a.texto(), marcado: a.timers.size}; };
  const r = await caso(NOVO); assert.match(r.texto, /^A agenda mudou durante a leitura/); assert.equal(r.marcado, 1);
});
const com = (de, para) => comBloco(NOVO, 'ap-teacher-sync-core', s => { assert.equal(s.split(de).length, 2, 'trecho esperado uma única vez: ' + de); return s.replace(de, () => para); });
for (const [nome, situacao, de, para] of [
  ['não reler depois de conferir o envio anterior', 'envio anterior sem resposta, outro aparelho enviou depois', 'if(en&&l.available){await apRetomar(l,en);x=await apLer()}', 'if(en&&l.available&&await apRetomar(l,en))x=await apLer();'],
  ['não reler depois de guardar a base', 'enviar e receber', 'if(!e.same(apFoto(await apLer()),h))return g=!0,void S(q);', ''],
  ['guardar sempre a reunião como base', 'enviar e receber', 'bs=z||e.same(u,d)?y:apBase(m.revision,d);', 'bs=y;']
]) test('CONTROLE: o teste acusa o defeito "' + nome + '"', async () => { const r = (await todas(com(de, para), SITUACOES[situacao])).filter(x => x.faltas.length); assert.ok(r.length > 0); console.log('  ' + r.length + ' espera(s) com perda, por exemplo: ' + r[0].onde + ' → ' + r[0].faltas[0]); });
