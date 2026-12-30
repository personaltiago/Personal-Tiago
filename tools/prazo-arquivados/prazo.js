
// Prazo de um mês dos arquivados (pedido do Tiago, 30/12/2026). Mostra quem passou de um mês arquivado e ainda tem avaliação ou foto guardada.
// Ele confere e confirma aluno por aluno: nada é apagado sozinho. Apaga só a ficha de avaliações (medidas e fotos). Cadastro, foto de perfil,
// treinos, agenda e pagamentos ficam. O prazo sai sempre de archivedAt, na hora: reativar o aluno cancela, e arquivar de novo recomeça.
// O que é apagado leva a marca de excluído do app (ap-exclusoes-marcas): não volta por outro aparelho nem por backup antigo.
(function () {
  'use strict';
  if (window.APPrazoArquivados) return;
  const JANELA = 'apPrazoJanela', BASE = 'https://firestore.googleapis.com/v1/projects/agenda-personal-bdb58/databases/(default)/documents';
  let fichas = null, lidoEm = 0, leitura = Promise.resolve(), lendo = 0, apagando = false; // fichas: aluno arquivado -> o que há guardado
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  // Um mês no calendário, até o último dia do mês (31/01 vai até 28/02). O último dia ainda está no prazo.
  function prazo(aluno, hoje = iso(new Date())) {
    if (aluno?.archived !== true) return null;
    const quando = new Date(aluno.archivedAt || NaN); if (!Number.isFinite(quando.getTime())) return {inicio: '', fim: '', vencido: true};
    const inicio = iso(quando), fim = window.APTrocaTreino.somarMeses(inicio, 1);
    return {inicio, fim, vencido: hoje > fim};
  }
  // Fichas de avaliação deste aluno: as ligadas a ele ou, sem ligação, a única com o mesmo nome e telefone (a regra do próprio app).
  function fichasDo(clientes, aluno) {
    const ligadas = clientes.filter(c => c && c.agendaStudentId === aluno.id); if (ligadas.length) return ligadas;
    const unica = linkedEvaluationClient(clientes, aluno); return unica ? [unica] : [];
  }
  function resumir(clientes, aluno) {
    const dele = fichasDo(clientes, aluno), avaliacoes = dele.flatMap(c => Array.isArray(c.assessments) ? c.assessments : []).filter(Boolean);
    const fotos = avaliacoes.reduce((n, a) => n + [...(a.photos || []), ...(a.unassignedPhotos || [])].filter(Boolean).length, 0);
    const soltas = clientes.filter(c => c && !c.agendaStudentId && !dele.includes(c) && studentNameKey(c.name) === studentNameKey(aluno.name)).length;
    return {ids: dele.map(c => c.id), avaliacoes: avaliacoes.length, marcas: avaliacoes.map(a => a.id), fotos, ultima: avaliacoes.map(a => String(a.date || '')).filter(validWorkoutDate).sort().at(-1) || '', soltas};
  }
  // Uma leitura por vez; quem pede no meio espera e lê de novo, para nunca mostrar o que acabou de ser apagado.
  const ler = () => { lendo++; return leitura = leitura.then(lerAgora).finally(() => { lendo--; }); };
  async function lerAgora() {
    try {
      const clientes = (await readEvaluationWorkspace())?.clients || [];
      fichas = new Map(state.students.filter(s => s.archived === true).map(s => [s.id, resumir(clientes, s)])); lidoEm = Date.now();
    } catch (e) { console.warn('Prazo dos arquivados', e); }
    desenhar();
  }
  const temAlgo = f => !!f && (f.ids.length > 0 || f.soltas > 0);
  function situacao() {
    const hoje = iso(new Date()), todos = state.students.map(aluno => ({aluno, p: prazo(aluno, hoje), f: fichas?.get(aluno.id)})).filter(x => x.p && temAlgo(x.f));
    const porFim = (a, b) => a.p.fim < b.p.fim ? -1 : a.p.fim > b.p.fim ? 1 : 0;
    return {vencidos: todos.filter(x => x.p.vencido).sort(porFim), proximo: todos.filter(x => !x.p.vencido && x.f.ids.length).sort(porFim)[0]};
  }
  const guardado = f => [f.avaliacoes ? plural(f.avaliacoes, 'avaliação', 'avaliações') : 'Ficha de avaliação sem medidas', f.fotos ? plural(f.fotos, 'foto', 'fotos') : ''].filter(Boolean).join(' e ');

  function desenharArquivados() {
    const lista = document.getElementById('studentList'); if (!lista) return;
    let painel = document.getElementById('apPrazo'); const {vencidos, proximo} = situacao();
    if (!studentsArchiveView || studentsToolsView || !vencidos.length && !proximo) { painel?.remove(); return; }
    if (!painel) { painel = document.createElement('section'); painel.id = 'apPrazo'; painel.className = 'ap-prazo'; painel.setAttribute('aria-labelledby', 'apPrazoTitulo'); lista.before(painel); }
    const html = '<h3 id="apPrazoTitulo">Fotos e avaliações</h3>' + (vencidos.length ? '<p>' + (vencidos.length === 1 ? 'Este aluno passou' : 'Estes alunos passaram') + ' de um mês em Arquivados. Confira e apague.</p>' : '') +
      vencidos.map(({aluno, p, f}) => '<div class="ap-prazo-linha" data-prazo-aluno="' + hesc(aluno.id) + '"><div><strong>' + hesc(aluno.name || 'Aluno') + '</strong><span>' +
        (p.fim ? 'Prazo até ' + fmtDate(p.fim) : 'Sem a data em que foi arquivado') + '</span><span>' + (f.ids.length ? guardado(f) : 'Ficha com o mesmo nome, sem ligação com o aluno') + '</span></div>' +
        '<button type="button" class="btn' + (f.ids.length ? ' soft-danger' : '') + '" data-prazo="' + (f.ids.length ? 'apagar' : 'conferir') + '" aria-label="' + (f.ids.length ? 'Apagar fotos e avaliações de ' : 'Conferir avaliações de ') + hesc(aluno.name || 'Aluno') + '">' + (f.ids.length ? 'Apagar' : 'Conferir') + '</button></div>').join('') +
      (proximo ? '<p class="ap-prazo-proximo">' + (vencidos.length ? 'Próximo: ' : 'Ninguém passou do prazo. O próximo é ') + hesc(proximo.aluno.name || 'Aluno') + ', depois de ' + fmtDate(proximo.p.fim) + '.</p>' : '');
    if (painel.__html !== html) { painel.innerHTML = html; painel.__html = html; }
  }
  function desenharPainel() {
    const hoje = document.querySelector('#screen-dashboard .home-today'); if (!hoje) return;
    let cartao = document.getElementById('apPrazoPainel'); const n = situacao().vencidos.length;
    if (!n) { cartao?.remove(); return; }
    if (!cartao) { cartao = document.createElement('section'); cartao.id = 'apPrazoPainel'; cartao.className = 'home-card home-card-wide ap-prazo-painel'; cartao.setAttribute('aria-label', 'Prazo dos arquivados'); (document.getElementById('apTrocaTreino') || hoje).after(cartao); }
    cartao.innerHTML = '<div><strong>' + plural(n, 'aluno arquivado', 'alunos arquivados') + ' há mais de um mês</strong><span>Ainda ' + (n === 1 ? 'tem' : 'têm') + ' fotos ou avaliações guardadas.</span></div><button type="button" class="btn" data-prazo="ver">Conferir</button>';
  }
  function desenhar() { try { desenharArquivados(); desenharPainel(); } catch (e) { console.warn('Prazo dos arquivados', e); } }
  // A leitura das avaliações pode ser pesada: só com alguém arquivado, e no máximo a cada 20 s em Arquivados e a cada 5 min no Painel.
  function conferir() {
    desenhar(); if (document.hidden || apagando || lendo || !state.students.some(s => s.archived === true)) return;
    const limite = currentScreen === 'students' && studentsArchiveView ? 2e4 : currentScreen === 'dashboard' ? 3e5 : Infinity;
    if (Date.now() - lidoEm > limite) ler();
  }

  const contas = () => { try { return window.parent.APaccounts || window.APaccounts || null; } catch (_) { return window.APaccounts || null; } };
  const professor = () => { try { return contas()?.teacherUid?.() || ''; } catch (_) { return ''; } };
  async function servidor() {
    const usuario = (await contas().registrationSdk())?.auth?.currentUser; if (!usuario) throw Error('Entre na conta do professor para apagar.');
    return window.APStudentDeletion.restAdapter({base: BASE, token: () => usuario.getIdToken(false)});
  }
  // A conta e este aparelho iguais: sem isso, o aluno poderia ter sido reativado em outro aparelho.
  async function sincronizado(db, uid) {
    const parada = async () => { for (let i = 0; i < 150 && window.APTeacherSync.status().busy; i++) await new Promise(r => setTimeout(r, 300)); }; // a sincronização automática pode estar no meio
    await parada(); await window.APTeacherSync.sync(); await parada(); const s = window.APTeacherSync.status(), atual = await db.get('professor/' + uid + '/agenda/atual');
    return !s.busy && !s.conflicts && !!atual?.revision && atual.revision === s.revision ? atual : null;
  }
  async function apagarNoAparelho(ids) {
    const fora = v => ({...v, clients: v.clients.filter(c => !ids.includes(c?.id))});
    const db = await openExistingEvaluationDb();
    if (db) try {
      await new Promise((certo, erro) => {
        const t = db.transaction('records', 'readwrite'), r = t.objectStore('records'), q = r.get('workspace');
        q.onsuccess = () => { if (Array.isArray(q.result?.clients)) r.put(fora(q.result), 'workspace'); };
        t.oncomplete = certo; t.onerror = t.onabort = () => erro(Error('Não foi possível apagar neste aparelho. Nada foi apagado.'));
      });
    } finally { db.close(); }
    const antiga = localStorage.getItem(EVALUATION_DB_KEY); // cópia antiga, de quando as avaliações ficavam fora do banco
    if (antiga) { const v = JSON.parse(antiga); if (Array.isArray(v?.clients)) localStorage.setItem(EVALUATION_DB_KEY, JSON.stringify(fora(v))); }
    if ((await readEvaluationWorkspace()).clients.some(c => ids.includes(c?.id))) throw Error('A ficha de avaliação continua neste aparelho. Tente de novo.');
  }
  // A conta guarda a cópia atual e a anterior. A anterior ainda teria as fotos até a próxima mudança na agenda: sai agora.
  async function limparConta(db, uid, marcas, ids) {
    const atual = await sincronizado(db, uid); if (!atual) return false;
    const conta = await window.APStudentDeletion.readCurrentSnapshot(db, uid);
    if (!conta || (conta.snapshot?.assessments?.clients || []).some(c => ids.includes(c?.id) || (c?.assessments || []).some(a => marcas.includes(a?.id)))) return false;
    if (atual.anterior && atual.anterior !== conta.revision) {
      const velha = 'professor/' + uid + '/revisoes/' + atual.anterior;
      for (const parte of await db.list(velha + '/partes')) await db.delete(velha + '/partes/' + parte);
      await db.delete(velha);
    }
    return true;
  }
  async function apagar(sid, avisar = () => {}) {
    if (apagando) throw Error('Aguarde a limpeza que já está em andamento.'); apagando = true;
    try {
      const pode = () => { const s = studentById(sid); if (!prazo(s)?.vencido) throw Error('Este aluno não está mais fora do prazo. Nada foi apagado.'); return s; };
      let aluno = pode(); const uid = professor(); let db = null;
      if (globalThis.APBackupRestoring === true) throw Error('Há um backup sendo restaurado. Tente de novo depois. Nada foi apagado.');
      if (!uid && aluno.firebaseUid) throw Error('Entre na conta do professor para apagar. Nada foi apagado.');
      if (uid) {
        if (!navigator.onLine) throw Error('Sem internet. Conecte e tente de novo. Nada foi apagado.');
        avisar('Conferindo com a sua conta…');
        let igual = null; try { db = await servidor(); igual = await sincronizado(db, uid); } catch (_) {}
        if (!igual) throw Error('Não deu para conferir com a sua conta. Abra Mais, Sincronizar, e tente de novo. Nada foi apagado.');
        aluno = pode();
      }
      const f = resumir((await readEvaluationWorkspace()).clients, aluno); if (!f.ids.length) throw Error('Não há mais ficha de avaliação deste aluno.');
      avisar('Apagando…'); await apagarNoAparelho(f.ids);
      const marcas = window.APExclusoes.marcar({assessments: f.marcas}); window.APExclusoes.confirmar(marcas);
      commitWorkoutChange({deletedMarks: marcas}, 'Fotos e avaliações apagadas, um mês em Arquivados · ' + aluno.name, false);
      let conta = !uid; if (uid) { avisar('Conferindo a cópia da conta…'); try { conta = await limparConta(db, uid, f.marcas, f.ids); } catch (_) {} }
      return {avaliacoes: f.avaliacoes, fotos: f.fotos, conta};
    } finally { apagando = false; await ler(); }
  }

  function abrir(sid) {
    const aluno = studentById(sid), p = prazo(aluno), f = fichas?.get(sid); if (!p?.vencido || !f?.ids.length || apagando) return;
    let j = document.getElementById(JANELA);
    if (!j) {
      j = document.createElement('div'); j.id = JANELA; j.className = 'dialog';
      j.setAttribute('role', 'dialog'); j.setAttribute('aria-modal', 'true'); j.setAttribute('aria-labelledby', JANELA + 'Titulo');
      j.innerHTML = '<div class="sheet"><div class="sheet-head"><h3 id="' + JANELA + 'Titulo">Apagar fotos e avaliações</h3><button class="close" type="button" data-prazo-fechar aria-label="Fechar">×</button></div><div data-prazo-corpo></div>' +
        '<label class="ap-prazo-certeza" data-prazo-certeza><input type="checkbox"><span>Confirmo: arquivado há mais de um mês.</span></label><p class="ap-prazo-status" role="status" aria-live="polite"></p>' +
        '<div class="ap-prazo-acoes"><button class="btn" type="button" data-prazo-fechar></button><button class="btn danger" type="button" data-prazo-sim>Apagar</button></div></div>';
      document.body.append(j);
      j.querySelectorAll('[data-prazo-fechar]').forEach(b => { b.onclick = () => { if (!apagando) closeDialog(JANELA); }; });
      j.querySelector('input').onchange = e => { j.querySelector('[data-prazo-sim]').disabled = !e.target.checked; };
      j.querySelector('[data-prazo-sim]').onclick = () => confirmar(j);
    }
    const itens = lista => '<ul>' + lista.filter(Boolean).map(t => '<li>' + t + '</li>').join('') + '</ul>';
    j.dataset.aluno = sid; j.classList.remove('feito');
    j.querySelector('[data-prazo-corpo]').innerHTML = '<p class="ap-prazo-nome"><strong>' + hesc(aluno.name || 'Aluno') + '</strong><span>' + (p.fim ? 'Arquivado em ' + fmtDate(p.inicio) + '. O prazo foi até ' + fmtDate(p.fim) + '.' : 'O app não tem a data em que ele foi arquivado.') + '</span></p>' +
      '<h4>Será apagado</h4>' + itens([f.avaliacoes ? plural(f.avaliacoes, 'avaliação física', 'avaliações físicas') + (f.ultima ? (f.avaliacoes > 1 ? ', a última de ' : ', de ') + fmtDate(f.ultima) : '') : 'Ficha de avaliação, sem medidas', f.fotos ? plural(f.fotos, 'foto de avaliação', 'fotos de avaliação') : '', 'Observação da ficha de avaliação']) +
      '<h4>Continua guardado</h4>' + itens(['Cadastro e foto de perfil', 'Treinos, cargas e agenda', 'Pagamentos e comprovantes']) +
      (f.soltas ? '<p class="ap-prazo-nota">Há outra ficha com este nome, sem ligação com o aluno. Ela não será apagada; confira em Avaliações.</p>' : '') +
      '<p class="ap-prazo-nota"><b>Não tem volta. </b>Backups que você já baixou e fotos na galeria ou no WhatsApp precisam ser apagados por você.</p>';
    const certeza = j.querySelector('[data-prazo-certeza]'); certeza.hidden = !!p.fim; certeza.querySelector('input').checked = false;
    j.querySelector('[data-prazo-sim]').disabled = !p.fim; j.querySelector('.ap-prazo-acoes [data-prazo-fechar]').textContent = 'Cancelar'; dizer(j, '');
    openDialog(JANELA);
  }
  function dizer(j, texto, tipo = '') { const s = j.querySelector('.ap-prazo-status'); s.textContent = texto; s.dataset.tipo = tipo; }
  async function confirmar(j) {
    const botoes = j.querySelectorAll('button'); botoes.forEach(b => { b.disabled = true; });
    try {
      const r = await apagar(j.dataset.aluno, t => dizer(j, t));
      j.classList.add('feito'); j.querySelector('.ap-prazo-acoes [data-prazo-fechar]').textContent = 'Fechar';
      dizer(j, r.conta ? 'Apagado e conferido.' : 'Apagado neste aparelho. A cópia da sua conta sai sozinha nas próximas sincronizações.', 'certo');
    } catch (e) { dizer(j, e?.message || 'Não foi possível apagar agora.', 'erro'); }
    finally { botoes.forEach(b => { b.disabled = false; }); }
  }
  document.addEventListener('click', evento => {
    const botao = evento.target.closest?.('#apPrazo [data-prazo], #apPrazoPainel [data-prazo]'); if (!botao) return;
    if (botao.dataset.prazo === 'ver') showScreen('students-archived'); else if (botao.dataset.prazo === 'conferir') openEvaluationDashboard();
    else abrir(botao.closest('[data-prazo-aluno]').dataset.prazoAluno);
  });
  for (const tela of ['renderStudents', 'renderDashboard']) { const original = window[tela]; window[tela] = function () { const r = original.apply(this, arguments); try { if (lidoEm || tela === 'renderStudents') conferir(); } catch (e) { console.warn('Prazo dos arquivados', e); } return r; }; }
  window.APPrazoArquivados = Object.freeze({prazo, apagar, ler});
  setTimeout(() => { if (!lidoEm && !document.hidden && state.students.some(s => prazo(s)?.vencido)) ler(); }, 5000); // depois da partida, para não pesar
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(conferir, 1500); });
})();
