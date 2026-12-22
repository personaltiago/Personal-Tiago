'use strict';
// Código REAL dos blocos da sincronização: do pacote testado (PACOTE=<arquivo>, senão a referência do manifesto) e do anterior à
// sincronização leve (1.12.402 + correções = 1.12.409, montado pelo próprio repositório; é o "antes" das comparações).
const path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..'), L = require(path.join(root, 'equipe/canonico/lib.cjs'));
const T = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', ANTES = 'AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json';
const manifesto = () => L.lerJson(path.join(root, 'equipe/canonico/manifesto.json'));
// Referência como ela era num passo assinado da cadeia: o pacote completo de onde ele parte + os complementos até ele.
function passo(arquivo) {
  const M = manifesto(), fim = M.pacotes.findIndex(x => x.arquivo === arquivo); assert.ok(fim >= 0, 'passo ausente no manifesto: ' + arquivo);
  let ini = fim; while (M.pacotes[ini].tipo !== 'pacote-completo') ini--;
  let p; for (const x of M.pacotes.slice(ini, fim + 1)) p = x.tipo === 'complemento' ? L.aplicarCorrecao(p, L.lerJson(path.join(root, x.arquivo))) : L.lerJson(path.join(root, x.arquivo));
  return p;
}
const ANTIGO = passo(ANTES), NOVO = process.env.PACOTE ? L.lerJson(path.resolve(process.env.PACOTE)) : L.referenciaEfetiva(manifesto());
const bloco = (pacote, id, pagina = 'professor.html') => { const h = pacote.files[pagina], b = L.blocos(h).get(id); assert.ok(b, 'bloco ausente: ' + id); return h.slice(b.inicio, b.fim); };
// Página do professor com um bloco trocado.
function comBloco(pacote, id, f) { const h = pacote.files['professor.html'], b = L.blocos(h).get(id); return {...pacote, files: {...pacote.files, 'professor.html': h.slice(0, b.inicio) + f(h.slice(b.inicio, b.fim)) + h.slice(b.fim)}}; }
// A versão anterior só com a correção do filtro de excluídos: sem ela, com aluno excluído que tinha pagamento, a versão anterior nunca
// para de sincronizar e não há o que comparar. Todo o resto da mudança é comparado com esta; o filtro tem testes próprios.
const {PONTE} = require(path.join(root, 'tools/sincronizacao-leve/aplicar.cjs')), [, DE, PARA] = PONTE.find(x => x[0] === 'filtro dos excluídos');
const ANTIGO_FILTRO = {...comBloco(ANTIGO, 'ap-servidor-firebase', s => { assert.equal(s.split(DE).length, 2); return s.replace(DE, () => PARA); }), version: ANTIGO.version + '+filtro'};
// Só o modelo (1ª parte do núcleo): não toca na página.
function modelo(pacote) { const s = bloco(pacote, 'ap-teacher-sync-core'), w = {}; new Function('globalThis', s.slice(0, s.indexOf('}(globalThis);') + 14))(w); return w.APTeacherSyncModel; }
module.exports = {root, L, T, ANTIGO, ANTIGO_FILTRO, NOVO, bloco, comBloco, modelo, passo};
