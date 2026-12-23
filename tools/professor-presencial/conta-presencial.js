// App do professor presencial ligado à conta do Tiago (pedido de 21/12/2026: "não travou, pode ligar na minha conta").
// Entra só na página do canal de teste (montar-site.cjs). Usa a sincronização que o APK já usa (ap-teacher-sync-core e
// ap-servidor-firebase), com três limites:
//  1. RECEBE só o que o treino presencial precisa: alunos presenciais, fichas e treinos deles, aulas e catálogo. Financeiro,
//     avaliações, documentos e visual do APK não são guardados neste endereço; do financeiro fica só até que dia o aluno está pago, para
//     quem não pagou sair da lista. Dos alunos online vêm só nome, foto e o número da conta, para os feedbacks deles (Tiago, 21/12/2026:
//     "os feedback das pessoas do online também").
//  2. ENVIA só treino finalizado, observação, pedido de feedback e a marca de lido ou apagado, carga dos exercícios da ficha e o histórico disso. Todo o resto vai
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

  // ---------- Feedbacks (pura) ----------
  // O APK e este app recebem as mesmas respostas do servidor, cada um por si. Sem cuidado, isso viraria "alteração diferente nos dois
  // aparelhos". Regra: vale o registro mais adiantado; a ordem daqui é mantida; feedback online que a conta ainda não tem fica só aqui
  // (o APK busca o dele). Devolve a lista deste celular e a lista da conta como a reunião deve vê-la.
  const online = f => f?.source === 'online';
  const adiantado = (l, r) => l.response && !r.response || !r.response && l.status === 'sent' && r.status !== 'sent' ? l : r;
  function juntarFeedbacks(daConta, locais) {
    const c = new Map(lista(daConta).map(f => [f.id, f])), l = new Set(lista(locais).map(f => f.id)), novos = lista(daConta).filter(f => !l.has(f.id));
    const aqui = [], eco = [];
    for (const f of lista(locais)) {
      const r = c.get(f.id); if (!r) { aqui.push(f); if (online(f)) eco.push(f); continue; }
      const m = adiantado(f, r), visto = r.seenAt || f.seenAt || null;
      aqui.push({...m, seenAt: visto}); eco.push({...m, seenAt: online(f) ? visto : r.seenAt || null});
    }
    return {local: [...novos, ...aqui], conta: [...novos, ...eco]};
  }

  // ---------- Quem não pagou (pura) ----------
  // O APK tira o aluno da lista no dia seguinte ao vencimento, ou com o atraso marcado ("Pagamento pendente", 1.12.363), e ele volta quando o
  // pagamento é registrado. Aqui é igual (Tiago, 23/12/2026: "quando ele entra e não pago lá na parte verde ele simplesmente some daqui"):
  // sai de Ativos e fica em Inativos, com o motivo e sem abrir a ficha ("ele poderia vir pra esse inativo"). Sem controle financeiro ou
  // sem vencimento, o aluno nunca sai. É só a lista: ficha, treinos e histórico dele continuam guardados.
  const pagoAte = s => s.financeEnabled && /^\d{4}-\d\d-\d\d$/.test(s.dueDate || '') ? s.dueDate : '';
  const vencido = (s, hoje) => !!s.pagoAte && (s.pagoAte < hoje || s.paymentOverdue === true && s.overdueDueDate === s.pagoAte);
  // "Marcar atraso" no APK também arquiva o aluno, e aí marcar pago não basta: falta reativar. É a mesma conta da lista "Pagamento
  // pendente" de lá (paymentPending). Arquivado por outro motivo não aparece aqui.
  const porAtraso = s => s.archived === true && ['payment-overdue', 'payment-auto'].includes(s.archiveReason);
  // O que o cartão diz, com as palavras do APK, e o que falta fazer lá para o treino voltar.
  function explicar(s, hoje) {
    const deve = vencido(s, hoje), dias = Math.round((Date.parse(hoje) - Date.parse(s.pagoAte)) / 864e5);
    return {titulo: deve ? 'Pagamento pendente' : 'Arquivado por atraso',
      detalhe: dias > 0 ? 'Venceu em ' + s.pagoAte.split('-').reverse().join('/') + ' · ' + dias + (dias === 1 ? '\u00a0dia' : '\u00a0dias') : deve ? 'Atraso marcado' : 'Falta reativar o aluno',
      falta: [deve && 'marcar pago', s.archived === true && 'reativar o aluno'].filter(Boolean).join(' e ')};
  }

  // ---------- Recorte e composição (puras) ----------
  // local: a agenda deste celular. Campo que a conta ainda não tem volta como está aqui, para não parecer apagado por outro aparelho.
  function recorte(snapshot, local = {}) {
    const a = snapshot.agenda, presenciais = lista(a.students).filter(s => s && s.studentType === 'presencial'), ids = new Set(presenciais.map(s => s.id));
    const semDados = {financeEnabled: false, startDate: '', dueDate: '', monthlyValue: '', trainingDocuments: [], importedTrainingProfile: null};
    const outros = lista(a.students).filter(s => s && s.studentType !== 'presencial' && s.archived !== true && /^[A-Za-z0-9_-]{1,128}$/.test(s.firebaseUid || ''))
      .map(s => ({id: s.id, name: s.name, studentType: s.studentType || 'online', firebaseUid: s.firebaseUid, photoDataUrl: s.photoDataUrl || '', paymentReminderDays: 3, ...semDados}));
    const agenda = {...a, payments: [], financeExpenses: [], waitlist: [], history: [], dismissedMakeups: {},
      students: [...presenciais.map(s => ({...s, ...semDados, pagoAte: pagoAte(s)})), ...outros],
      workoutPlans: lista(a.workoutPlans).filter(p => ids.has(p.studentId)),
      workoutExecutions: lista(a.workoutExecutions).filter(r => ids.has(r.studentId))};
    if (a.workoutFeedbackRequests || local.workoutFeedbackRequests) agenda.workoutFeedbackRequests = juntarFeedbacks(a.workoutFeedbackRequests, local.workoutFeedbackRequests).conta;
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
    const pedidos = [...[...feedbacks.values()].filter(f => f.id && !online(f) && !tem.has(f.id) && alunos.has(f.studentId)), ...lista(a.workoutFeedbackRequests).map(f => { const l = feedbacks.get(f.id); return l ? {...(online(f) ? f : adiantado(l, f)), seenAt: f.seenAt || l.seenAt || null} : f; })].filter(f => fora[f.id] !== true);
    if (pedidos.length || a.workoutFeedbackRequests) agenda.workoutFeedbackRequests = pedidos;
    if (Object.keys(fora).length) agenda.workoutFeedbackDeleted = fora;
    if (Object.keys(marcas).length) agenda.deletedMarks = {...(a.deletedMarks || {}), workoutExecutions: marcas};
    const {appearance, ...resto} = conta;
    return {...resto, agenda};
  }
  if (typeof module === 'object' && module.exports) { module.exports = {recorte, compor, juntarFeedbacks, vencido}; return; }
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
      const r = await rede(url + '?format=2', init); if (!r.ok) return r;
      const c = await r.json();
      if (!c.available) { conta = null; return resposta({error: 'Sua conta ainda não tem a agenda. No aplicativo do professor, abra Mais → Sincronizar e tente de novo aqui.'}, 422); }
      const {appearance, ...semVisual} = c.snapshot;
      conta = {revision: c.revision, snapshot: semVisual};
      // Do visual do APK, só o que assina o cartão de feedback: nome e símbolo.
      const p = appearance?.profile || {}, perfil = {...(state.trainerProfile || {})};
      for (const k of ['name', 'feedbackName', 'feedbackSymbol']) if (typeof p[k] === 'string') perfil[k] = p[k]; else if (k !== 'name') delete perfil[k];
      const pedidos = juntarFeedbacks(semVisual.agenda.workoutFeedbackRequests, state.workoutFeedbackRequests).local;
      if (!igual(perfil, state.trainerProfile || {}) || !igual(pedidos, lista(state.workoutFeedbackRequests))) {
        state.trainerProfile = perfil; if (pedidos.length || state.workoutFeedbackRequests) state.workoutFeedbackRequests = pedidos;
        global.localStorage.setItem(DB, JSON.stringify(state));
      }
      assinaturaInicio = assinatura();
      return resposta({available: true, revision: c.revision, updatedAt: c.updatedAt, snapshot: recorte(semVisual, JSON.parse(JSON.stringify(state)))});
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
  const assinatura = () => JSON.stringify([state.workoutExecutions, state.workoutPlans, state.deletedMarks || null, lista(state.workoutFeedbackRequests).filter(f => !online(f)).map(f => [f.id, f.seenAt || null]).sort(), Object.keys(state.workoutFeedbackDeleted || {}).sort()]);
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
  // Voltou para este app: confere a conta na hora e aos 5, 10 e 15 s, porque o APK pode ainda estar enviando. É o caminho de quem marca o
  // pagamento ou o atraso no APK e vem para cá. Cada consulta lê só o ponteiro. Desbloquear o celular no meio do treino não conta.
  let vigia = 0, vezes = 0;
  doc.addEventListener('visibilitychange', () => {
    clearInterval(vigia); if (doc.hidden || treinando()) return;
    ultimaConferencia = vezes = 0;
    vigia = setInterval(() => { ultimaConferencia = 0; conferir(); if (++vezes === 3) clearInterval(vigia); }, 5000);
  });
  // Lista de alunos (montar-site.cjs liga este ponto em renderWorkouts). A data é conferida a cada desenho: quem vence sai de Ativos na virada
  // do dia, mesmo sem nada novo na conta. Com treino em andamento, o aluno só sai depois de finalizar.
  const hoje = () => { const d = new Date(), n = v => String(v).padStart(2, '0'); return d.getFullYear() + '-' + n(d.getMonth() + 1) + '-' + n(d.getDate()); }; // a data do celular, como no APK
  const naoPagou = s => (porAtraso(s) || vencido(s, hoje())) && !lista(state.workoutPlans).some(p => p.studentId === s.id && lista(p.days).some(d => workoutRunning(p, d)));
  const motivo = s => naoPagou(s) ? explicar(s, hoje()) : null;
  const aberta = id => $(id)?.classList.contains('open');
  // Ficha aberta de quem saiu da conta ou não pagou: fecha. Com treino em andamento ou outra janela por cima dela, espera a próxima conferida.
  function fecharFicha() {
    try {
      const aluno = state.students.find(s => s.id === workoutStudentId);
      if (!aberta('workoutStudentDialog') || aluno && !naoPagou(aluno) || doc.querySelector('.dialog.open:not(#workoutStudentDialog):not(#workoutDayDialog)')) return false;
      closeDialog('workoutStudentDialog'); return true;
    } catch (_) { return false; }
  }
  let dia = '';
  function virada() { const antes = dia; dia = hoje(); if (antes && antes !== dia) global.renderWorkouts?.(); fecharFicha(); }
  // Chamados pela sincronização do app (montar-site.cjs liga estes três pontos em ap-teacher-sync-core).
  function pular() {
    virada();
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
    setTimeout(() => global.APFeedbackTeacher?.refresh(false), 1500);
  }
  // A ficha pode estar aberta quando chega novidade: mostra a versão nova, ou fecha.
  function redesenhar() {
    if (fecharFicha()) return;
    try {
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

  // ---------- Feedbacks dos alunos ----------
  // O painel é o do APK (ap-feedback-teacher); aqui fica a ligação dele com a conta. Desde a 1.12.400 é o próprio painel que
  // espaça as buscas (15 min fechado, 2 min aberto, 10 s de calma ao abrir); um segundo controle aqui gastava a vez da primeira busca.
  // Este app só acrescenta: nada durante o treino, nem envio. A cópia lida vale um pouco menos que o intervalo do painel, para não o
  // atrasar. "Atualizar" busca na hora.
  const SERVIDOR = 'https://agenda-personal-distribuicao.silvanaoliveira1411.chatgpt.site', MIN = 60000, lidos = new Map();
  const painelAberto = () => $('apFeedbackTeacher')?.open === true;
  async function pedirFeedback(rota, corpo) {
    const dono = usuario, r = await rede(SERVIDOR + rota, {method: 'POST', headers: {Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json'}, body: JSON.stringify(corpo), cache: 'no-store', signal: AbortSignal.timeout?.(20000)});
    const d = await r.json().catch(() => { throw Error('O serviço não respondeu. Tente novamente com conexão.'); });
    if (usuario !== dono) throw Error('A conta foi alterada.');
    if (!r.ok) throw Error(d.error || 'Não foi possível atualizar o feedback.');
    return d;
  }
  const modelo = global.APFeedbackModel;
  global.APFeedbackSync = Object.freeze({
    async create(sessao) {
      const r = await pedirFeedback('/api/feedback-request', {session: sessao}), i = modelo.normalize(r.item, sessao.uid);
      if (!r.saved || !i || i.id !== sessao.id || i.studentId !== sessao.studentId) throw Error('O pedido não foi confirmado.');
      return i;
    },
    async inbox(uid) {
      const antes = lidos.get(uid); if (antes && Date.now() - antes.em < (painelAberto() ? 1 : 14) * MIN) return antes.itens;
      const itens = new Map(); let cursor = null, n = 0;
      do {
        const r = await pedirFeedback('/api/feedback-inbox', {uid, cursor, includeOnline: true});
        if (r.uid !== uid || !Array.isArray(r.items)) throw Error('O feedback recebido não corresponde à conta.');
        for (const x of r.items) { const i = modelo.normalize(x, uid); if (!i) throw Error('O pedido de feedback está incompleto.'); itens.set(i.id, i); }
        cursor = r.cursor;
      } while (cursor && ++n < 100);
      if (cursor) throw Error('Histórico extenso. Tente novamente.');
      const v = {em: Date.now(), itens: [...itens.values()]}; lidos.set(uid, v); return v.itens;
    }
  });
  // Chamado pelo painel antes de cada atualização automática (montar-site.cjs).
  function adiarFeedback() {
    return treinando() || !recebido();
  }
  $('apFeedbackTeacherRefresh')?.addEventListener('click', () => lidos.clear(), true);
  $('apFeedbackTeacher')?.addEventListener('close', () => { if (novidade || pendente()) global.APTeacherSync?.sync(); });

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
    + '<button class="ap-pres-link" type="button" data-esqueci>Esqueci a senha</button>'
    + '<div data-google-area><p class="ap-pres-ou"><span>ou</span></p><button class="ap-pres-google" type="button" data-google><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>Entrar com o Google</button></div></form>';
  doc.body.append(porta);
  const f = porta.querySelector('form'), msg = porta.querySelector('[data-aviso]'), enviar = f.querySelector('[type=submit]'), campos = porta.querySelector('[data-campos]'), esqueci = porta.querySelector('[data-esqueci]'), ajuda = porta.querySelector('.ap-pres-ajuda'), google = porta.querySelector('[data-google]');
  let modo = '';
  function portao(m, texto = '') {
    modo = m; porta.hidden = m === false; doc.documentElement.toggleAttribute('data-ap-porta', m !== false); if (m === false) return;
    const entrar = m === 'entrar';
    campos.hidden = esqueci.hidden = google.parentNode.hidden = !entrar; google.disabled = false; ajuda.hidden = !entrar;
    enviar.hidden = m === 'espera'; enviar.disabled = false; enviar.textContent = entrar ? 'Entrar' : 'Tentar de novo';
    msg.textContent = texto; msg.dataset.tipo = m === 'erro' ? 'erro' : '';
  }
  const falha = e => ({'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'Informe um e-mail válido.', 'auth/popup-closed-by-user': 'Entrada pelo Google cancelada.', 'auth/cancelled-popup-request': 'Entrada pelo Google cancelada.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita janelas neste endereço e toque de novo.', 'auth/unauthorized-domain': 'O Google ainda não foi liberado neste endereço. Entre com e-mail e senha.', 'auth/network-request-failed': 'Sem internet. Confira a conexão.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.'}[e?.code] || e?.message || 'Não foi possível entrar.');
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (modo === 'erro') { portao('espera', 'Carregando seus alunos…'); if (!usuario) return iniciar(); global.APTeacherSync?.sync(); return; }
    const email = $('apPresEmail').value.trim(), senha = $('apPresSenha').value;
    if (!email || !senha) { msg.dataset.tipo = 'erro'; msg.textContent = 'Preencha o e-mail e a senha.'; return; }
    enviar.disabled = true; msg.dataset.tipo = ''; msg.textContent = 'Entrando…';
    try { await carregar(); await sdk.signInWithEmailAndPassword(auth, email, senha); $('apPresSenha').value = ''; }
    catch (e) { enviar.disabled = false; msg.dataset.tipo = 'erro'; msg.textContent = falha(e); }
  });
  google.addEventListener('click', async () => {
    google.disabled = enviar.disabled = true; msg.dataset.tipo = ''; msg.textContent = 'Abrindo o Google…';
    try {
      if (!auth) await carregar();
      const p = new sdk.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'});
      await sdk.signInWithPopup(auth, p, sdk.browserPopupRedirectResolver);
    } catch (e) { google.disabled = enviar.disabled = false; msg.dataset.tipo = 'erro'; msg.textContent = falha(e); }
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

  global.APPresencialConta = Object.freeze({porAtraso, naoPagou, motivo, pular, sincronizou, aviso, sair, pendente, adiarFeedback,
    abrirConflito: () => global.APTeacherSync?.open(),
    agora: () => { ultimaConferencia = 0; if (assinada && !pendente()) conferir(); else global.APTeacherSync?.sync(); }});
  if (recebido()) portao(false); else portao('espera', '');
  iniciar();
})(globalThis);
