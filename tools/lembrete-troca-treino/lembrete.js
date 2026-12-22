// Lembrete de troca de treino (pedido do Tiago, 22/12/2026). Só no app do professor: a cada 1, 2 ou 3 meses da data de início da
// ficha atual, o Painel mostra o aluno e abre o WhatsApp dele com a mensagem pronta. Quem envia é o professor.
// Grava só: aluno.workoutSwapMonths, aluno.workoutSwapAck ("Já falei") e trainerProfile.workoutSwapMessage. Nada disso vai para o aluno.
(function () {
  'use strict';
  if (window.APTrocaTreino) return;
  const LIMITE = 600, VISIVEIS = 3;
  const PADRAO = 'Oi, {nome}! Tudo bem? Já faz {tempo} que você está com o mesmo treino. Quer que eu monte um treino novo para você?';
  let mostrarTodos = false, envio = null;

  function somarMeses(data, meses) {
    const [a, m, d] = data.split('-').map(Number), alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate(); // 31/01 + 1 mês = 28/02
    alvo.setUTCDate(Math.min(d, ultimo));
    return alvo.toISOString().slice(0, 10);
  }
  function mesesCompletos(inicio, hoje) { let n = 0; while (n < 1200 && somarMeses(inicio, n + 1) <= hoje) n++; return n; }
  const ciclo = aluno => [1, 2, 3].includes(Number(aluno?.workoutSwapMonths)) ? Number(aluno.workoutSwapMonths) : 0;
  const tempo = n => n === 1 ? '1 mês' : n + ' meses';
  // Ficha atual: a não arquivada de início mais recente. Ficha oculta (ainda em preparo) só conta se não houver nenhuma liberada.
  function fichaAtual(sid) {
    const fichas = (state.workoutPlans || []).filter(p => p && p.studentId === sid && !workoutPlanArchived(p) && validWorkoutDate(p.startDate) && p.days?.length);
    const liberadas = fichas.filter(p => p.visibility !== 'hidden');
    return (liberadas.length ? liberadas : fichas).reduce((a, b) => !a || b.startDate > a.startDate ? b : a, null);
  }
  function situacao(aluno, hoje = iso(new Date())) {
    const meses = ciclo(aluno); if (!meses) return null;
    const ficha = fichaAtual(aluno.id); if (!ficha) return {meses, ficha: null, devido: false};
    const inicio = ficha.startDate, passados = mesesCompletos(inicio, hoje), voltas = Math.floor(passados / meses);
    const ultimo = somarMeses(inicio, voltas * meses), proximo = somarMeses(inicio, (voltas + 1) * meses), ja = aluno.workoutSwapAck;
    return {meses, ficha, inicio, passados, ultimo, proximo, devido: voltas > 0 && !(ja?.start === inicio && ja.until >= ultimo)};
  }
  function devidos() {
    const hoje = iso(new Date());
    return state.students.filter(s => s.archived !== true && !s.workoutInactive).map(aluno => ({aluno, s: situacao(aluno, hoje)}))
      .filter(x => x.s?.devido).sort((a, b) => a.s.inicio.localeCompare(b.s.inicio) || String(a.aluno.name).localeCompare(String(b.aluno.name), 'pt-BR'));
  }
  const modelo = () => String(state.trainerProfile?.workoutSwapMessage || '').trim() || PADRAO;
  function mensagem(aluno, s) {
    const valores = {nome: String(aluno.name || '').trim().split(/\s+/)[0], tempo: tempo(s.passados)};
    return modelo().replace(/\{(nome|tempo)\}/g, (_, campo) => valores[campo]);
  }
  function gravarAluno(sid, campos, texto) {
    return commitWorkoutChange({students: state.students.map(s => s.id === sid ? {...s, ...campos} : s)}, texto);
  }

  function chamar(sid) {
    const aluno = studentById(sid), s = aluno && situacao(aluno); if (!s?.ficha) return;
    if (!String(aluno.phone || '').trim()) { openStudentProfile(sid); openStudentPhoneEditor(); return; }
    const texto = mensagem(aluno, s);
    try { if (window.Android && Android.openWhatsAppMessage) { Android.openWhatsAppMessage(aluno.phone, texto); return; } } catch (_) {}
    let numero = aluno.phone.replace(/\D/g, ''); if (numero.length === 10 || numero.length === 11) numero = '55' + numero;
    window.open('https://wa.me/' + numero + '?text=' + encodeURIComponent(texto), '_blank');
  }
  function jaFalei(sid) {
    const aluno = studentById(sid), s = aluno && situacao(aluno); if (!s?.devido) return;
    if (!confirm('Já falou com ' + aluno.name + '?\n\nO lembrete sai do Painel e volta em ' + fmtDate(s.proximo) + ', se o treino continuar o mesmo.')) return;
    if (gravarAluno(sid, {workoutSwapAck: {start: s.inicio, until: s.ultimo}}, 'Troca de treino conversada · ' + aluno.name)) renderDashboard();
  }

  function desenharPainel() {
    const grade = document.querySelector('#screen-dashboard .home-grid'); if (!grade) return;
    let cartao = document.getElementById('apTrocaTreino'); const lista = devidos();
    if (!lista.length) { cartao?.remove(); mostrarTodos = false; return; }
    if (!cartao) {
      cartao = document.createElement('section'); cartao.id = 'apTrocaTreino'; cartao.className = 'home-card home-card-wide ap-troca';
      cartao.setAttribute('aria-labelledby', 'apTrocaTitulo');
      const hoje = grade.querySelector('.home-today'); if (hoje) hoje.after(cartao); else grade.prepend(cartao);
    }
    const linhas = mostrarTodos ? lista : lista.slice(0, VISIVEIS);
    cartao.innerHTML = '<div class="ap-troca-topo"><h3 id="apTrocaTitulo">Trocar treino</h3><button type="button" data-troca="mensagem">Editar mensagem</button></div>' +
      linhas.map(({aluno, s}) => '<div class="ap-troca-linha" data-troca-aluno="' + hesc(aluno.id) + '"><button type="button" class="ap-troca-nome" data-troca="ficha"><strong>' + hesc(aluno.name || 'Aluno') +
        '</strong><span>Mesmo treino há ' + tempo(s.passados) + ', desde ' + fmtDate(s.inicio) + '</span></button><div class="ap-troca-acoes"><button type="button" class="btn primary" data-troca="chamar">' +
        (String(aluno.phone || '').trim() ? 'Chamar no WhatsApp' : 'Cadastrar WhatsApp') + '</button><button type="button" class="btn" data-troca="falei">Já falei</button></div></div>').join('') +
      (lista.length > linhas.length ? '<button type="button" class="ap-troca-mais" data-troca="todos">Ver mais ' + (lista.length - linhas.length) + '</button>' : '');
  }
  document.addEventListener('click', evento => {
    const botao = evento.target.closest?.('#apTrocaTreino [data-troca]'); if (!botao) return;
    const sid = botao.closest('[data-troca-aluno]')?.dataset.trocaAluno, acao = botao.dataset.troca;
    if (acao === 'chamar') chamar(sid); else if (acao === 'falei') jaFalei(sid); else if (acao === 'ficha') openWorkoutStudent(sid);
    else if (acao === 'mensagem') abrirMensagem(); else { mostrarTodos = true; desenharPainel(); }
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
    '<div class="form-separator">TROCA DE TREINO</div><label class="field full"><span>Lembrar de trocar o treino</span><select id="studentWorkoutSwap"><option value="0">Não lembrar</option>' +
    '<option value="1">A cada 1 mês</option><option value="2">A cada 2 meses</option><option value="3">A cada 3 meses</option></select></label>' +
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
    if (gravarAluno(aluno.id, {workoutSwapMonths: pedido.meses, workoutSwapAck: null}, 'Lembrete de troca de treino ' + (pedido.meses ? 'a cada ' + tempo(pedido.meses) : 'desligado') + ' · ' + aluno.name)) {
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
  window.APTrocaTreino = Object.freeze({somarMeses, situacao, mensagem, PADRAO});
  if (currentScreen === 'dashboard') { try { desenharPainel(); } catch (_) {} }
})();
