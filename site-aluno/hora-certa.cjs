'use strict';
// Vencimento da mensalidade pela hora do servidor (pedido do Tiago, 29/12/2026). Só na cópia servida do site do aluno; o pacote
// assinado e o APK não mudam.
//
// Por quê: o app do aluno decide se a mensalidade venceu (ap-billing-model, ap-bloqueio-atraso) pela data do celular. Com o celular
// na data errada, para trás ou para a frente, a conta sai errada: o aluno em atraso continua liberado, ou o aluno em dia é bloqueado.
// Como: o site já busca /versao.json ao abrir, ao voltar para o app e a cada 5 min (ap-site-aluno-atualiza). Toda resposta traz a hora
// do servidor no cabeçalho Date; ela passa a valer no lugar da do celular, sem pedido a mais na rede.
//  - Com resposta: vale a hora do servidor, que segue andando pelo contador da página (não acompanha mudança na data do celular).
//  - Sem resposta (sem internet): vale a do celular, mas nunca antes da última hora que o servidor informou neste aparelho.
//  - Bloqueou pela data errada do celular e o servidor desmentiu: o treino guardado no aparelho volta na hora.
// Com a data do celular certa, nada muda na tela. O atraso marcado pelo professor e o aluno arquivado continuam valendo, com ou sem
// internet: não dependem de data.
// Desligar, se um dia precisar: LIGADO = false e publicar de novo. Volta a valer a data do celular.
const LIGADO = true;

const initialize = function initialize(win) {
  'use strict';
  const CHAVE = 'ap_site_hora_v1', AREA = 'agenda_student_area_v2_', MINIMA = Date.UTC(2026, 0, 1);
  const original = win.APBilling;
  if (!original || typeof original.status !== 'function' || win.APSiteHora) return;
  let base = null;

  function guardada() {
    try { const t = Number(win.localStorage.getItem(CHAVE)); return t > MINIMA ? t : 0; } catch (_) { return 0; }
  }
  function agora() {
    const celular = win.Date.now();
    if (!base) return Math.max(celular, guardada());
    // O contador da página para enquanto o celular dorme; o relógio do celular, não. Vale o que andou mais.
    return base.servidor + Math.max(0, win.performance.now() - base.contador, celular - base.celular);
  }
  // Mesmo formato que o app lê ao abrir (ap-student-accounts): treino guardado no aparelho, conferido de novo.
  function devolver(ctx) {
    try {
      const uid = ctx.storageId, salvo = JSON.parse(win.localStorage.getItem(AREA + uid) || 'null');
      if (!salvo) return;
      ctx.area = win.APStudentAccess.accept(win.APStudentModel.assertArea(salvo, uid), uid, true);
      win.APStudentAccess.refresh();
      win.APstudentUI.repaint();
    } catch (_) {}
  }
  function conferir() {
    const trava = win.APOverdueBlock, ctx = win.__AP_STUDENT_CONTEXT;
    if (!trava || !ctx || ctx.role !== 'student' || !ctx.area) return;
    if (ctx.area.apLocalOverdue === true && !trava.overdue(ctx.area)) devolver(ctx);
    trava.check();
  }
  function receber(resposta) {
    let t = 0;
    try { t = Date.parse(resposta.headers.get('date') || ''); } catch (_) {}
    if (!(t > MINIMA)) return false;
    base = {servidor: t, contador: win.performance.now(), celular: win.Date.now()};
    try { win.localStorage.setItem(CHAVE, String(t)); } catch (_) {}
    conferir();
    return true;
  }

  win.APBilling = Object.freeze(Object.assign({}, original, {
    status: (cobranca, quando) => original.status(cobranca, quando || new win.Date(agora()))
  }));
  win.APSiteHora = Object.freeze({agora, receber});
};

const BLOCO_HORA = LIGADO ? '<script id="ap-site-aluno-hora">(' + initialize.toString() + ')(window);</script>' : '';
module.exports = {initialize, BLOCO_HORA, LIGADO};
