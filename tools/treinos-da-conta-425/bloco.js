/* 1.12.425: os treinos que o aluno já enviou voltam da conta dele para este aparelho (celular novo, navegador limpo ou segundo aparelho).
   Só lê usuarios/{uid}/sessoes, com a conta do próprio aluno; não grava nem apaga nada na conta. No aparelho só acrescenta o que falta:
   o registro que já existe aqui, os treinos em andamento e o pet ficam como estão. */
(function (global) {
  'use strict';
  if (global.APTreinosDaConta || global.__AP_PUBLIC_REGISTER) return;
  const BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
  const TEACHER = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1', MARCA = 'agenda_treinos_da_conta_v1_', ENVIADOS = 'agenda_progress_sent_v1_';
  const PAGINA = 50, MAX_PAGINAS = 100, MAX_TEXTO = 1500000, FOLGA = 48 * 3600000, ENTRE = 600000, REPETE = 45000;
  let versao = 0, rodando = false, proxima = 0;
  const conta = () => { const c = global.__AP_STUDENT_CONTEXT; return c && c.role === 'student' && c.storageId && c.area && c.area.enabled === true ? c.storageId : ''; };
  const le = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave) || 'null') || padrao; } catch (_) { return padrao; } };
  const chaveDe = r => JSON.stringify([r.id, r.startedAt, r.finishedAt]);

  async function pagina(uid, token, inicio) {
    const consulta = { from: [{ collectionId: 'sessoes' }], limit: PAGINA,
      orderBy: [{ field: { fieldPath: 'receivedAt' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }] };
    if (inicio) consulta.startAt = inicio;
    const r = await fetch(BASE + '/usuarios/' + encodeURIComponent(uid) + ':runQuery', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: consulta }), signal: global.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined });
    if (!r.ok) throw Error('consulta ' + r.status);
    return (await r.json()).map(x => x.document).filter(Boolean);
  }

  function registro(doc, uid) {
    const campo = nome => doc.fields && doc.fields[nome] && doc.fields[nome].stringValue;
    if (campo('uid') !== uid || campo('professorId') !== TEACHER) return null;
    let r = null; try { r = APStudentProgressModel.normalize(JSON.parse(campo('json')).workout); } catch (_) {}
    if (!r || r.finishedAt > Date.now() + 300000) return null;
    // A conta não guarda a categoria; sem ela, "Última vez" e "Melhor" do cardio não aparecem. Só cardio tem tempo realizado com meta.
    for (const e of r.exerciseRecords) if (e.performedSeconds) e.category = 'Cardio';
    return r;
  }

  // Síncrono do começo ao fim: nada do app grava no meio.
  function juntar(uid, recebidos) {
    const dados = exStore(), daqui = Array.isArray(dados.history) ? dados.history : [], tem = new Set(daqui.map(chaveDe)), novos = [];
    let texto = 0;
    for (const r of recebidos.sort((a, b) => b.finishedAt - a.finishedAt)) {
      const k = chaveDe(r); if (tem.has(k)) continue;
      texto += JSON.stringify(r).length; if (texto > MAX_TEXTO) break; // os mais novos primeiro; sobra espaço para os próximos treinos
      tem.add(k); novos.push(r);
    }
    if (!novos.length) return 0;
    dados.history = [...daqui, ...novos].sort((a, b) => b.finishedAt - a.finishedAt);
    APstudentStorage.setItem(exStorageKey(), JSON.stringify(dados)); // sem espaço: lança, e o que já existia fica intacto
    try { // já estão na conta: não reenviar
      const enviados = le(ENVIADOS + uid, {}); for (const r of novos) enviados[chaveDe(r)] = true;
      localStorage.setItem(ENVIADOS + uid, JSON.stringify(enviados));
    } catch (_) {}
    return novos.length;
  }

  function mostrar() {
    const tela = document.body.dataset.view;
    if (tela === 'history' && typeof renderHistory === 'function') renderHistory();
    else if (tela === 'workouts' && typeof wsTab !== 'undefined' && wsTab === 'done') global.APStudentFinish?.history();
  }

  async function buscar() {
    const uid = conta(), minha = versao, vale = () => minha === versao && uid === conta();
    if (!uid || rodando || navigator.onLine === false || document.hidden || Date.now() < proxima) return;
    rodando = true; proxima = Date.now() + REPETE;
    try {
      await global.APloadWorkoutSync();
      const token = await APaccounts.getPhotoToken(); if (!vale()) return;
      const marca = le(MARCA + uid, null), desde = Date.parse(marca && marca.ate || ''), recebidos = [];
      let inicio = Number.isFinite(desde) ? { values: [{ stringValue: new Date(desde - FOLGA).toISOString() }], before: true } : null, ate = Number.isFinite(desde) ? desde : 0;
      for (let n = 0; ; n++) {
        const docs = await pagina(uid, token, inicio); if (!vale()) return;
        for (const d of docs) {
          const r = registro(d, uid); if (r) recebidos.push(r);
          const em = Date.parse(d.fields?.receivedAt?.stringValue || ''); if (em > ate) ate = em;
        }
        if (docs.length < PAGINA || n + 1 >= MAX_PAGINAS) break;
        const u = docs[docs.length - 1]; inicio = { values: [u.fields.receivedAt, { referenceValue: u.name }], before: false };
      }
      const quantos = juntar(uid, recebidos);
      // Relógio adiantado em outro aparelho não pode esconder os próximos treinos.
      if (ate) try { localStorage.setItem(MARCA + uid, JSON.stringify({ ate: new Date(Math.min(ate, Date.now())).toISOString() })); } catch (_) {}
      proxima = Date.now() + ENTRE;
      if (quantos) { mostrar(); if (!marca) toast(quantos === 1 ? 'Um treino seu foi trazido da sua conta.' : quantos + ' treinos seus foram trazidos da sua conta.'); }
    } catch (_) { /* sem conexão ou sem espaço: tenta de novo depois; o app segue com o que tem */ }
    finally { rodando = false; if (minha !== versao) buscar(); }
  }

  global.APTreinosDaConta = Object.freeze({ buscar });
  addEventListener('ap-account-changed', () => { versao++; proxima = 0; });
  addEventListener('ap-student-ready', () => { proxima = 0; buscar(); });
  addEventListener('online', () => { proxima = 0; buscar(); });
  document.addEventListener('visibilitychange', () => buscar());
  setInterval(buscar, 60000);
  buscar();
})(window);
