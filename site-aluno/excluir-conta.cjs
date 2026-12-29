'use strict';
// "Excluir conta" no Perfil do aluno, penúltima opção, antes de "Sair da conta" (pedido do Tiago, 29/12/2026). Só na cópia servida do
// site; o pacote assinado e o APK não mudam.
//
// Não apaga nada: depois de dois avisos, abre o WhatsApp do professor com o pedido escrito. Quem apaga é o professor, pela exclusão
// definitiva do app dele, depois de confirmar quem pediu. Os textos dizem isso, para ninguém achar que os dados já sumiram.
// O número é o mesmo do cartão "Seu profissional" (area.trainer.whatsapp). Na mensagem vai só o nome, sem e-mail nem outro dado.
const initialize = function initialize(win) {
  'use strict';
  const doc = win.document, botao = doc.getElementById('apExcluirConta');
  if (!botao) return;
  const janela = doc.createElement('dialog');
  janela.id = 'apExcluirJanela'; janela.setAttribute('aria-labelledby', 'apExcluirTitulo'); janela.setAttribute('aria-describedby', 'apExcluirTexto');
  janela.innerHTML = '<h2 id="apExcluirTitulo" tabindex="-1"></h2><div id="apExcluirTexto"></div><div class="ap-exc-botoes"></div>';
  doc.body.appendChild(janela);
  const titulo = janela.querySelector('h2'), texto = janela.querySelector('#apExcluirTexto'), botoes = janela.querySelector('.ap-exc-botoes');
  const area = () => { const c = win.__AP_STUDENT_CONTEXT; return c && c.role === 'student' ? c.area : null; };
  const fechar = () => { if (janela.open) janela.close(); };

  function mostrar(t, frases, acoes) {
    titulo.textContent = t;
    texto.replaceChildren(...frases.map(f => { const p = doc.createElement('p'); p.textContent = f; return p; }));
    botoes.replaceChildren(...acoes.map(([nome, classe, fazer]) => { const b = doc.createElement('button'); b.type = 'button'; b.className = classe; b.textContent = nome; b.onclick = fazer; return b; }));
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0; titulo.focus();
  }
  function aviso() {
    mostrar('Excluir a sua conta?', ['Se você confirmar, vai pedir a exclusão permanente da sua conta. Depois de excluída, não tem como recuperar.',
      'Você perde o acesso ao app, os treinos, o histórico e a evolução.'],
    [['Cancelar', 'ap-exc-ficar', fechar], ['Confirmar', 'ap-exc-perigo', certeza]]);
  }
  function certeza() {
    mostrar('Você tem certeza?', ['O pedido vai para o seu professor pelo WhatsApp. A conta é excluída depois que ele confirmar com você.'],
      [['Não, quero manter', 'ap-exc-ficar', fechar], ['Sim, pedir exclusão', 'ap-exc-perigo', pedir]]);
  }
  function pedir() {
    const a = area(); if (!a) return fechar();
    let numero = String(a.trainer?.whatsapp || '').replace(/\D/g, '');
    if (numero.length === 10 || numero.length === 11) numero = '55' + numero;
    if (!/^\d{12,15}$/.test(numero)) return mostrar('Fale com o seu professor', ['O WhatsApp dele não está cadastrado no app. Peça a exclusão da conta diretamente a ele. Nada foi excluído.'], [['Entendi', 'ap-exc-ficar', fechar]]);
    const nome = String(a.profile?.name || '').trim();
    const enviar = () => win.open('https://wa.me/' + numero + '?text=' + encodeURIComponent('Olá! Quero excluir a minha conta do Agenda Personal e os meus dados.' + (nome ? ' Meu nome: ' + nome + '.' : '')), '_blank', 'noopener,noreferrer');
    enviar();
    mostrar('Falta enviar a mensagem', ['Toque em enviar no WhatsApp para o pedido chegar ao seu professor. Até ele concluir, a sua conta continua ativa.'],
      [['Entendi', 'ap-exc-ficar', fechar], ['Abrir o WhatsApp de novo', 'ap-exc-neutro', enviar]]);
  }
  botao.addEventListener('click', aviso);
  // O app troca de tela com Esc e com o "voltar" do celular: com o aviso aberto, Esc fecha só o aviso, e ele nunca sobra sobre outra tela.
  janela.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } });
  win.addEventListener('popstate', fechar);
  // Saiu da conta com a janela aberta: ela não fica para a próxima pessoa.
  win.addEventListener('ap-account-changed', () => { if (!area()) fechar(); });
};

const LIXEIRA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>';
const OPCAO = '<button type="button" class="profile-option" id="apExcluirConta"><span class="ap-exc-icone">' + LIXEIRA + '</span><div><strong>Excluir conta</strong><small>Pedir a exclusão dos seus dados</small></div><span class="profile-chevron" data-profile-icon="chevron"></span></button>\n   ';
const SAIR = '<button type="button" class="profile-option" onclick="profileLogout()">';
const BLOCO_EXCLUIR = `<style id="ap-site-aluno-excluir-css">
#apExcluirConta .ap-exc-icone{flex:none;display:flex;color:#9aa7b4}
#apExcluirConta .ap-exc-icone svg{width:27px;height:27px}
#apExcluirJanela{box-sizing:border-box;width:min(400px,calc(100vw - 32px));max-height:calc(100dvh - 48px);margin:auto;padding:26px 22px 22px;overflow:auto;border:1px solid #3a4450;border-radius:20px;background:#10161c;color:#f3f6f8;font-family:Roboto,Arial,system-ui,sans-serif;text-align:left}
#apExcluirJanela::backdrop{background:rgba(0,0,0,.76)}
#apExcluirJanela h2{margin:0 0 14px;font-size:28px;line-height:1.18;font-weight:800;color:#fff;outline:0}
#apExcluirJanela p{margin:0 0 12px;font-size:19px;line-height:1.42;color:#dde4ea}
#apExcluirJanela .ap-exc-botoes{display:grid;gap:10px;margin-top:22px}
#apExcluirJanela button{min-height:52px;padding:12px 16px;border-radius:14px;font:inherit;font-size:17px;font-weight:700;cursor:pointer}
#apExcluirJanela .ap-exc-ficar{border:1px solid #f3f6f8;background:#f3f6f8;color:#10161c}
#apExcluirJanela .ap-exc-perigo{border:1px solid #ff8078;background:transparent;color:#ff8f88}
#apExcluirJanela .ap-exc-neutro{border:1px solid #55616d;background:transparent;color:#f3f6f8}
#apExcluirJanela button:focus-visible{outline:3px solid #8ec5ff;outline-offset:2px}
</style><script id="ap-site-aluno-excluir">(${initialize.toString()})(window);</script>`;

function aplicarExcluirConta(html) {
  if (html.split(SAIR).length !== 2) throw new Error('Perfil do aluno: “Sair da conta” não está onde era esperado');
  return html.replace(SAIR, () => OPCAO + SAIR);
}
module.exports = {aplicarExcluirConta, BLOCO_EXCLUIR};
