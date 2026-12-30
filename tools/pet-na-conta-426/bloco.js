/* 1.12.426: o pet do aluno (nível, moedas, compras, roupas, nome) fica guardado na conta dele, em usuarios/{uid}/pet/atual, e volta em outro aparelho.
   Nunca "o mais novo vence": o aparelho novo pode ter dado pontos a um pet vazio antes de receber o verdadeiro. As mudanças feitas aqui desde a última
   conferência são somadas ao que está na conta. Sem internet, sem permissão ou sem espaço, o pet segue só no aparelho, como antes. */
(function (global) {
  'use strict';
  const M = global.APMascotModel;
  if (global.APPetNaConta || global.__AP_PUBLIC_REGISTER || !M) return;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, lista = v => Array.isArray(v) ? v : [];
  const texto = v => Array.isArray(v) ? '[' + v.map(texto).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + texto(v[k])).join() + '}' : JSON.stringify(v ?? null);
  const igual = (a, b) => texto({...a, petRevision: 0}) === texto({...b, petRevision: 0});
  const soma = (s, campo) => s.rewards.reduce((t, r) => t + (Number(r[campo]) || 0), 0);
  const VAZIO = M.fresh();

  // base: como estava na última conferência deste aparelho (ou null); daqui: o pet do aparelho; conta: o pet guardado na conta.
  function juntar(base, daqui, conta) {
    const B = M.read(base || VAZIO), L = M.read(daqui), R = M.read(conta), S = M.read(conta);
    // Pontos: cada treino vale uma vez, no máximo um por dia e dentro da meta da semana, como sempre.
    for (const r of [...L.rewards].sort((a, b) => a.day < b.day ? -1 : 1)) {
      if (S.rewards.some(x => x.key === r.key || x.day === r.day)) continue;
      const w = S.weeks[r.week] || (S.weeks[r.week] = {goal: L.weeks[r.week]?.goal || S.goal, count: 0}); if (w.count >= w.goal) continue;
      w.count++; S.rewards.push({...r});
    }
    // Fora dos treinos (pets antigos podem ter pontos sem registro): com base, soma a diferença; sem base, fica o maior.
    const avulso = s => s.xp - soma(s, 'xp'), gasto = s => soma(s, 'coins') - s.coins;
    const novos = s => s.owned.filter(i => !B.owned.includes(i)), dobrados = novos(L).filter(i => novos(R).includes(i));
    const preco = xp => dobrados.map(i => M.catalog.find(c => c.id === i)).filter(i => i && (i.kind === 'color') === xp).reduce((t, i) => t + i.price, 0); // comprado nos dois aparelhos: paga uma vez
    S.xp = Math.max(0, soma(S, 'xp') + (base ? avulso(R) + avulso(L) - avulso(B) : Math.max(avulso(R), avulso(L))));
    S.xpSpent = Math.min(S.xp, Math.max(0, R.xpSpent + L.xpSpent - B.xpSpent - preco(true)));
    S.coins = Math.max(0, soma(S, 'coins') - gasto(R) - gasto(L) + gasto(B) + preco(false));
    for (const k of Object.keys(S.food)) S.food[k] = Math.max(0, Math.min(99, R.food[k] + L.food[k] - B.food[k]));
    S.owned = [...new Set([...lista(obj(conta).owned), ...lista(obj(daqui).owned), ...S.owned])].filter(i => typeof i === 'string');
    // Escolhas (espécie, nome, roupa…): vale quem mudou; se os dois mudaram, o mais recente. Sem base, vale o pet que mais treinou.
    const recente = (Number(obj(daqui).petRevision) || 0) > (Number(obj(conta).petRevision) || 0);
    const doAparelho = base ? null : !!L.species && (!R.species || L.xp > R.xp);
    const escolhe = (b, l, r) => doAparelho !== null ? (doAparelho ? l : r) : texto(l) === texto(b) ? r : texto(r) === texto(b) || recente ? l : r;
    for (const k of ['species', 'name', 'goal', 'messageRotation']) S[k] = escolhe(B[k], L[k], R[k]);
    for (const k of ['colors', 'poses', 'dyes', 'equipped']) {
      const l = {...obj(obj(daqui)[k]), ...L[k]}, r = {...obj(obj(conta)[k]), ...R[k]}, b = {...obj(obj(base)[k]), ...B[k]}; S[k] = {};
      for (const c of new Set([...Object.keys(l), ...Object.keys(r)])) { const v = escolhe(b[c], l[c], r[c]); if (v !== undefined) S[k][c] = v; }
    }
    const vistos = new Set(); S.events = [...R.events, ...L.events].sort((a, b) => b.at - a.at).filter(e => { const c = e.at + e.text; return !vistos.has(c) && vistos.add(c); }).slice(0, 40);
    return S;
  }

  const API = 'https://firestore.googleapis.com/v1/', DOCS = 'projects/agenda-personal-bdb58/databases/(default)/documents';
  const PET = 'agenda_demo_pet_v1', BASE = 'agenda_pet_da_conta_v1_', VISIVEL = 'agenda_pet_visible_v1_', MAX = 300000, ENTRE = 600000, REPETE = 45000, PASSO = 5000;
  let versao = 0, rodando = false, proxima = 0, folga = 0, visto = null;
  const dono = () => { const c = global.__AP_STUDENT_CONTEXT; return c && c.role === 'student' && c.storageId && c.area && c.area.enabled === true ? c.storageId : ''; };
  const le = chave => { try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch (_) { return null; } };
  const doAparelho = () => { global.APStudentPet.read(3); try { const s = JSON.parse(APstudentStorage.getItem(PET) || 'null'); return s && s.schema === 1 ? s : null; } catch (_) { return null; } };
  const vivo = s => !!s && (!!s.species || s.xp > 0 || s.coins > 0);
  const mexendo = () => { const j = document.getElementById('apMascot'); return !!j && !j.hidden || !!document.getElementById('apPetJogo'); };
  const mostra = uid => { try { return localStorage.getItem(VISIVEL + encodeURIComponent(uid)); } catch (_) { return null; } };

  async function pedir(uid, token, corpo, quando) {
    const nome = DOCS + '/usuarios/' + uid + '/pet/atual', lote = corpo && { writes: [{ update: { name: nome, fields: Object.fromEntries(Object.entries(corpo).map(([k, v]) => [k, { stringValue: v }])) },
      currentDocument: quando ? { updateTime: quando } : { exists: false } }] }; // só grava se a conta ainda estiver como foi lida
    const r = await fetch(API + (corpo ? DOCS + ':commit' : nome), { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: lote ? JSON.stringify(lote) : undefined, signal: global.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined });
    if (!corpo && r.status === 404) return null;
    if (corpo && (r.status === 409 || r.status === 412)) return false;
    const j = await r.json().catch(() => null);
    if (corpo && r.status === 400 && j?.error?.status === 'FAILED_PRECONDITION') return false;
    if (!r.ok) throw Error('pet ' + r.status);
    if (corpo) return true;
    const f = c => j.fields?.[c]?.stringValue; let pet = null; try { pet = JSON.parse(f('json')); } catch (_) {}
    if (f('uid') !== uid || pet?.schema !== 1) throw Error('pet inválido');
    return { pet, revisao: f('revision'), visivel: f('visivel'), quando: j.updateTime };
  }

  async function conferir() {
    const uid = dono(), minha = versao, vale = () => minha === versao && uid === dono();
    if (!uid || rodando || navigator.onLine === false) return;
    rodando = true; proxima = folga = Date.now() + REPETE;
    try {
      const token = await APaccounts.getPhotoToken(); if (!vale()) return;
      for (let n = 0; n < 4; n++) {
        const conta = await pedir(uid, token); if (!vale()) return;
        // Daqui até gravar no aparelho nada espera: o app não muda o pet no meio.
        const marca = obj(le(BASE + uid)); let base = marca.base || null, daqui = doAparelho();
        if (conta && marca.envio && marca.envio.revisao === conta.revisao) base = marca.envio.pet; // o envio chegou, mas a resposta não
        if (conta && !(daqui && igual(daqui, conta.pet))) {
          const junto = daqui ? juntar(base, daqui, conta.pet) : conta.pet;
          if (!daqui || !igual(M.read(junto), M.read(daqui))) {
            if (mexendo()) return; // com a janela do pet aberta, nada muda debaixo do dedo
            const antes = APstudentStorage.getItem(PET);
            if (!global.APStudentPet.save({ ...M.read(junto), owned: lista(junto.owned), colors: obj(junto.colors), poses: obj(junto.poses) })) return;
            // Pet e base mudam juntos: com um só dos dois, a próxima junção contaria as mudanças duas vezes.
            try { localStorage.setItem(BASE + uid, JSON.stringify({ base: conta.pet })); } catch (e) { if (antes === null) APstudentStorage.removeItem(PET); else APstudentStorage.setItem(PET, antes); throw e; }
            daqui = doAparelho();
          } else localStorage.setItem(BASE + uid, JSON.stringify({ base: conta.pet }));
          if (conta.visivel && mostra(uid) === null) try { localStorage.setItem(VISIVEL + encodeURIComponent(uid), conta.visivel); } catch (_) {}
          global.APmascot?.refreshHome();
        } else if (conta) localStorage.setItem(BASE + uid, JSON.stringify({ base: conta.pet }));
        const texto = JSON.stringify(daqui), visivel = mostra(uid) || (conta && conta.visivel) || '';
        if (!vivo(daqui) || texto.length > MAX || conta && igual(daqui, conta.pet) && visivel === (conta.visivel || '')) { visto = assinatura(uid); calmo(); return; }
        const revisao = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
        localStorage.setItem(BASE + uid, JSON.stringify({ base: conta ? conta.pet : null, envio: { revisao, pet: daqui } })); // sem espaço: lança, e nada é enviado
        const enviado = assinatura(uid), ok = await pedir(uid, token, { uid, revision: revisao, updatedAt: new Date().toISOString(), visivel, json: texto }, conta && conta.quando); if (!vale()) return;
        if (!ok) continue; // outro aparelho gravou antes: lê de novo e junta
        localStorage.setItem(BASE + uid, JSON.stringify({ base: daqui })); visto = enviado; calmo(); return;
      }
    } catch (e) { if (e.message === 'pet 403') proxima = folga = Date.now() + ENTRE; /* sem permissão: espera mais; o resto tenta de novo logo */ }
    finally { rodando = false; if (minha !== versao) conferir(); }
  }

  const calmo = () => { proxima = Date.now() + ENTRE; folga = Date.now() + 3 * PASSO; };
  const assinatura = uid => { try { return (APstudentStorage.getItem(PET) || '') + '|' + (mostra(uid) || ''); } catch (_) { return ''; } };
  // Mudou o pet: envia em segundos. Não mudou: confere a conta de tempos em tempos.
  function passo() {
    const uid = dono(); if (!uid || document.hidden) return; const agora = Date.now();
    if (agora >= proxima || visto !== null && agora >= folga && assinatura(uid) !== visto) conferir();
  }
  global.APPetNaConta = Object.freeze({ juntar, conferir });
  addEventListener('ap-account-changed', () => { versao++; proxima = 0; visto = null; });
  addEventListener('ap-student-ready', () => { proxima = 0; conferir(); });
  addEventListener('online', () => { proxima = 0; conferir(); });
  document.addEventListener('visibilitychange', () => { const uid = dono(); if (!document.hidden) passo(); else if (uid && visto !== null && assinatura(uid) !== visto) conferir(); });
  setInterval(passo, PASSO);
  conferir();
})(window);
