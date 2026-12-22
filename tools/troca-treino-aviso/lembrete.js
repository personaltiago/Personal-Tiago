// Lembrete de troca de treino (pedido do Tiago, 22/12/2026). Só no app do professor: a cada 3 meses (padrão, de 1 a 6) da data de início
// da ficha atual, o Painel mostra o aluno e abre o WhatsApp dele com a mensagem pronta. Quem envia é o professor. "Ver todos" acompanha as datas.
// Grava só: aluno.workoutSwapMonths, aluno.workoutSwapAck ("Já falei") e trainerProfile.workoutSwapMessage. Nada disso vai para o aluno.
(function () {
  'use strict';
  if (window.APTrocaTreino) return;
  const LIMITE = 600, VISIVEIS = 3, MESES = [1, 2, 3, 4, 5, 6], PADRAO_MESES = 3;
  const PADRAO = 'Oi, {nome}! Tudo bem? Já faz {tempo} que você está com o mesmo treino. Quer que eu monte um treino novo para você?';
  let envio = null;

  function somarMeses(data, meses) {
    const [a, m, d] = data.split('-').map(Number), alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate(); // 31/01 + 1 mês = 28/02
    alvo.setUTCDate(Math.min(d, ultimo));
    return alvo.toISOString().slice(0, 10);
  }
  function mesesCompletos(inicio, hoje) {
    const n = (hoje.slice(0, 4) - inicio.slice(0, 4)) * 12 + (hoje.slice(5, 7) - inicio.slice(5, 7));
    return Math.max(0, n > 0 && somarMeses(inicio, n) > hoje ? n - 1 : n);
  }
  // Quem nunca teve o campo escolhido fica no padrão; 0 é "Não lembrar", escolhido pelo professor.
  const ciclo = aluno => aluno?.workoutSwapMonths === 0 ? 0 : MESES.includes(aluno?.workoutSwapMonths) ? aluno.workoutSwapMonths : PADRAO_MESES;
  const porNome = new Intl.Collator('pt-BR').compare, porTexto = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const opcoes = (atual, antes = 'A cada ') => '<option value="0"' + (atual === 0 ? ' selected' : '') + '>Não lembrar</option>' + MESES.map(n => '<option value="' + n + '"' + (n === atual ? ' selected' : '') + '>' + antes + tempo(n) + '</option>').join('');
  const tempo = n => n === 1 ? '1 mês' : n + ' meses';
  // Ficha atual: a não arquivada de início mais recente. Ficha oculta (ainda em preparo) só conta se não houver nenhuma liberada.
  function fichaAtual(sid, doAluno = state.workoutPlans || []) {
    const fichas = doAluno.filter(p => p && p.studentId === sid && !workoutPlanArchived(p) && validWorkoutDate(p.startDate) && p.days?.length);
    const liberadas = fichas.filter(p => p.visibility !== 'hidden');
    return (liberadas.length ? liberadas : fichas).reduce((a, b) => !a || b.startDate > a.startDate ? b : a, null);
  }
  function situacao(aluno, hoje = iso(new Date()), fichas) {
    const meses = ciclo(aluno); if (!meses) return null;
    const ficha = fichaAtual(aluno.id, fichas); if (!ficha) return {meses, ficha: null, devido: false};
    const inicio = ficha.startDate, passados = mesesCompletos(inicio, hoje), voltas = Math.floor(passados / meses);
    const ultimo = somarMeses(inicio, voltas * meses), proximo = somarMeses(inicio, (voltas + 1) * meses), ja = aluno.workoutSwapAck;
    return {meses, ficha, inicio, passados, ultimo, proximo, devido: voltas > 0 && !(ja?.start === inicio && ja.until >= ultimo)};
  }
  // Todos os alunos ativos: no prazo (há mais tempo no mesmo treino primeiro), próximos pela data, sem ficha e, por fim, "Não lembrar".
  function acompanhar() {
    const hoje = iso(new Date()), grupo = x => !x.s ? 3 : !x.s.ficha ? 2 : x.s.devido ? 0 : 1, data = x => x.s?.ficha ? (x.s.devido ? x.s.inicio : x.s.proximo) : '';
    const fichas = new Map(); // uma passada só pelas fichas: o Painel redesenha com frequência
    for (const p of state.workoutPlans || []) if (p && p.archived !== true) { const l = fichas.get(p.studentId); if (l) l.push(p); else fichas.set(p.studentId, [p]); }
    return state.students.filter(s => s.archived !== true && !s.workoutInactive).map(aluno => ({aluno, s: situacao(aluno, hoje, fichas.get(aluno.id) || [])}))
      .sort((a, b) => grupo(a) - grupo(b) || porTexto(data(a), data(b)) || porNome(String(a.aluno.name), String(b.aluno.name)));
  }
  const modelo = () => String(state.trainerProfile?.workoutSwapMessage || '').trim() || PADRAO;
  function mensagem(aluno, s) {
    const valores = {nome: String(aluno.name || '').trim().split(/\s+/)[0], tempo: s.tempo || tempo(s.passados)};
    return modelo().replace(/\{(nome|tempo)\}/g, (_, campo) => valores[campo]);
  }
  // Há quanto tempo o aluno está com a ficha: em meses completos ou, no primeiro mês, em dias. Vazio se não há ficha já iniciada.
  function haQuanto(inicio, hoje = iso(new Date())) {
    if (!inicio || inicio >= hoje) return '';
    const meses = mesesCompletos(inicio, hoje), dias = Math.round((Date.parse(hoje) - Date.parse(inicio)) / 864e5);
    return meses ? tempo(meses) : dias === 1 ? '1 dia' : dias + ' dias';
  }
  function gravarAluno(sid, campos, texto) {
    return commitWorkoutChange({students: state.students.map(s => s.id === sid ? {...s, ...campos} : s)}, texto);
  }

  function mudarMeses(aluno, meses) {
    return ciclo(aluno) === meses || gravarAluno(aluno.id, {workoutSwapMonths: meses, workoutSwapAck: null}, 'Lembrete de troca de treino ' + (meses ? 'a cada ' + tempo(meses) : 'desligado') + ' · ' + aluno.name);
  }

  function chamar(sid) {
    const aluno = studentById(sid), s = aluno && situacao(aluno); if (!s?.ficha) return;
    if (!String(aluno.phone || '').trim()) { openStudentProfile(sid); openStudentPhoneEditor(); return; }
    abrirWhatsApp(aluno, mensagem(aluno, s));
  }
  function abrirWhatsApp(aluno, texto) {
    try { if (window.Android && Android.openWhatsAppMessage) { Android.openWhatsAppMessage(aluno.phone, texto); return; } } catch (_) {}
    let numero = aluno.phone.replace(/\D/g, ''); if (numero.length === 10 || numero.length === 11) numero = '55' + numero;
    window.open('https://wa.me/' + numero + '?text=' + encodeURIComponent(texto), '_blank');
  }
  // Ícone da lista: sempre a mensagem de troca, com o tempo que o aluno tem hoje, no prazo ou não. Sem ficha iniciada não há tempo para
  // contar: só abre a conversa.
  function conversar(sid) {
    const aluno = studentById(sid); if (!aluno) return;
    if (!String(aluno.phone || '').trim()) { closeDialog('apTrocaTodos'); openStudentProfile(sid); openStudentPhoneEditor(); return; }
    const ha = haQuanto(fichaAtual(sid)?.startDate); if (ha) abrirWhatsApp(aluno, mensagem(aluno, {tempo: ha})); else openWhatsFor(sid);
  }
  function jaFalei(sid) {
    const aluno = studentById(sid), s = aluno && situacao(aluno); if (!s?.devido) return;
    if (!confirm('Já falou com ' + aluno.name + '?\n\nO lembrete sai do Painel e volta em ' + fmtDate(s.proximo) + ', se o treino continuar o mesmo.')) return;
    if (gravarAluno(sid, {workoutSwapAck: {start: s.inicio, until: s.ultimo}}, 'Troca de treino conversada · ' + aluno.name)) renderDashboard();
  }

  function desenharPainel() {
    const grade = document.querySelector('#screen-dashboard .home-grid'); if (!grade) return;
    let cartao = document.getElementById('apTrocaTreino'); const todos = acompanhar(), lista = todos.filter(x => x.s?.devido), proximo = todos.find(x => x.s?.ficha && !x.s.devido);
    if (!lista.length && !proximo) { cartao?.remove(); return; }
    if (!cartao) {
      cartao = document.createElement('section'); cartao.id = 'apTrocaTreino'; cartao.className = 'home-card home-card-wide ap-troca';
      cartao.setAttribute('aria-labelledby', 'apTrocaTitulo');
      const hoje = grade.querySelector('.home-today'); if (hoje) hoje.after(cartao); else grade.prepend(cartao);
    }
    const linhas = lista.slice(0, VISIVEIS);
    cartao.innerHTML = '<div class="ap-troca-topo"><h3 id="apTrocaTitulo">Trocar treino</h3><button type="button" data-troca="todos">Ver todos</button></div>' +
      linhas.map(({aluno, s}) => '<div class="ap-troca-linha" data-troca-aluno="' + hesc(aluno.id) + '"><button type="button" class="ap-troca-nome" data-troca="ficha"><strong>' + hesc(aluno.name || 'Aluno') +
        '</strong><span>Mesmo treino há ' + tempo(s.passados) + ', desde ' + fmtDate(s.inicio) + '</span></button><div class="ap-troca-acoes"><button type="button" class="btn primary" data-troca="chamar">' +
        (String(aluno.phone || '').trim() ? WHATSAPP_ICON + 'Chamar no WhatsApp' : 'Cadastrar WhatsApp') + '</button><button type="button" class="btn" data-troca="falei">Já falei</button></div></div>').join('') +
      (lista.length > linhas.length ? '<button type="button" class="ap-troca-mais" data-troca="todos">Mais ' + (lista.length - linhas.length) + ' no prazo</button>' : '') +
      (lista.length ? '' : '<p class="ap-troca-proximo">Ninguém no prazo. O próximo é ' + hesc(proximo.aluno.name || 'Aluno') + ', em ' + fmtDate(proximo.s.proximo) + '.</p>');
  }

  // Aviso no celular (Android 1.217): a página manda o prazo de cada aluno e o Android avisa às 9h, mesmo com o app fechado.
  // O WhatsApp do aviso leva a mensagem com o tempo que o aluno terá naquele dia.
  const nativo = () => { try { return window.Android && typeof Android.getSwapNoticeVersion === 'function' && Android.getSwapNoticeVersion() >= 1 ? Android : null; } catch (_) { return null; } };
  let enviado = '';
  function mandarPrazos() {
    const android = nativo(); if (!android || !state.students.length) return; // conta ainda carregando: não apaga os prazos já marcados
    const avisos = acompanhar().filter(x => x.s?.ficha).map(({aluno, s}) => {
      const data = s.devido ? s.ultimo : s.proximo, passados = s.devido ? s.passados : mesesCompletos(s.inicio, data);
      return {id: String(aluno.id), nome: String(aluno.name || 'Aluno'), data, texto: tempo(passados) + ' com a mesma ficha.', fone: String(aluno.phone || ''), mensagem: mensagem(aluno, {passados})};
    });
    const pedido = JSON.stringify({versao: 1, avisos}); if (pedido === enviado) return;
    try { if (android.syncSwapNotices(pedido) === true) enviado = pedido; } catch (_) {}
  }
  function desenharAviso() {
    const linha = document.getElementById('apTrocaAviso'), android = nativo(); if (!linha) return;
    let estado = null; try { estado = android && JSON.parse(android.getSwapNoticeStatus()); } catch (_) {}
    linha.hidden = !estado || !!estado.erro; if (linha.hidden) return;
    const liberado = estado.liberado === true;
    linha.dataset.aviso = liberado ? 'testar' : 'liberar';
    linha.querySelector('span').textContent = liberado ? 'O celular avisa às 9h do dia da troca, mesmo com o app fechado.' : 'As notificações estão bloqueadas neste celular. Sem elas, o aviso das 9h não aparece.';
    linha.querySelector('button').textContent = liberado ? 'Testar' : 'Liberar';
  }
  function usarAviso() {
    const android = nativo(), linha = document.getElementById('apTrocaAviso'); if (!android) return;
    try {
      if (linha.dataset.aviso === 'liberar') android.openSwapNoticeSettings();
      else toast(android.testSwapNotice() === true ? 'O teste chega em 10 segundos. Saia do app ou bloqueie a tela para ver.' : 'O Android não aceitou o teste. Confira as notificações do app.', 6000);
    } catch (_) {}
  }
  // Toque no aviso: abre a lista. O Android guarda o toque até a tela do professor estar pronta.
  function abrirPeloAviso() { try { if (nativo()?.takeSwapNoticeOpen() === true) abrirLista(); } catch (_) {} }

  // "Ver todos": a data de cada aluno e o prazo dele, que pode ser mudado ali mesmo.
  const situacaoTexto = s => !s ? 'Sem lembrete' : !s.ficha ? 'Sem ficha ativa' : s.devido ? 'Trocar agora (' + tempo(s.passados) + ')' : 'Trocar em ' + fmtDate(s.proximo);
  function desenharLista() {
    const todos = acompanhar();
    document.getElementById('apTrocaLista').innerHTML = todos.map(({aluno, s}) => '<div class="ap-troca-item' + (s?.devido ? ' no-prazo' : '') + '" data-troca-aluno="' + hesc(aluno.id) + '"><div><strong>' + hesc(aluno.name || 'Aluno') +
      '</strong><span class="ap-troca-data">' + situacaoTexto(s) + '</span>' + (s?.ficha ? '<span>Ficha de ' + fmtDate(s.inicio) + '</span>' : '') + '</div><select aria-label="Prazo de ' + hesc(aluno.name || 'Aluno') + '">' + opcoes(ciclo(aluno), '') + '</select><button type="button" class="iconbtn" data-troca="conversa" aria-label="WhatsApp de ' + hesc(aluno.name || 'Aluno') + '">' + WHATSAPP_ICON + '</button></div>').join('') ||
      '<div class="note">Nenhum aluno ativo.</div>';
  }
  function abrirLista() {
    let janela = document.getElementById('apTrocaTodos');
    if (!janela) {
      janela = document.createElement('div'); janela.id = 'apTrocaTodos'; janela.className = 'dialog';
      janela.setAttribute('role', 'dialog'); janela.setAttribute('aria-modal', 'true'); janela.setAttribute('aria-labelledby', 'apTrocaTodosTitulo');
      janela.innerHTML = '<div class="sheet"><div class="sheet-head"><h3 id="apTrocaTodosTitulo">Troca de treino</h3><button class="close" type="button" aria-label="Fechar">×</button></div>' +
        '<div class="note">O prazo conta do início da ficha atual. Todos começam com 3 meses; mude o de cada aluno aqui. O WhatsApp de cada aluno já abre com a mensagem de troca pronta.</div>' +
        '<button class="btn full ap-troca-editar" type="button">Editar mensagem do WhatsApp</button><div id="apTrocaAviso" class="ap-troca-aviso" hidden><span></span><button type="button"></button></div><div id="apTrocaLista"></div></div>';
      document.body.append(janela);
      janela.querySelector('.close').onclick = () => closeDialog('apTrocaTodos');
      janela.querySelector('.ap-troca-editar').onclick = abrirMensagem;
      janela.querySelector('#apTrocaAviso button').onclick = usarAviso;
      janela.addEventListener('change', evento => {
        const linha = evento.target.closest('[data-troca-aluno]'), aluno = linha && studentById(linha.dataset.trocaAluno); if (!aluno) return;
        if (!mudarMeses(aluno, Number(evento.target.value))) { evento.target.value = String(ciclo(aluno)); return; }
        // A linha muda no lugar: reordenar aqui faria o aluno fugir do dedo. A ordem se ajusta ao reabrir.
        const s = situacao(studentById(aluno.id)); linha.classList.toggle('no-prazo', !!s?.devido); linha.querySelector('.ap-troca-data').textContent = situacaoTexto(s);
        renderDashboard();
      });
    }
    desenharLista(); desenharAviso(); if (!janela.classList.contains('open')) openDialog('apTrocaTodos');
  }
  document.addEventListener('click', evento => {
    const botao = evento.target.closest?.('#apTrocaTreino [data-troca], #apTrocaTodos [data-troca]'); if (!botao) return;
    const sid = botao.closest('[data-troca-aluno]')?.dataset.trocaAluno, acao = botao.dataset.troca;
    if (acao === 'chamar') chamar(sid); else if (acao === 'conversa') conversar(sid); else if (acao === 'falei') jaFalei(sid); else if (acao === 'ficha') openWorkoutStudent(sid);
    else if (acao === 'todos') abrirLista();
  });

  function abrirMensagem() {
    let janela = document.getElementById('apTrocaMensagem');
    if (!janela) {
      janela = document.createElement('div'); janela.id = 'apTrocaMensagem'; janela.className = 'dialog';
      janela.setAttribute('role', 'dialog'); janela.setAttribute('aria-modal', 'true'); janela.setAttribute('aria-labelledby', 'apTrocaMensagemTitulo');
      janela.innerHTML = '<div class="sheet"><div class="sheet-head"><h3 id="apTrocaMensagemTitulo">Mensagem de troca de treino</h3><button class="close" type="button" aria-label="Fechar">×</button></div>' +
        '<form class="form-grid"><label class="field full"><span>Texto enviado pelo WhatsApp</span><textarea id="apTrocaTexto" rows="6" maxlength="' + LIMITE + '"></textarea></label>' +
        '<div class="note" style="grid-column:1/-1">{nome} vira o primeiro nome do aluno e {tempo} vira o tempo com o mesmo treino, como "3 meses".</div>' +
        '<div class="field full"><button class="btn primary full" type="submit">SALVAR MENSAGEM</button></div><div class="field full"><button class="btn full" type="button" data-padrao>Usar o texto original</button></div></form></div>';
      document.body.append(janela);
      janela.querySelector('.close').onclick = () => closeDialog('apTrocaMensagem');
      janela.querySelector('[data-padrao]').onclick = () => { document.getElementById('apTrocaTexto').value = PADRAO; };
      janela.querySelector('form').onsubmit = evento => {
        evento.preventDefault();
        const texto = document.getElementById('apTrocaTexto').value.trim().slice(0, LIMITE);
        if (!texto) return toast('Escreva a mensagem ou use o texto original.');
        if (!commitWorkoutChange({trainerProfile: {...(state.trainerProfile || {}), workoutSwapMessage: texto === PADRAO ? '' : texto}})) return;
        closeDialog('apTrocaMensagem'); toast('Mensagem salva.');
      };
    }
    document.getElementById('apTrocaTexto').value = modelo(); openDialog('apTrocaMensagem');
  }

  // Cadastro do aluno: o campo fica logo acima de Salvar. O salvamento original não conhece o campo; a gravação vem depois dele.
  const formulario = document.getElementById('studentForm');
  formulario?.querySelector('#studentSubmitButton')?.closest('.field')?.insertAdjacentHTML('beforebegin',
    '<div class="form-separator">TROCA DE TREINO</div><label class="field full"><span>Lembrar de trocar o treino</span><select id="studentWorkoutSwap">' + opcoes(PADRAO_MESES) + '</select></label>' +
    '<div class="note" style="grid-column:1/-1">Conta a partir do início da ficha atual, não da data do financeiro. No dia, o aluno aparece no Painel com a mensagem pronta para o WhatsApp.</div>');
  const campo = document.getElementById('studentWorkoutSwap');
  document.addEventListener('submit', evento => {
    envio = evento.target === formulario && campo ? {id: document.getElementById('studentEditId').value || editingStudentId || '', meses: Number(campo.value) || 0, antes: new Set(state.students.map(s => s.id))} : null;
  }, true);
  document.addEventListener('submit', evento => {
    const pedido = envio; envio = null;
    if (!pedido || evento.target !== formulario || document.getElementById('studentDialog').classList.contains('open')) return; // recusado: nada foi salvo
    const aluno = pedido.id ? studentById(pedido.id) : state.students.find(s => !pedido.antes.has(s.id));
    if (!aluno || ciclo(aluno) === pedido.meses) return;
    if (mudarMeses(aluno, pedido.meses)) {
      if (currentScreen === 'dashboard') renderDashboard();
      if (currentProfileStudentId === aluno.id) renderStudentProfile();
    }
  });
  const abrirEdicao = window.openEditStudent;
  window.openEditStudent = function (sid) { const r = abrirEdicao.apply(this, arguments); if (campo) campo.value = String(ciclo(studentById(sid))); return r; };

  const perfilOriginal = window.renderStudentProfile;
  window.renderStudentProfile = function () {
    const r = perfilOriginal.apply(this, arguments), aluno = currentProfileStudent(), raiz = document.getElementById('profileContactData');
    if (!aluno || !raiz) return r;
    const s = situacao(aluno), texto = !s ? 'Sem lembrete' : 'A cada ' + tempo(s.meses) + (!s.ficha ? ' · sem ficha ativa' : s.devido ? ' · trocar agora' : ' · próximo em ' + fmtDate(s.proximo));
    raiz.insertAdjacentHTML('beforeend', '<div class="profile-contact-row" id="profileWorkoutSwap"><div><b>Troca de treino</b><span>' + hesc(texto) + '</span></div><button class="btn ghost" type="button" onclick="editCurrentProfileStudent()">' + (s ? 'Alterar lembrete' : 'Criar lembrete') + '</button></div>');
    return r;
  };
  const painelOriginal = window.renderDashboard;
  window.renderDashboard = function () { const r = painelOriginal.apply(this, arguments); try { desenharPainel(); } catch (e) { console.warn('Lembrete de troca de treino', e); } return r; };
  window.APTrocaTreino = Object.freeze({somarMeses, situacao, mensagem, haQuanto, PADRAO});
  if (currentScreen === 'dashboard') { try { desenharPainel(); } catch (_) {} }
  // Os prazos vão ao abrir (depois da partida, para não pesar) e ao sair do app, quando as mudanças já estão salvas.
  setTimeout(() => { mandarPrazos(); abrirPeloAviso(); }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) mandarPrazos(); else { abrirPeloAviso(); desenharAviso(); } });
  window.addEventListener('ap-swap-open', abrirPeloAviso);
})();
