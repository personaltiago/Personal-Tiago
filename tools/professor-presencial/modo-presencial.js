// Protótipo "Professor presencial" (etapa 2, pedido do Tiago em 21/12/2026: "Pode montar o protótipo do app do professor").
// A mesma página do professor (professor.html da referência 1.12.394), aberta no navegador só para dar o treino dos alunos
// presenciais. SÓ PROTÓTIPO: não é assinado, não é publicado, não entra no APK e não fala com o Firebase.
//
// O que este trecho faz (entra no começo do <head>, antes de qualquer outro script da página):
//  0. Página publicada (montar-site.cjs define __AP_PRESENCIAL_SITE): ligada à conta do professor por conta-presencial.js. Os dados
//     ficam no navegador, só neste endereço, para o treino não se perder se o celular fechar a página bloqueada.
//  1. Sem a versão de teste, nada é gravado. Toda escrita no localStorage fica só na memória da aba e some ao recarregar. A agenda é lida do que já está
//     no aparelho (no protótipo, dados fictícios postos pelo teste); no produto, viria da cópia da conta na nuvem.
//  2. Só a tela de treinos, só alunos presenciais. Navegação, cadastros, financeiro, agenda e Mais ficam escondidos.
//  3. A ficha não é alterada: os botões de montar a ficha (criar, editar, reordenar, + exercício, técnica, importar, excluir)
//     somem e as funções deles respondem com um aviso, mesmo se chamadas por outro caminho.
//  4. Fica leve: as telas escondidas (painel, hoje, semana, alunos, financeiro, reposições, histórico, horários) deixam de ser
//     redesenhadas a cada volta ao app. A publicação das fichas dos alunos online e os alarmes do Android não rodam no navegador
//     (a página não tem a conta do professor nem a ponte do Android), então não precisam ser desligados aqui.
// Executar o treino (iniciar, marcar séries, cargas, descanso, dupla, observações, finalizar) continua igual, só na memória.
(function (global) {
  'use strict';
  if (global.__AP_PRESENCIAL) return;
  const doc = global.document;
  global.__AP_PRESENCIAL = {versao: 'prototipo-1', bloqueados: 0, escritasNaMemoria: 0};
  doc.documentElement.setAttribute('data-ap-presencial', '1');

  // ---------- 0. Página publicada: só vale agenda recebida da conta ----------
  // Sem a marca de "recebido", o que houver aqui são os alunos de exemplo da versão anterior: são apagados antes de o app ler, para
  // nunca chegarem à conta. Marca sem agenda (armazenamento limpo pelo sistema): a marca também cai e tudo é recebido de novo.
  const SITE = global.__AP_PRESENCIAL_SITE || null, DB = 'agendaPersonalTL_v1', RECEBIDO = 'apPresencialRecebido_v1';
  if (SITE) {
    try {
      const l = global.localStorage; let valida = false;
      try { valida = Array.isArray(JSON.parse(l.getItem(DB)).students); } catch (_) {}
      if (l.getItem(RECEBIDO) !== '1' || !valida) { l.removeItem(DB); l.removeItem(RECEBIDO); }
    } catch (_) {}
  }

  // ---------- 1. localStorage só na memória ----------
  const S = global.Storage && global.Storage.prototype;
  let ls = null;
  try { ls = global.localStorage; } catch (_) {}
  if (S && ls && !SITE) {
    const memoria = new Map(), apagadas = new Set(), get = S.getItem, set = S.setItem, rem = S.removeItem, clear = S.clear, key = S.key;
    const deLocal = alvo => alvo === ls;
    S.getItem = function (k) {
      if (!deLocal(this)) return get.call(this, k);
      k = String(k);
      if (memoria.has(k)) return memoria.get(k);
      return apagadas.has(k) ? null : get.call(this, k);
    };
    S.setItem = function (k, v) {
      if (!deLocal(this)) return set.call(this, k, v);
      k = String(k); memoria.set(k, String(v)); apagadas.delete(k); global.__AP_PRESENCIAL.escritasNaMemoria++;
    };
    S.removeItem = function (k) {
      if (!deLocal(this)) return rem.call(this, k);
      k = String(k); memoria.delete(k); apagadas.add(k);
    };
    S.clear = function () {
      if (!deLocal(this)) return clear.call(this);
      memoria.clear();
      for (let i = 0; i < ls.length; i++) apagadas.add(key.call(ls, i));
    };
  }

  // ---------- 2 e 3. Aparência: só o que serve ao treino presencial ----------
  const css = doc.createElement('style');
  css.id = 'ap-modo-presencial-estilo';
  css.textContent = [
    // Navegação e atalhos de outras áreas.
    '[data-ap-presencial] .bottom-navigation,[data-ap-presencial] #panelReturnBar,[data-ap-presencial] .more-header-back,',
    '[data-ap-presencial] .header-notifications{display:none!important}',
    SITE ? '' : '[data-ap-presencial] #headerProfileButton{pointer-events:none}',
    // O título recebe o foco por código ao abrir a tela; o contorno branco não indica nada ali.
    '[data-ap-presencial] #screen-workouts h2:focus{outline:none}',
    // Sem a barra de navegação embaixo, as janelas não precisam reservar o espaço dela.
    '[data-ap-presencial] body .dialog{padding-bottom:0}[data-ap-presencial] body .dialog>.sheet{max-height:calc(100dvh - 16px)!important}',
    '[data-ap-presencial] body #workoutStudentDialog>.sheet{max-height:calc(100dvh - var(--workout-sheet-top,80px))!important}',
    '[data-ap-presencial] #colorPanelScroll>#colorCustomPanel{margin-bottom:24px}[data-ap-presencial] #colorPanelScroll>#colorPresetPanel{margin-bottom:24px}',
    // (:is com id só para vencer a regra do aplicativo, que também usa id)
    '[data-ap-presencial] body :is(#ap#ap,.dialog)>.sheet{padding-bottom:calc(20px + env(safe-area-inset-bottom))!important}',
    '[data-ap-presencial] body #colorPanelDialog#colorPanelDialog#colorPanelDialog>.sheet{padding-bottom:env(safe-area-inset-bottom)!important}',
    // Cartão do aluno na largura toda: WhatsApp fica no aplicativo.
    '[data-ap-presencial] .workout-roster-row{grid-template-columns:minmax(0,1fr)!important}',
    '[data-ap-presencial] .workout-roster-row>.iconbtn{display:none!important}',
    // Tela de treinos: sem cadastro, importação, cópia, contadores gerais e filtro de tipo (fica preso em Presencial).
    '[data-ap-presencial] #screen-workouts .workout-summary,[data-ap-presencial] #screen-workouts .workout-actions,',
    '[data-ap-presencial] #apCopyFull,[data-ap-presencial] #apCopyBanner,[data-ap-presencial] #workoutStudentCount,',
    '[data-ap-presencial] #screen-workouts .field:has(#workoutTypeFilter){display:none!important}',
    // Quem não pagou, em Inativos: o motivo na cor de atraso do APK e o cadeado dele no lugar da seta.
    '[data-ap-presencial] .ap-pres-pendente .copy>small:first-of-type{color:var(--ac-danger,var(--red,#ff7d92))}[data-ap-presencial] .ap-pres-pendente .student-avatar{opacity:.55}',
    '[data-ap-presencial] .ap-pres-pendente .arrow{flex:none;color:var(--ac-muted,var(--muted,#b8afc0))}[data-ap-presencial] .ap-pres-pendente .arrow svg{display:block;width:22px;height:22px}',
    // Ficha do aluno: sem montagem da ficha.
    '[data-ap-presencial] [onclick^="openWorkoutStudentOptions"],[data-ap-presencial] [onclick^="openWorkoutDayEditor"],',
    '[data-ap-presencial] #workoutStudentContent .workout-sheet-actions,[data-ap-presencial] [data-ap-presencial-oculto],',
    '[data-ap-presencial] details:has(> * [onclick^="openWorkoutDayMenuEditor"]),',
    '[data-ap-presencial] details:has([onclick^="openWorkoutPlanEditor"]),',
    // Treino do dia: sem reordenar, + exercício, editar exercício e técnica.
    '[data-ap-presencial] [onclick^="toggleWorkoutExerciseOrdering"],[data-ap-presencial] [onclick="openWorkoutExerciseEditor()"],',
    '[data-ap-presencial] .exercise-edit,[data-ap-presencial] [onclick^="openWorkoutTechniquesForExercise"]{display:none!important}',
    // Faixa do protótipo (só fora da página publicada).
    '.ap-presencial-faixa{margin:0 0 10px;padding:9px 14px;border-radius:12px;',
    'background:var(--panel2,#1b1325);border:1px solid var(--line,#3a2a4d);font-size:calc(.8125rem * var(--ap-ts,1));line-height:1.45}',
    '.ap-presencial-faixa strong{display:block;font-size:calc(.875rem * var(--ap-ts,1))}',
    // Situação da conta, abaixo do título.
    '.ap-pres-situacao{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0;padding:0;border:0;background:none;color:var(--ac-muted,var(--muted,#b8afc0));font:inherit;font-size:calc(.875rem * var(--ap-ts,1));text-align:left}',
    '.ap-pres-situacao i{flex:none;width:8px;height:8px;border-radius:50%;background:#4fbf86}',
    '.ap-pres-situacao[data-ap-situacao=andamento] i{background:var(--ac-accent,#a12cff)}',
    '.ap-pres-situacao[data-ap-situacao=alerta] i,.ap-pres-situacao[data-ap-situacao=conflito] i{background:#e0a33a}',
    '.ap-pres-situacao[data-ap-situacao=conflito]{color:var(--ac-text,#fff)}',
    // Ajustes (botão TL).
    '#apPresAjustes .ap-pres-lista{display:grid;margin:4px 0 0}',
    '#apPresAjustes .ap-pres-toque{display:flex;gap:8px;padding:2px 0 14px;border-bottom:1px solid var(--ac-line,var(--line,#3a2a4d))}#apPresAjustes .ap-pres-toque[hidden],#apPresAjustes .ap-pres-toque [hidden]{display:none}',
    '#apPresAjustes .ap-pres-toque button{flex:1 1 0;min-height:48px;padding:8px 6px;border:1px solid var(--ac-line,var(--line,#3a2a4d));border-radius:12px;background:none;color:var(--ac-text,var(--ink,#fff));font:inherit;font-weight:600;font-size:calc(.875rem * var(--ap-ts,1));text-align:center}',
    '#apPresAjustes .ap-pres-lista>button{display:block;width:100%;min-height:60px;padding:11px 2px;border:0;border-bottom:1px solid var(--ac-line,var(--line,#3a2a4d));background:none;color:var(--ac-text,var(--ink,#fff));font:inherit;font-weight:600;text-align:left}',
    '#apPresAjustes .ap-pres-lista>button[data-acao=toque][aria-expanded=true]{border-bottom:0}',
    '#apPresAjustes .ap-pres-lista>button:last-child{border-bottom:0}',
    '#apPresAjustes .ap-pres-lista small{display:block;margin-top:3px;font-weight:400;font-size:calc(.8125rem * var(--ap-ts,1));color:var(--ac-muted,var(--muted,#b8afc0))}',
    '#apTeacherSyncDialog [data-copy-appearance]{display:none!important}',
    // Entrada.
    '#apPresPorta{position:fixed;inset:0;z-index:2147483000;overflow:auto;display:grid;place-items:center;padding:24px 20px calc(24px + env(safe-area-inset-bottom));background:var(--ac-bg,#08070c);color:var(--ac-text,#fff)}',
    '#apPresPorta[hidden],#apPresPorta [hidden]{display:none!important}[data-ap-porta] body{overflow:hidden}',
    '#apPresPorta form{width:min(360px,100%);margin:0}#apPresPorta img{display:block;margin:0 0 20px;border-radius:20px}',
    '#apPresPorta h1{margin:0;font-size:1.75rem;line-height:1.2;letter-spacing:-.02em}',
    '#apPresPorta p{margin:8px 0 0;line-height:1.5;color:var(--ac-muted,#b8afc0)}#apPresPorta [data-aviso]{min-height:1.5em;margin:14px 0}#apPresPorta [data-tipo=erro]{color:#ff9b9b}',
    '#apPresPorta label{display:block;margin:18px 0 7px;font-size:.875rem;font-weight:600}',
    '#apPresPorta input{box-sizing:border-box;width:100%;min-height:52px;padding:0 14px;border:1px solid var(--ac-line,#3a2a4d);border-radius:12px;background:var(--ac-surface,#141119);color:inherit;font:inherit;font-size:1rem}',
    '#apPresPorta input:focus-visible{outline:2px solid var(--ac-accent,#a12cff);outline-offset:1px}',
    '.ap-pres-senha{position:relative}.ap-pres-senha input{padding-right:92px!important}.ap-pres-senha button{position:absolute;right:4px;top:4px;min-height:44px;padding:0 12px;border:0;background:none;color:var(--ac-accent,#b45cff);font:inherit;font-size:.875rem;font-weight:600}',
    '.ap-pres-ou{display:flex;align-items:center;gap:14px;margin:10px 0 18px!important;font-size:.875rem}.ap-pres-ou:before,.ap-pres-ou:after{content:"";flex:1;height:1px;background:var(--ac-line,#3a2a4d)}',
    '#apPresPorta .ap-pres-google{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:52px;border:1px solid var(--ac-line,#3a2a4d);border-radius:12px;background:var(--ac-surface,#141119);color:inherit;font:inherit;font-weight:600}#apPresPorta .ap-pres-google:disabled{opacity:.6}',
    // Feedbacks: a entrada do painel do aplicativo, trazida para a lista de alunos.
    '[data-ap-presencial] #screen-workouts #apFeedbackTeacherEntry{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;margin:6px 0 4px;padding:0 18px 0 16px;border:1px solid var(--ac-line,var(--line,#3a2a4d));border-radius:18px;background:var(--ac-surface,var(--panel,#141119));color:var(--ac-text,var(--ink,#fff));font:inherit;font-weight:700;text-align:left}',
    '#screen-workouts #apFeedbackTeacherEntry svg{flex:none;width:24px;height:24px;color:var(--ac-accent,#a12cff)}#screen-workouts #apFeedbackTeacherEntry>span{flex:1;display:flex;align-items:center;justify-content:space-between;gap:12px}',
    '#screen-workouts #apFeedbackTeacherEntry small{font-weight:500;font-size:calc(.8125rem * var(--ap-ts,1));color:var(--ac-muted,var(--muted,#b8afc0))}#screen-workouts #apFeedbackTeacherEntry.has-unread small{padding:4px 10px;border-radius:99px;background:var(--ac-primary-fill,var(--ac-accent,#a12cff));color:var(--ac-on-primary,#fff);font-weight:700}',
    '#screen-workouts #apFeedbackTeacherEntry:after{content:"›";color:var(--ac-accent,#a12cff);font-size:1.5rem;font-weight:400;line-height:1}',
    '[data-ap-presencial] #apFeedbackTeacher [data-feedback-action=profile]{display:none!important}',
    '#apPresPorta .ap-pres-link{display:block;width:100%;min-height:48px;margin-top:6px;border:0;background:none;color:var(--ac-muted,#b8afc0);font:inherit;font-size:.9375rem}'
  ].join('');
  (doc.head || doc.documentElement).appendChild(css);

  // Funções que montam ou mudam a ficha: no modo presencial respondem com aviso.
  const BLOQUEAR = ['openNewStudent', 'chooseWorkoutPdfImport', 'chooseWorkoutPdfImportForStudent', 'openWorkoutStudentOptions',
    'openWorkoutPlanEditor', 'openWorkoutDayEditor', 'openWorkoutDayMenuEditor', 'openWorkoutExerciseEditor',
    'toggleWorkoutExerciseOrdering', 'openWorkoutTechniquesForExercise', 'toggleWorkoutStudentActive'];
  // Telas escondidas: não precisam ser redesenhadas.
  const SEM_DESENHO = ['renderDashboard', 'renderToday', 'renderWeek', 'renderStudents', 'renderFinance', 'renderMakeup',
    'renderHistory', 'renderStudentSelect', 'renderAvailability', 'renderStudentLessons'];
  const AVISO = 'No modo presencial a ficha não é alterada. Monte e edite a ficha no aplicativo do professor.';
  const CADEADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';

  function instalar() {
    for (const nome of BLOQUEAR) {
      if (typeof global[nome] !== 'function') continue;
      global[nome] = function () {
        global.__AP_PRESENCIAL.bloqueados++;
        if (typeof global.toast === 'function') global.toast(AVISO, 5000);
        return false;
      };
    }
    for (const nome of SEM_DESENHO) if (typeof global[nome] === 'function') global[nome] = function () {};

    // Filtro de tipo preso em Presencial.
    const tipo = doc.getElementById('workoutTypeFilter');
    if (tipo) { tipo.value = 'presencial'; tipo.addEventListener('change', () => { tipo.value = 'presencial'; }); }

    // Abre em Ativos: em Todos, quem está em Inativos apareceria na primeira lista.
    const situacao = doc.getElementById('workoutStatusFilter'), busca = doc.getElementById('workoutSearch');
    if (situacao) situacao.value = 'active';
    // Quem não pagou não abre a ficha, por nenhum caminho.
    const motivo = id => { const s = global.studentById?.(id); return s && global.APPresencialConta?.motivo(s) || null; };
    const abrir = global.openWorkoutStudent;
    if (typeof abrir === 'function') global.openWorkoutStudent = function (id) {
      const m = motivo(id); if (!m) return abrir.apply(this, arguments);
      global.toast?.('Treino bloqueado até você ' + m.falta + ' no aplicativo do professor.', 5000); return false;
    };

    // Títulos da tela.
    const tela = doc.getElementById('screen-workouts');
    if (tela) {
      const h2 = tela.querySelector('.module-heading h2'), p = tela.querySelector('.module-heading p'), nota = tela.querySelector(':scope > p.note');
      if (h2) h2.textContent = 'Treino presencial';
      const h3 = tela.querySelector('.section-title h3');
      if (h3) h3.textContent = SITE ? 'Alunos' : 'Alunos presenciais';
      if (SITE) {
        if (nota) nota.hidden = true;
        const b = doc.createElement('button');
        b.type = 'button'; b.className = 'ap-pres-situacao'; b.dataset.apSituacao = 'andamento'; b.setAttribute('aria-live', 'polite');
        b.innerHTML = '<i aria-hidden="true"></i><span>Abrindo…</span>';
        b.addEventListener('click', () => { const c = global.APPresencialConta; if (b.dataset.apSituacao === 'conflito') c?.abrirConflito(); else c?.agora(); });
        if (p) p.replaceWith(b); else h2?.after(b);
        const fb = doc.getElementById('apFeedbackTeacherEntry'); if (fb) (b.closest('.module-heading') || b).after(fb);
        ajustes(tela);
      } else {
        if (p) p.textContent = 'Escolha o aluno e abra o treino do dia.';
        if (nota) nota.textContent = 'Só alunos presenciais. A ficha é montada e editada no aplicativo do professor.';
        const faixa = doc.createElement('div');
        faixa.className = 'ap-presencial-faixa'; faixa.setAttribute('role', 'note');
        faixa.innerHTML = '<strong>Protótipo do modo presencial</strong>Nada é salvo: ao recarregar a página, o treino feito aqui some.';
        tela.insertBefore(faixa, tela.firstChild);
      }
    }
    cores();
    voltar();

    // Aqui todos são presenciais: o cartão não repete isso.
    const desenhar = global.renderWorkouts;
    if (typeof desenhar === 'function') global.renderWorkouts = function () {
      const r = desenhar.apply(this, arguments);
      for (const e of doc.querySelectorAll('#workoutStudentList .copy>small:first-of-type')) e.textContent = e.textContent.replace(/^Presencial · /, '');
      for (const b of doc.querySelectorAll('#workoutStudentList .workout-student-choice')) {
        const m = motivo(b.dataset.studentId); if (!m) continue;
        const linha = b.querySelector('.copy>small'), detalhe = doc.createElement('small');
        b.classList.add('ap-pres-pendente'); linha.textContent = m.titulo; detalhe.textContent = m.detalhe; linha.after(detalhe); b.querySelector('.arrow').innerHTML = CADEADO;
      }
      // O aviso de lista vazia do aplicativo fala do filtro de tipo, que não existe aqui.
      const vazio = doc.querySelector('#workoutStudentList .workout-empty'), nome = !!busca?.value.trim(), qual = situacao?.value;
      if (vazio && /filtro de tipo/.test(vazio.textContent)) vazio.innerHTML = nome ? '<strong>Nenhum aluno encontrado.</strong>' + (qual ? 'Confira o nome ou mude para Todos.' : 'Confira o nome ou o telefone.')
        : '<strong>Nenhum aluno ' + ({active: 'ativo', inactive: 'inativo'}[qual] || 'presencial') + '.</strong>' + (qual === 'active' && state.students.some(s => motivo(s.id)) ? 'Quem não pagou está em Inativos.' : '');
      return r;
    };
    const sub = doc.querySelector('#workoutStudentDialog .sheet p');
    if (sub && /^Gerencie os treinos/.test(sub.textContent.trim())) sub.textContent = 'Escolha o treino de hoje ou veja a evolução.';

    // "Ocultar do aluno" não tem atributo próprio: marca pelo texto, a cada desenho da ficha.
    const marcar = () => {
      for (const b of doc.querySelectorAll('#workoutStudentDialog button:not([data-ap-presencial-oculto])')) {
        if (/^Ocultar do aluno$|^Mostrar ao aluno$/.test(b.textContent.trim())) b.setAttribute('data-ap-presencial-oculto', '');
      }
    };
    const ficha = doc.getElementById('workoutStudentDialog');
    if (ficha && global.MutationObserver) new MutationObserver(marcar).observe(ficha, {childList: true, subtree: true});
    marcar();

    if (typeof global.showScreen === 'function') global.showScreen('workouts');
    if (typeof global.renderWorkouts === 'function') global.renderWorkouts();
  }

  // Botão TL: sincronizar, cores, relatório de desempenho e sair.
  function ajustes(tela) {
    const d = doc.createElement('div');
    d.id = 'apPresAjustes'; d.className = 'dialog';
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'apPresAjustesTitulo'], ['aria-hidden', 'true']]) d.setAttribute(k, v);
    d.innerHTML = '<div class="sheet"><div class="sheet-head"><h3 id="apPresAjustesTitulo">Ajustes</h3><button class="close" type="button" data-fechar aria-label="Fechar ajustes">×</button></div>'
      + '<div class="ap-pres-lista"><button type="button" data-acao="sincronizar">Sincronizar agora<small>Buscar mudanças feitas no aplicativo e enviar os treinos daqui</small></button>'
      + '<button type="button" data-acao="cores">Cores<small>Só deste app. O aplicativo principal não muda</small></button>'
      + '<button type="button" data-acao="toque" aria-expanded="false" aria-controls="apPresToque">Toque do fim da aula<small data-toque-nome></small></button>'
      + '<div id="apPresToque" class="ap-pres-toque" hidden><button type="button" data-toque="ouvir">Ouvir</button><button type="button" data-toque="trocar">Escolher áudio</button><button type="button" data-toque="padrao">Usar o padrão</button><input type="file" accept="audio/*" hidden aria-label="Áudio do fim da aula"></div>'
      + '<button type="button" data-acao="relatorio" aria-expanded="false">Relatório de desempenho<small>Tempos da volta ao app, para conferir travamentos</small></button>'
      + '<button type="button" data-acao="sair">Sair da conta<small>Apaga os alunos deste celular. A conta continua igual</small></button></div></div>';
    doc.body.append(d);
    const fechar = () => global.closeDialog('apPresAjustes');
    d.querySelector('[data-fechar]').onclick = fechar;
    // Toque do fim da aula (descanso-presencial.js): fica só neste celular.
    const caixa = d.querySelector('#apPresToque'), arquivo = caixa.querySelector('input'), botao = k => caixa.querySelector('[data-toque=' + k + ']');
    const mostrar = () => {
      const T = global.APPresencialToque, nome = T?.nome();
      d.querySelector('[data-toque-nome]').textContent = nome || 'Sinal padrão. Escolha o mesmo áudio do aplicativo';
      botao('ouvir').textContent = T?.tocando() ? 'Parar' : 'Ouvir'; botao('trocar').textContent = nome ? 'Trocar áudio' : 'Escolher áudio'; botao('padrao').hidden = !nome;
    };
    caixa.addEventListener('click', async ev => {
      const T = global.APPresencialToque, k = ev.target.closest('[data-toque]')?.dataset.toque; if (!T || !k) return;
      if (k === 'ouvir') { if (T.tocando()) T.parar(); else T.ouvir(mostrar); }
      else T.parar();
      if (k === 'trocar') { arquivo.value = ''; arquivo.click(); }
      if (k === 'padrao') try { await T.usarPadrao(); global.toast?.('Sinal padrão no fim da aula.'); } catch (_) { global.toast?.('Não foi possível mudar o toque agora.'); }
      mostrar();
    });
    arquivo.addEventListener('change', async () => {
      const f = arquivo.files?.[0]; if (!f) return;
      botao('trocar').disabled = true; botao('trocar').textContent = 'Preparando…';
      try { await global.APPresencialToque.escolher(f); global.toast?.('Toque do fim da aula salvo neste celular.'); } catch (e) { global.toast?.(e.message, 5500); }
      botao('trocar').disabled = false; mostrar();
    });
    const abrir = () => { mostrar(); global.openDialog('apPresAjustes'); };
    new MutationObserver(() => { if (!d.classList.contains('open')) global.APPresencialToque?.parar(); }).observe(d, {attributes: true, attributeFilter: ['class']});
    d.addEventListener('click', ev => {
      const b = ev.target.closest('[data-acao]'); if (!b) return;
      if (b.dataset.acao === 'sincronizar') { fechar(); global.APPresencialConta?.agora(); }
      if (b.dataset.acao === 'cores') { fechar(); global.openColorPanel?.(); }
      if (b.dataset.acao === 'sair') { fechar(); global.APPresencialConta?.sair(); }
      if (b.dataset.acao === 'toque') { caixa.hidden = !caixa.hidden; b.setAttribute('aria-expanded', String(!caixa.hidden)); mostrar(); }
      if (b.dataset.acao === 'relatorio') {
        const r = doc.getElementById('apDiagRetorno'); if (!r) return global.toast?.('O relatório ainda não está pronto. Tente de novo em instantes.');
        if (r.parentNode !== b.parentNode) { r.hidden = true; b.after(r); }
        r.hidden = !r.hidden; b.setAttribute('aria-expanded', String(!r.hidden));
      }
    });
    const perfil = doc.getElementById('headerProfileButton');
    if (perfil) { perfil.removeAttribute('onclick'); perfil.onclick = abrir; perfil.setAttribute('aria-label', 'Abrir ajustes'); }
  }

  // Painel de cores: as cores vinham depois de "Acabamento dos ícones" e "Cor dos cartões", fora da tela. Aqui vêm primeiro.
  function cores() {
    const rolagem = doc.getElementById('colorPanelScroll'), prontas = doc.getElementById('colorPresetPanel'), minhas = doc.getElementById('colorCustomPanel');
    if (!rolagem || !prontas || !minhas) return;
    rolagem.prepend(prontas, minhas);
    const grade = doc.getElementById('colorPresetGrid'), modo = prontas.querySelector('.teacher-appearance');
    if (grade && modo) grade.after(modo);
    const aba = global.setColorPanelTab;
    if (typeof aba === 'function') global.setColorPanelTab = function () { const r = aba.apply(this, arguments); rolagem.scrollTop = 0; return r; };
  }

  // Voltar do celular: cada janela aberta é uma entrada do histórico do navegador; voltar fecha a de cima e, na lista, sai do app.
  function voltar() {
    if (typeof global.openDialog !== 'function' || !global.history?.pushState) return;
    // Conta as janelas do aplicativo e as do navegador (<dialog>: feedbacks, imagem, sincronização), que ficam por cima.
    const nativas = () => [...doc.querySelectorAll('dialog[open]')], nivel = () => dialogStack.length + nativas().length;
    let entrada = 0, andando = false, agendado = false;
    global.history.replaceState({apNivel: 0}, '');
    const acertar = () => {
      agendado = false; if (andando) return;
      const alvo = nivel();
      while (entrada < alvo) global.history.pushState({apNivel: ++entrada}, '');
      if (entrada > alvo) { andando = true; global.history.go(alvo - entrada); }
    };
    const pedir = () => { if (!agendado) { agendado = true; setTimeout(acertar, 0); } };
    for (const nome of ['openDialog', 'closeDialog']) { const f = global[nome]; global[nome] = function () { const r = f.apply(this, arguments); pedir(); return r; }; }
    const mostrar = global.HTMLDialogElement?.prototype.showModal;
    if (mostrar) { global.HTMLDialogElement.prototype.showModal = function () { const r = mostrar.apply(this, arguments); pedir(); return r; }; doc.addEventListener('close', pedir, true); }
    global.addEventListener('popstate', ev => {
      entrada = Number(ev.state?.apNivel) || 0;
      if (andando) { andando = false; return pedir(); }
      for (let i = 0; i < 12 && nivel() > entrada; i++) { const antes = nivel(), topo = nativas().pop(); if (topo && !/^apFeedback/.test(topo.id)) topo.close(); else global.handleAgendaSystemBack(); if (nivel() >= antes) break; }
      pedir();
    });
    // A única tela é a de treinos: nada aqui leva ao painel escondido.
    const tela = global.showScreen;
    global.showScreen = function (nome, ...resto) { return tela.call(this, 'workouts', ...resto); };
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', instalar, {once: true});
  else instalar();
})(globalThis);
