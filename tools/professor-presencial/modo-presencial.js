// Protótipo "Professor presencial" (etapa 2, pedido do Tiago em 21/12/2026: "Pode montar o protótipo do app do professor").
// A mesma página do professor (professor.html da referência 1.12.394), aberta no navegador só para dar o treino dos alunos
// presenciais. SÓ PROTÓTIPO: não é assinado, não é publicado, não entra no APK e não fala com o Firebase.
//
// O que este trecho faz (entra no começo do <head>, antes de qualquer outro script da página):
//  0. Versão de teste publicada (montar-site.cjs define __AP_PRESENCIAL_SITE com alunos de exemplo): os dados ficam no navegador,
//     só no endereço do teste, para o treino não se perder se o celular fechar a página bloqueada. Nada vai para a nuvem.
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

  // ---------- 0. Versão de teste: alunos de exemplo ----------
  const SITE = global.__AP_PRESENCIAL_SITE || null, DB = 'agendaPersonalTL_v1', RECOMECAR = 'apPresencialRecomecar';
  if (SITE) {
    try {
      if (!global.localStorage.getItem(DB) || global.sessionStorage.getItem(RECOMECAR)) global.localStorage.setItem(DB, JSON.stringify(SITE.dados));
      global.sessionStorage.removeItem(RECOMECAR);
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
    '[data-ap-presencial] #headerProfileButton{pointer-events:none}',
    // Tela de treinos: sem cadastro, importação, cópia, contadores gerais e filtro de tipo (fica preso em Presencial).
    '[data-ap-presencial] #screen-workouts .workout-summary,[data-ap-presencial] #screen-workouts .workout-actions,',
    '[data-ap-presencial] #apCopyFull,[data-ap-presencial] #apCopyBanner,[data-ap-presencial] #workoutStudentCount,',
    '[data-ap-presencial] #screen-workouts .field:has(#workoutTypeFilter){display:none!important}',
    // Ficha do aluno: sem montagem da ficha.
    '[data-ap-presencial] [onclick^="openWorkoutStudentOptions"],[data-ap-presencial] [onclick^="openWorkoutDayEditor"],',
    '[data-ap-presencial] #workoutStudentContent .workout-sheet-actions,[data-ap-presencial] [data-ap-presencial-oculto],',
    '[data-ap-presencial] details:has(> * [onclick^="openWorkoutDayMenuEditor"]),',
    '[data-ap-presencial] details:has([onclick^="openWorkoutPlanEditor"]),',
    // Treino do dia: sem reordenar, + exercício, editar exercício e técnica.
    '[data-ap-presencial] [onclick^="toggleWorkoutExerciseOrdering"],[data-ap-presencial] [onclick="openWorkoutExerciseEditor()"],',
    '[data-ap-presencial] .exercise-edit,[data-ap-presencial] [onclick^="openWorkoutTechniquesForExercise"]{display:none!important}',
    // Faixa que avisa que é protótipo, com os atalhos do teste.
    '.ap-presencial-faixa{margin:0 0 10px;padding:9px 14px;border-radius:12px;',
    'background:var(--panel2,#1b1325);border:1px solid var(--line,#3a2a4d);font-size:calc(.8125rem * var(--ap-ts,1));line-height:1.45}',
    '.ap-presencial-faixa strong{display:block;font-size:calc(.875rem * var(--ap-ts,1))}',
    '.ap-presencial-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}.ap-presencial-acoes .btn{flex:1 1 auto;min-height:44px;padding:8px 12px}'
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

    // Títulos da tela.
    const tela = doc.getElementById('screen-workouts');
    if (tela) {
      const h2 = tela.querySelector('.module-heading h2'), p = tela.querySelector('.module-heading p'), nota = tela.querySelector(':scope > p.note');
      if (h2) h2.textContent = 'Treino presencial';
      if (p) p.textContent = 'Escolha o aluno e abra o treino do dia.';
      if (nota) nota.textContent = 'Só alunos presenciais. A ficha é montada e editada no aplicativo do professor.';
      const h3 = tela.querySelector('.section-title h3');
      if (h3) h3.textContent = 'Alunos presenciais';
      const faixa = doc.createElement('div');
      faixa.className = 'ap-presencial-faixa';
      faixa.setAttribute('role', 'note');
      faixa.innerHTML = SITE
        ? '<strong>Versão de teste, com alunos de exemplo</strong>Separada da sua agenda e do aplicativo. O que você fizer aqui fica só neste teste.'
        : '<strong>Protótipo do modo presencial</strong>Nada é salvo: ao recarregar a página, o treino feito aqui some.';
      const acoes = doc.createElement('div');
      acoes.className = 'ap-presencial-acoes';
      const botao = (texto, acao) => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = texto; b.addEventListener('click', acao); acoes.append(b); return b; };
      // O painel de cores é o do próprio aplicativo; a escolha vale só para este endereço.
      botao('Cores', () => global.openColorPanel?.());
      if (SITE) {
        // O mesmo diagnóstico da 1.12.394 (Mais → Copiar relatório), trazido para esta tela: compara o navegador com o APK.
        const medir = botao('Relatório', () => {
          const d = doc.getElementById('apDiagRetorno');
          if (!d) return global.toast?.('O relatório ainda não está pronto. Tente de novo em instantes.');
          if (d.parentNode !== tela) { d.hidden = true; faixa.after(d); }
          d.hidden = !d.hidden; medir.setAttribute('aria-expanded', String(!d.hidden));
        });
        medir.setAttribute('aria-expanded', 'false');
        botao('Recomeçar', () => {
          if (!global.confirm('Apagar o que foi feito neste teste e voltar aos alunos de exemplo?')) return;
          global.sessionStorage.setItem(RECOMECAR, '1'); global.location.reload();
        });
      }
      faixa.append(acoes);
      tela.insertBefore(faixa, tela.firstChild);
    }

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

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', instalar, {once: true});
  else instalar();
})(globalThis);
