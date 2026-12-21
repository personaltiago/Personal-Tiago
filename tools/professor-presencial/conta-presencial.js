// App do professor presencial ligado à conta do Tiago (pedido de 21/12/2026: "não travou, pode ligar na minha conta").
// Entra só na página do canal de teste (montar-site.cjs). Usa a sincronização que o APK já usa (ap-teacher-sync-core e
// ap-servidor-firebase), com três limites:
//  1. RECEBE só o que o treino presencial precisa: alunos presenciais, fichas e treinos deles, aulas e catálogo. Financeiro,
//     alunos online, avaliações, documentos e visual do APK não são guardados neste endereço.
//  2. ENVIA só treino finalizado, observação e feedback do treino, carga dos exercícios da ficha e o histórico disso. Todo o resto vai
//     exatamente como está na conta (compor). O que falta aqui nunca é entendido como apagado.
//  3. Só conversa com a conta quando há novidade: um ponteiro pequeno diz se a agenda mudou. Nada é baixado no meio do treino.
// Não publica fichas na área do aluno (quem publica é o APK), não muda regras, índices ou dados de login.
(function (global) {
  'use strict';
  const DB = 'agendaPersonalTL_v1', PROFESSOR = 'R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
  const ROTA = '/api/teacher-agenda';
  const PONTEIRO = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents/professor/' + PROFESSOR + '/agenda/atual?mask.fieldPaths=revision';
  const lista = v => Array.isArray(v) ? v : [];
  const igual = (a, b) => global.APTeacherSyncModel.same(a, b);

  // ---------- Recorte e composição (puras; testadas em conta-composicao.cjs) ----------
  // local: a agenda deste celular. Campo que a conta ainda não tem volta como está aqui, para não parecer apagado por outro aparelho.
  function recorte(snapshot, local = {}) {
    const a = snapshot.agenda, presenciais = lista(a.students).filter(s => s && s.studentType === 'presencial'), ids = new Set(presenciais.map(s => s.id));
    const agenda = {...a, payments: [], financeExpenses: [], waitlist: [], history: [], dismissedMakeups: {},
      students: presenciais.map(s => ({...s, financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', trainingDocuments: [], importedTrainingProfile: null})),
      workoutPlans: lista(a.workoutPlans).filter(p => ids.has(p.studentId)),
      workoutExecutions: lista(a.workoutExecutions).filter(r => ids.has(r.studentId))};
    if (a.workoutFeedbackRequests) agenda.workoutFeedbackRequests = lista(a.workoutFeedbackRequests).filter(f => ids.has(f.studentId));
    for (const k of Object.keys(local)) if (!Object.hasOwn(a, k) && !['workoutRest', 'lessonTimers', 'workoutDrafts', 'trainerProfile'].includes(k)) agenda[k] = local[k];
    return {agenda, assessments: {clients: []}};
  }
  function compor(conta, enviado) {
    const a = conta.agenda, l = enviado.agenda, alunos = new Set(lista(a.students).map(s => s.id));
    const locais = new Map(lista(l.workoutExecutions).map(r => [r.id, r])), daConta = new Set(lista(a.workoutExecutions).map(r => r.id));
    // Apagar um treino só vale com a marca de exclusão (a mesma que o APK grava).
    const marcas = {...(a.deletedMarks?.workoutExecutions || {}), ...(l.deletedMarks?.workoutExecutions || {})};
    const novos = lista(l.workoutExecutions).filter(r => r && r.id && !daConta.has(r.id) && alunos.has(r.studentId) && !Object.hasOwn(marcas, r.id));
    const execucoes = [...novos, ...lista(a.workoutExecutions).map(r => locais.get(r.id) || r)].filter(r => !Object.hasOwn(marcas, r.id));
    // Ficha: a estrutura é a da conta; só o exercício de mesmo id pode voltar mudado (carga do treino, meta do cardio).
    const fichas = new Map(lista(l.workoutPlans).map(p => [p.id, p]));
    const planos = lista(a.workoutPlans).map(p => {
      const local = fichas.get(p.id); if (!local || local.studentId !== p.studentId) return p;
      const ex = new Map(lista(local.days).flatMap(d => lista(d.exercises).map(e => [d.id + '|' + e.id, e])));
      return {...p, days: lista(p.days).map(d => ({...d, exercises: lista(d.exercises).map(e => ex.get(d.id + '|' + e.id) || e)}))};
    });
    const vistos = new Set(lista(a.history).map(h => h.id)), historico = lista(l.history).filter(h => h && h.id && !vistos.has(h.id));
    const agenda = {...a, workoutExecutions: execucoes, workoutPlans: planos};
    if (historico.length) agenda.history = [...historico, ...lista(a.history)].slice(0, 200);
    // Feedback do treino: o app cria um ao finalizar.
    const feedbacks = new Map(lista(l.workoutFeedbackRequests).map(f => [f.id, f])), tem = new Set(lista(a.workoutFeedbackRequests).map(f => f.id));
    const fora = {...(a.workoutFeedbackDeleted || {}), ...(l.workoutFeedbackDeleted || {})};
    const pedidos = [...[...feedbacks.values()].filter(f => f.id && !tem.has(f.id) && alunos.has(f.studentId)), ...lista(a.workoutFeedbackRequests).map(f => feedbacks.get(f.id) || f)].filter(f => fora[f.id] !== true);
    if (pedidos.length || a.workoutFeedbackRequests) agenda.workoutFeedbackRequests = pedidos;
    if (Object.keys(fora).length) agenda.workoutFeedbackDeleted = fora;
    if (Object.keys(marcas).length) agenda.deletedMarks = {...(a.deletedMarks || {}), workoutExecutions: marcas};
    const {appearance, ...resto} = conta;
    return {...resto, agenda};
  }
  if (typeof module === 'object' && module.exports) { module.exports = {recorte, compor}; return; }
  if (!global.__AP_PRESENCIAL_SITE || global.APPresencialConta) return;

  const doc = global.document, $ = id => doc.getElementById(id);
  let sdk = null, auth = null, usuario = null, conta = null;
  let revisao = '', assinada = '', assinaturaInicio = '', novidade = false, conferindo = false, ultimaConferencia = 0;

  // ---------- Conta (o que os blocos do app esperam de APaccounts) ----------
  const token = async () => { if (!usuario) throw Error('Entre na sua conta.'); return usuario.getIdToken(false); };
  global.APaccounts = Object.freeze({
    isTeacher: () => !!usuario, teacherUid: () => usuario ? PROFESSOR : '', getPublicationToken: token, getPhotoToken: token,
    status: () => null, stage() {}, refreshPreview() {}, retry() {}, knownAreas: () => [], logout: () => sair()
  });
  // Quem publica a área do aluno é o APK: aqui ela nem é montada.
  if (global.APStudentModel) global.APStudentModel = Object.freeze({...global.APStudentModel, makeArea: () => ({enabled: false, plans: []})});

  // ---------- Sincronização limitada ----------
  const resposta = (corpo, status = 200) => new Response(JSON.stringify(corpo), {status, headers: {'Content-Type': 'application/json; charset=utf-8'}});
  const rede = global.fetch;
  global.fetch = function (entrada, init) {
    const url = typeof entrada === 'string' ? entrada : entrada?.href || entrada?.url || '';
    if (!url.includes(ROTA)) return rede.apply(this, arguments);
    return agenda(url.replace(/\?.*$/, ''), init || {});
  };
  async function agenda(url, init) {
    if ((init.method || 'GET').toUpperCase() === 'GET') {
      assinaturaInicio = assinatura();
      const r = await rede(url, init); if (!r.ok) return r;
      const c = await r.json();
      if (!c.available) { conta = null; return resposta({error: 'Sua conta ainda não tem a agenda. No aplicativo do professor, abra Mais → Sincronizar e tente de novo aqui.'}, 422); }
      conta = {revision: c.revision, snapshot: c.snapshot};
      return resposta({available: true, revision: c.revision, updatedAt: c.updatedAt, snapshot: recorte(c.snapshot, JSON.parse(JSON.stringify(state)))});
    }
    const corpo = JSON.parse(init.body);
    if (!conta || corpo.baseRevision !== conta.revision) return resposta({error: 'Outro aparelho enviou mudanças. Sincronize de novo.'}, 409);
    const base = conta, snapshot = compor(base.snapshot, corpo.snapshot);
    if (igual(snapshot, base.snapshot)) return resposta({saved: true, revision: base.revision});
    // version 1: o servidor mantém o visual que o APK guardou na conta.
    const r = await rede(url, {...init, body: JSON.stringify({version: 1, baseRevision: base.revision, mutationId: corpo.mutationId, snapshot})});
    if (r.ok) { const s = await r.clone().json(); conta = {revision: s.revision, snapshot}; }
    return r;
  }
  const assinatura = () => JSON.stringify([state.workoutExecutions, state.workoutPlans, state.deletedMarks || null, state.workoutFeedbackRequests || null, state.workoutFeedbackDeleted || null]);
  const treinando = () => state.workoutRest?.endAt > Date.now() || Object.values(state.workoutDrafts || {}).some(d => d?.active === true);
  const pendente = () => !!assinada && assinatura() !== assinada;
  async function conferir() {
    if (conferindo || !usuario || Date.now() - ultimaConferencia < 20000) return;
    conferindo = true; ultimaConferencia = Date.now();
    try {
      const r = await rede(PONTEIRO, {headers: {Authorization: 'Bearer ' + await token()}, cache: 'no-store', signal: AbortSignal.timeout?.(20000)});
      if (!r.ok) throw Error('conta');
      const atual = (await r.json()).fields?.revision?.stringValue || '';
      if (atual && atual !== revisao) {
        novidade = true;
        if (treinando()) aviso('Há mudanças na conta. Elas entram ao finalizar o treino.');
        else global.APTeacherSync?.sync();
      } else situacao('ok', 'Atualizado às ' + hora());
    } catch (_) { situacao('alerta', 'Sem conexão. O treino continua salvo neste celular.'); }
    finally { conferindo = false; }
  }
  // Chamados pela sincronização do app (montar-site.cjs liga estes três pontos em ap-teacher-sync-core).
  function pular() {
    if (!assinada || assinatura() !== assinada) return false;
    if (novidade && !treinando()) { novidade = false; return false; }
    conferir(); return true;
  }
  function sincronizou(rev) {
    revisao = rev; novidade = false; ultimaConferencia = Date.now();
    assinada = assinatura() === assinaturaInicio ? assinaturaInicio : '';
    if (!assinada) setTimeout(() => global.APTeacherSync?.sync(), 1200);
    try { global.localStorage.setItem('apPresencialRecebido_v1', '1'); } catch (_) {}
    situacao('ok', 'Atualizado às ' + hora()); portao(false); redesenhar();
  }
  // A ficha pode estar aberta quando chega novidade: mostra a versão nova, ou fecha se ela não existe mais.
  function redesenhar() {
    const aberta = id => $(id)?.classList.contains('open');
    try {
      if (aberta('workoutStudentDialog') && !state.students.some(s => s.id === workoutStudentId)) return closeDialog('workoutStudentDialog');
      if (aberta('workoutDayDialog')) { if (!currentWorkoutDay()) closeDialog('workoutDayDialog'); else if (!treinando()) renderWorkoutDay(); }
      if (aberta('workoutStudentDialog')) renderWorkoutStudent();
    } catch (_) {}
  }
  function aviso(texto, tipo) {
    if (tipo === 'conflict') return situacao('conflito', 'Alteração diferente no APK. Toque para escolher.');
    if (tipo === 'error') { situacao('alerta', texto); if (!recebido()) portao('erro', texto); return; }
    if (/…$/.test(texto)) return situacao('andamento', 'Sincronizando…');
    if (/^Agenda vinculada/.test(texto)) return;
    situacao('alerta', texto);
  }

  // ---------- Situação na tela ----------
  const hora = () => new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
  const recebido = () => { try { return global.localStorage.getItem('apPresencialRecebido_v1') === '1'; } catch (_) { return false; } };
  function situacao(tipo, texto) {
    for (const e of doc.querySelectorAll('[data-ap-situacao]')) { e.dataset.apSituacao = tipo; const t = e.querySelector('span'); if (t.textContent !== texto) t.textContent = texto; }
  }

  // ---------- Entrada ----------
  const porta = doc.createElement('section');
  porta.id = 'apPresPorta'; porta.setAttribute('aria-labelledby', 'apPresPortaTitulo');
  porta.innerHTML = '<form novalidate><img src="/icon-192.png" width="84" height="84" alt=""><h1 id="apPresPortaTitulo">Treino presencial</h1>'
    + '<p class="ap-pres-ajuda">Use o mesmo e-mail e a mesma senha do aplicativo do professor.</p>'
    + '<div data-campos><label for="apPresEmail">E-mail</label><input id="apPresEmail" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" required>'
    + '<label for="apPresSenha">Senha</label><div class="ap-pres-senha"><input id="apPresSenha" type="password" autocomplete="current-password" required><button type="button" data-ver aria-pressed="false">Mostrar</button></div></div>'
    + '<p data-aviso role="status" aria-live="polite"></p><button class="btn primary full" type="submit">Entrar</button>'
    + '<button class="ap-pres-link" type="button" data-esqueci>Esqueci a senha</button></form>';
  doc.body.append(porta);
  const f = porta.querySelector('form'), msg = porta.querySelector('[data-aviso]'), enviar = f.querySelector('[type=submit]'), campos = porta.querySelector('[data-campos]'), esqueci = porta.querySelector('[data-esqueci]'), ajuda = porta.querySelector('.ap-pres-ajuda');
  let modo = '';
  function portao(m, texto = '') {
    modo = m; porta.hidden = m === false; doc.documentElement.toggleAttribute('data-ap-porta', m !== false); if (m === false) return;
    const entrar = m === 'entrar';
    campos.hidden = esqueci.hidden = !entrar; ajuda.hidden = !entrar;
    enviar.hidden = m === 'espera'; enviar.disabled = false; enviar.textContent = entrar ? 'Entrar' : 'Tentar de novo';
    msg.textContent = texto; msg.dataset.tipo = m === 'erro' ? 'erro' : '';
  }
  const falha = e => ({'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'Informe um e-mail válido.', 'auth/network-request-failed': 'Sem internet. Confira a conexão.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.'}[e?.code] || e?.message || 'Não foi possível entrar.');
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (modo === 'erro') { portao('espera', 'Carregando seus alunos…'); if (!usuario) return iniciar(); global.APTeacherSync?.sync(); return; }
    const email = $('apPresEmail').value.trim(), senha = $('apPresSenha').value;
    if (!email || !senha) { msg.dataset.tipo = 'erro'; msg.textContent = 'Preencha o e-mail e a senha.'; return; }
    enviar.disabled = true; msg.dataset.tipo = ''; msg.textContent = 'Entrando…';
    try { await carregar(); await sdk.signInWithEmailAndPassword(auth, email, senha); $('apPresSenha').value = ''; }
    catch (e) { enviar.disabled = false; msg.dataset.tipo = 'erro'; msg.textContent = falha(e); }
  });
  porta.querySelector('[data-ver]').addEventListener('click', ev => { const s = $('apPresSenha'), ver = s.type === 'password'; s.type = ver ? 'text' : 'password'; ev.target.textContent = ver ? 'Ocultar' : 'Mostrar'; ev.target.setAttribute('aria-pressed', String(ver)); });
  esqueci.addEventListener('click', async () => {
    const email = $('apPresEmail').value.trim(); if (!email) { msg.dataset.tipo = 'erro'; msg.textContent = 'Preencha o e-mail acima primeiro.'; return; }
    esqueci.disabled = true;
    try { await carregar(); await sdk.sendPasswordResetEmail(auth, email); msg.dataset.tipo = ''; msg.textContent = 'Se houver conta com esse e-mail, o link para criar a senha foi enviado.'; }
    catch (e) { msg.dataset.tipo = 'erro'; msg.textContent = falha(e); } finally { esqueci.disabled = false; }
  });

  async function carregar() {
    if (auth) return;
    const [app, a] = await global.APloadFirebase();
    sdk = a;
    const inst = app.getApps().find(x => x.name === '[DEFAULT]') || app.initializeApp({apiKey: 'AIzaSyBRGoqS1jLnv8qqt3yfOZzL2JWhgSQfzfM', authDomain: 'agenda-personal-bdb58.firebaseapp.com', projectId: 'agenda-personal-bdb58', appId: '1:1044097605904:web:29d9c6bb7afa7484c34595'});
    auth = a.getAuth(inst); if (auth.authStateReady) await auth.authStateReady();
    a.onAuthStateChanged(auth, u => { mudou(u).catch(e => portao('erro', falha(e))); });
  }
  let saindo = false;
  async function mudou(u) {
    if (saindo) return;
    if (u && u.uid !== PROFESSOR) { await sdk.signOut(auth); portao('entrar'); msg.dataset.tipo = 'erro'; msg.textContent = 'Use a conta do professor.'; return; }
    if (!u) { usuario = null; global.dispatchEvent(new Event('ap-account-changed')); return portao('entrar'); }
    if (usuario?.uid === u.uid) return;
    // A cópia de referência da sincronização só vale junto com a agenda local: sem uma, a outra é descartada.
    if (!recebido()) await apagarBanco('agenda-teacher-sync-' + PROFESSOR);
    usuario = u;
    if (!recebido()) portao('espera', 'Carregando seus alunos…'); else { portao(false); situacao('andamento', 'Sincronizando…'); }
    global.dispatchEvent(new Event('ap-account-changed'));
  }
  const apagarBanco = nome => new Promise(ok => { const r = indexedDB.deleteDatabase(nome); r.onsuccess = r.onerror = () => ok(); r.onblocked = () => {}; setTimeout(ok, 4000); });
  async function sair() {
    const falta = treinando() || pendente();
    if (!global.confirm(falta ? 'Há treino em andamento ou ainda não enviado à conta. Se sair agora, ele será perdido. Sair mesmo assim?' : 'Sair da conta e apagar os alunos deste celular? A agenda da conta continua igual.')) return;
    // Primeiro sai (para a sincronização), depois apaga os dados deste endereço. As cores escolhidas ficam.
    saindo = true; portao('espera', 'Saindo…'); usuario = null; global.dispatchEvent(new Event('ap-account-changed'));
    try { await carregar(); await sdk.signOut(auth); } catch (_) {}
    for (const k of [DB, 'apPresencialRecebido_v1', 'agendaPersonalExclusoes_v1']) global.localStorage.removeItem(k);
    // Fechar os ajustes volta uma entrada do histórico; recarregar antes disso terminar seria cancelado pelo navegador.
    setTimeout(() => global.location.reload(), 400);
  }
  async function iniciar() { try { if (!recebido()) await apagarBanco('agenda-teacher-sync-' + PROFESSOR); await carregar(); } catch (e) { if (!recebido()) portao('erro', falha(e)); else situacao('alerta', 'Sem conexão. O treino continua salvo neste celular.'); } }
  global.addEventListener('online', () => { ultimaConferencia = 0; if (!auth) iniciar(); });

  global.APPresencialConta = Object.freeze({pular, sincronizou, aviso, sair, pendente,
    abrirConflito: () => global.APTeacherSync?.open(),
    agora: () => { ultimaConferencia = 0; if (assinada && !pendente()) conferir(); else global.APTeacherSync?.sync(); }});
  if (recebido()) portao(false); else portao('espera', '');
  iniciar();
})(globalThis);
