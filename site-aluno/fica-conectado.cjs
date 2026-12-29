'use strict';
// O aluno continua conectado depois de fechar o app (pedido do Tiago, 29/12/2026). Só na cópia servida do site; o pacote assinado e o APK
// não mudam.
//
// O app só guarda o acesso de quem marca "Lembrar de mim", que vinha desmarcada e só aparece na entrada por e-mail e senha. O botão do
// Google usa a mesma caixinha, sem mostrá-la: quem entrava por ele tinha de entrar de novo a cada abertura e não via o treino sem internet
// (sem-internet.cjs). Agora ela vem marcada. Quem desmarcar continua desmarcado nas próximas vezes, e "Sair da conta", no Perfil, faz o
// mesmo de antes. Quem já usa o app passa a ficar conectado na próxima vez que entrar.
//
// Desligar, se um dia precisar: LIGADO = false e publicar de novo. A caixinha volta a vir desmarcada em todos os celulares, e quem já está
// conectado continua até sair da conta. Não tire o bloco da página: a caixinha ficaria marcada em quem já abriu esta versão, e sem a
// proteção da conta do professor, que vale com LIGADO true ou false.
const LIGADO = true;

const initialize = function initialize(win, ligado) {
  'use strict';
  // ESCOLHA é a chave do próprio app (ap-login-session): ele grava como a caixinha estava no login e a devolve assim na abertura seguinte.
  // O "false" gravado até aqui era só o padrão antigo. É trocado uma vez por celular; depois vale o que a pessoa deixar. Roda antes de a
  // caixinha existir: ela já nasce marcada, mesmo com internet lenta e o botão do Google tocado antes do fim da página.
  const ESCOLHA = 'agenda_remember_login_v1', TROCADA = 'ap_site_conectado_v1';
  try {
    const guarda = win.localStorage, trocada = guarda.getItem(TROCADA);
    if (ligado && !trocada) { guarda.setItem(ESCOLHA, 'true'); guarda.setItem(TROCADA, '1'); }
    if (!ligado && trocada) { guarda.setItem(ESCOLHA, 'false'); guarda.removeItem(TROCADA); }
  } catch (_) {}

  // A conta do professor alcança os dados de todos os alunos. No app do aluno ela não fica guardada, nem com a caixinha marcada: recusada
  // pelo app, sai na hora, como já acontece no botão do Google; aceita, vale só até fechar, como era com a caixinha desmarcada.
  win.addEventListener('ap-account-changed', () => {
    if (typeof win.APloadFirebase !== 'function' || !win.APStudentModel || !win.APaccounts) return;
    win.APloadFirebase().then(([aplicativo, login]) => {
      const app = aplicativo.getApps().find(x => x.name === '[DEFAULT]'), conta = app && login.getAuth(app);
      if (!conta || !conta.currentUser || conta.currentUser.uid !== win.APStudentModel.TEACHER) return undefined;
      return win.APaccounts.isTeacher() ? login.setPersistence(conta, login.browserSessionPersistence) : login.signOut(conta);
    }).catch(() => {});
  });
};

const BLOCO_CONECTADO = '<script id="ap-site-aluno-conectado">(' + initialize.toString() + ')(window, ' + LIGADO + ');</script>';
module.exports = {initialize, BLOCO_CONECTADO, LIGADO};
