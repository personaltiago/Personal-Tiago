'use strict';
// Passo a passo de instalar no iPhone (tela do bloco ap-site-aluno-instalar, montar.cjs). Pedido do Tiago, 23/12/2026: "arrumar de um
// jeito que até mesmo um pessoal que não entende conseguiria". O iPhone não deixa nenhum site instalar sozinho, então a tela ensina os
// toques. O que mandou no desenho foi o vídeo dele (iOS 26, tela de 430 pontos de largura), medido quadro a quadro:
// - São cinco toques, e a tela antiga citava dois. O primeiro botão muda com a versão: "•••" à direita (iOS 26), três risquinhos à
//   esquerda do endereço (iOS 27), Compartilhar no meio (até o iOS 18). O Safari diz a própria versão: cada aluno vê só o caminho dele.
// - O menu do iPhone cobre a página de 463 pontos para baixo (uns 380 nos iPhones menores). Os passos cabem acima disso, para a pessoa
//   continuar lendo o que falta com o menu aberto.
// - A página termina 26 pontos acima da barra do Safari: a seta para logo acima do botão de verdade.
// - No Safari novo a barra encolhe, e o botão some, quando a página rola. Aqui quem rola, se precisar, é só a caixa de dentro.
// Fontes dos caminhos: vídeo do Tiago (iOS 26); manual do iPhone, support.apple.com/guide/iphone/iph42ab2f3a7 (iOS 27 e barra Inferior ou
// Superior); support.google.com/chrome/answer/15085120 (Chrome). iOS 27, iOS 18, iPad e Chrome não foram conferidos em aparelho.
//
// A função vai para a página como texto (toString): não pode usar nada de fora dela, e fica em JavaScript antigo por causa de iPhone velho.
// Devolve {caminho, html}. "tela" é o menor lado da tela em pontos: separa o iPad do iPhone que pede "site para computador".
function guiaIphone(ua, tela) {
  var outroNavegador = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser/.test(ua);
  var safari = !outroNavegador && /Safari\//.test(ua) ? +(/Version\/(\d+)/.exec(ua) || [])[1] || 0 : 0;
  var ipad = !/iPhone|iPod/.test(ua) && tela >= 600;
  var caminho = /CriOS/.test(ua) ? 'chrome' : !safari ? 'fora' : ipad ? 'ipad' : safari >= 27 ? 'risquinhos' : safari === 26 ? 'pontinhos' : 'barra';

  function desenho(miolo) {
    return '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + miolo + '</svg>';
  }
  var pontos = desenho('<g fill="currentColor" stroke="none"><circle cx="5.6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.4" cy="12" r="1.9"/></g>');
  var linhas = desenho('<path d="M5 7.4h14M5 12h14M5 16.6h14"/>');
  var compartilhar = desenho('<path d="M12 14.6V2.9M8.3 6.3 12 2.6l3.7 3.7"/><path d="M8.6 9.6H7a1.9 1.9 0 0 0-1.9 1.9v7.6A1.9 1.9 0 0 0 7 21h10a1.9 1.9 0 0 0 1.9-1.9v-7.6A1.9 1.9 0 0 0 17 9.6h-1.6"/>');
  var FIGURA = {
    pontinhos: '<i class="gi-bola gi-vidro">' + pontos + '</i>',
    risquinhos: '<i class="gi-bola gi-vidro">' + linhas + '</i>',
    compartilhar: compartilhar,
    compartilharAzul: '<i class="gi-azul">' + compartilhar + '</i>',
    verMais: '<i class="gi-bola">' + desenho('<path d="m6.4 9.6 5.6 5.6 5.6-5.6"/>') + '</i>',
    mais: desenho('<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4.4"/><path d="M12 8.2v7.6M8.2 12h7.6"/>'),
    bussola: desenho('<circle cx="12" cy="12" r="8.8"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/>'),
    adicionar: '<i class="gi-botao">Adicionar</i>',
    adicionarAzul: '<i class="gi-azul gi-letra">Adicionar</i>'
  };
  // [figura, nome que aparece no iPhone, onde procurar]
  var VER_MAIS = ['verMais', 'Ver Mais', 'a última bolinha, embaixo'];
  var FINAL_NOVO = [VER_MAIS, ['mais', 'Adicionar à Tela de Início', 'procure este nome na lista'], ['adicionar', 'Adicionar', 'botão azul, em cima']];
  var FINAL_ANTIGO = [['mais', 'Adicionar à Tela de Início', 'arraste a lista para cima'], ['adicionarAzul', 'Adicionar', 'em cima, no canto direito']];
  var PASSOS = {
    pontinhos: [['pontinhos', 'Três pontinhos', 'embaixo, no canto direito'], ['compartilhar', 'Compartilhar', 'no menu que vai abrir']].concat(FINAL_NOVO),
    risquinhos: [['risquinhos', 'Três risquinhos', 'embaixo, antes do endereço'], ['compartilhar', 'Compartilhar', 'no menu que vai abrir']].concat(FINAL_NOVO),
    barra: [['compartilharAzul', 'Compartilhar', 'embaixo, no meio da tela']].concat(FINAL_ANTIGO),
    ipad: [['compartilhar', 'Compartilhar', 'em cima, à direita do endereço']].concat(safari >= 26 ? FINAL_NOVO : FINAL_ANTIGO),
    chrome: [['compartilhar', 'Compartilhar', 'ao lado do endereço do site'], ['mais', 'Adicionar à Tela de Início', 'se não achar, toque em Ver Mais'], FINAL_ANTIGO[1]],
    fora: [['pontinhos', 'Três pontinhos', 'no canto, em cima ou embaixo'], ['bussola', 'Abrir no Safari', 'ou Abrir no navegador']]
  };
  // Quando a tela do aluno não é a esperada. Só aparece para quem toca em "Não achou algum botão?".
  var ALTERNATIVA = {
    barraSumiu: '<b>A barra de baixo encolheu?</b> Toque no endereço do site, embaixo, e os botões voltam.',
    direto: '<b>Aparece este botão <span class="gi-mini">' + compartilhar + '</span> na barra?</b> Toque nele e continue no passo 3.',
    semVerMais: '<b>Não tem Ver Mais?</b> Arraste a lista para cima até achar Adicionar à Tela de Início.',
    editar: '<b>Não tem Adicionar à Tela de Início?</b> No fim da lista, toque em Editar Ações e no + ao lado dela.'
  };
  var AJUDA = {
    pontinhos: ['direto', 'barraSumiu', 'semVerMais', 'editar'], risquinhos: ['direto', 'barraSumiu', 'semVerMais', 'editar'],
    barra: ['barraSumiu', 'editar'], ipad: safari >= 26 ? ['semVerMais', 'editar'] : ['editar'], chrome: ['semVerMais', 'editar']
  };
  var passos = PASSOS[caminho], fora = caminho === 'fora';
  // Só onde se sabe o lugar do botão: [lado da seta, desenho dele]. O desenho vai no balão porque a seta não chega até o botão (até o iOS 18
  // o campo do endereço fica no meio do caminho).
  var seta = {pontinhos: ['direita', pontos], risquinhos: ['esquerda', linhas], barra: ['meio', compartilhar]}[caminho];

  var html = '<style>'
    + '#apSiteInstalar.gi{display:block;padding:0;text-align:left;font-family:-apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}'
    + '.gi *{box-sizing:border-box}.gi i{font-style:normal}.gi svg{display:block}'
    + '.gi-col{display:flex;flex-direction:column;min-height:100%;max-width:460px;margin:0 auto;padding:14px 16px 0}'
    + '.gi-topo{display:flex;align-items:center;margin:0 2px 12px}.gi-topo img{flex:none;margin-right:12px;border-radius:11px}'
    + '.gi-topo h1{margin:0;font-size:22px;line-height:27px;font-weight:700;letter-spacing:-.3px;color:#f5f7f2}.gi-topo p{margin:0 0 1px;font-size:14px;line-height:18px;color:#b3b9ac}'
    + '.gi-porque{margin:0 2px 14px;font-size:15.5px;line-height:21px;color:#cdd2c6}'
    + '.gi ol{list-style:none;margin:0;padding:0;border:1px solid #282c29;border-radius:18px;background:#121417;-webkit-user-select:none;user-select:none}'
    + '.gi li{display:grid;grid-template-columns:26px 62px 1fr;grid-column-gap:11px;align-items:center;min-height:54px;padding:5px 14px 5px 13px}.gi li+li{border-top:1px solid #202428}'
    + '.gi-n{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#a8f03c;color:#0b0d08;font-size:15px;line-height:1;font-weight:800}'
    // A figura imita um recorte da tela do iPhone, no claro ou no escuro, como o menu que a pessoa vai ver.
    + '.gi-fig{display:grid;place-items:center;height:40px;border-radius:11px;background:#2c2c2e;color:#fff}'
    + '.gi-bola{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:rgba(120,120,128,.34)}.gi-vidro{background:#1b1d20;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);color:#fff}'
    + '.gi-botao{padding:0 6px;border-radius:99px;background:#0a84ff;color:#fff;font-size:9.5px;line-height:23px;font-weight:600;letter-spacing:-.1px}.gi-azul{color:#0a84ff}.gi-letra{font-size:12px;font-weight:600;letter-spacing:-.2px}'
    + '.gi-nome{display:block;font-size:16.5px;line-height:20px;font-weight:600;color:#f5f7f2;text-wrap:balance}.gi-onde{display:block;margin-top:1px;font-size:13.5px;line-height:17px;color:#b3b9ac}'
    + '.gi-fim{display:flex;align-items:center;margin:13px 2px 0;font-size:15px;line-height:20px;color:#cdd2c6;text-wrap:balance}.gi-fim img{flex:none;margin-right:12px;border-radius:9px}.gi-fim b{color:#f5f7f2}'
    + '.gi summary{list-style:none;display:inline-block;margin:0 2px;padding:12px 0;font-size:15px;line-height:20px;font-weight:600;color:#a8f03c;cursor:pointer}.gi summary::-webkit-details-marker{display:none}.gi summary:after{content:"";display:inline-block;width:7px;height:7px;margin:0 0 3px 9px;border:solid;border-width:0 2px 2px 0;transform:rotate(45deg)}.gi details[open] summary:after{margin-bottom:-1px;transform:rotate(225deg)}.gi summary:focus-visible{outline:2px solid #a8f03c;outline-offset:2px;border-radius:6px}'
    + '.gi details p{margin:0 2px 11px;font-size:15px;line-height:20px;color:#cdd2c6}.gi details b{color:#f5f7f2}.gi-mini{display:inline-block;vertical-align:-3px}.gi-mini svg{width:18px;height:18px}'
    + '.gi-copiar{align-self:flex-start;margin:12px 2px 24px;padding:0 20px;min-height:46px;border:1.5px solid #a8f03c;border-radius:23px;background:transparent;color:#a8f03c;font-family:inherit;font-size:16px;font-weight:600}'
    + '.gi-aqui{position:-webkit-sticky;position:sticky;bottom:0;flex:none;height:106px;margin:auto -16px 0;background:linear-gradient(rgba(7,8,10,0),#07080a 40%);pointer-events:none}'
    + '.gi-balao{position:absolute;bottom:52px;display:flex;align-items:center;min-height:42px;padding:5px 18px 5px 8px;border-radius:21px;background:#a8f03c;color:#0b0d08;font-size:16.5px;line-height:19px;font-weight:700;white-space:nowrap;pointer-events:auto;-webkit-user-select:none;user-select:none}'
    + '.gi-balao b{display:grid;place-items:center;flex:none;width:28px;height:28px;margin-right:9px;border-radius:50%;background:#0b0d08;color:#a8f03c;font-size:16px;line-height:1}'
    + '.gi-aviso{display:none}.gi-tocou .gi-aviso{display:inline}.gi-balao .gi-mini{margin:0 1px;vertical-align:-4px}.gi-balao .gi-mini svg{width:20px;height:20px;stroke-width:2.2}'
    + '.gi-seta{position:absolute;bottom:4px;width:34px;height:56px;color:#a8f03c;animation:gi-desce 1.25s ease-in-out infinite}'
    + '.gi details[open]~.gi-aqui,.gi-deitado{display:none}'
    + '@keyframes gi-desce{0%,100%{transform:translateY(-6px)}50%{transform:translateY(2px)}}'
    // Centro do botão medido no vídeo: 56 pontos da borda direita (13% da tela) e 113 da esquerda. Ele tem 47 de largura: nas outras telas,
    // alguns pontos de diferença ainda caem nele.
    + '.gi-direita .gi-balao{right:16px}.gi-direita .gi-seta{right:13%;margin-right:-17px}.gi-esquerda .gi-balao{left:16px}.gi-esquerda .gi-seta{left:113px;margin-left:-17px}'
    + '.gi-meio .gi-balao{left:50%;transform:translateX(-50%)}.gi-meio .gi-seta{left:50%;margin-left:-17px}'
    + '.gi .gi-poucos li{grid-template-columns:28px 66px 1fr;min-height:68px}.gi-poucos .gi-n{width:28px;height:28px;font-size:16px}.gi-poucos .gi-fig{height:48px;border-radius:13px}.gi-poucos svg{width:29px;height:29px}.gi-poucos .gi-bola{width:40px;height:40px}.gi-poucos .gi-nome{font-size:17.5px;line-height:21px}.gi-poucos .gi-onde{font-size:14.5px;line-height:18px}.gi-poucos .gi-letra{font-size:13px}'
    + '@media (max-height:670px){.gi li{min-height:51px}.gi-col{padding-top:11px}.gi-topo{margin-bottom:10px}}'
    + '@media (max-height:600px){.gi li{min-height:46px;padding-top:3px;padding-bottom:3px}.gi-fig{height:37px}.gi-bola{width:32px;height:32px}.gi-topo img{width:40px;height:40px}.gi-topo h1{font-size:20px;line-height:24px}.gi-topo p{font-size:13.5px;line-height:16px}.gi .gi-poucos li{min-height:60px}.gi-fim{margin-top:10px}.gi summary{padding:9px 0}.gi-aqui{height:98px}}'
    + '@media (max-width:359px){.gi-col{padding-left:12px;padding-right:12px}.gi li,.gi .gi-poucos li{grid-template-columns:25px 52px 1fr;grid-column-gap:9px;padding-left:10px;padding-right:8px}.gi-n,.gi-poucos .gi-n{width:25px;height:25px;font-size:14.5px}.gi-nome,.gi-poucos .gi-nome{font-size:15.5px;line-height:19px}.gi-onde,.gi-poucos .gi-onde{font-size:13px;line-height:16px}.gi-botao{padding:0 4px;font-size:8.5px;line-height:21px}.gi-poucos .gi-letra{font-size:11px}.gi-aqui{margin-left:-12px;margin-right:-12px}.gi-balao{font-size:15.5px;line-height:18px}}'
    + '@media (max-height:480px) and (orientation:portrait){.gi-fim{margin-top:8px}.gi summary{padding:6px 0}.gi-aqui{height:72px}.gi-balao{bottom:32px;min-height:36px;padding-top:4px;padding-bottom:4px}.gi-seta{bottom:3px;height:38px}}'
    + '@media (min-height:740px){.gi li{min-height:62px}.gi-fig{height:44px}.gi-nome{font-size:17.5px;line-height:21px}.gi-onde{font-size:14.5px;line-height:18px}.gi-topo h1{font-size:23px}}'
    + '@media (prefers-color-scheme:light){.gi-fig:not(.gi-barra){background:#f2f2f7;color:#000}.gi-bola:not(.gi-vidro){background:rgba(120,120,128,.2)}.gi-botao{background:#007aff}.gi-azul{color:#007aff}}'
    + '@media (prefers-reduced-motion:reduce){.gi-seta{animation:none}}'
    + '@media (orientation:landscape) and (max-height:500px){.gi-aqui{display:none}.gi-deitado{display:block;margin:0 2px 12px;font-size:16px;line-height:21px;font-weight:700;color:#a8f03c}}'
    + '</style><div class="gi-col">'
    + '<div class="gi-topo"><img src="/icon-192.png" alt="" width="46" height="46"><div><p>Agenda Personal</p><h1 id="apSiteInstalarT">' + (fora ? 'Primeiro, abra no Safari' : 'Instale em ' + passos.length + ' toques') + '</h1></div></div>'
    + (ipad ? '' : '<p class="gi-deitado">Deixe o celular em pé para seguir os passos.</p>')
    + (fora ? '<p class="gi-porque">O link abriu dentro de outro aplicativo.<br>A instalação é pelo Safari.</p>' : '') + '<ol role="list"' + (passos.length < 4 ? ' class="gi-poucos"' : '') + '>';
  passos.forEach(function (p, i) {
    html += '<li><span class="gi-n">' + (i + 1) + '</span><span class="gi-fig' + (/inhos$/.test(p[0]) ? ' gi-barra' : '') + '" aria-hidden="true">' + FIGURA[p[0]] + '</span><span><b class="gi-nome">' + p[1] + '</b><span class="gi-onde">' + p[2] + '</span></span></li>';
  });
  html += '</ol><p class="gi-fim">' + (fora ? '<span><b>Não achou?</b> Copie o link, abra o Safari e cole no endereço.</span>' : '<img src="/icon-180.png" alt="" width="34" height="34"><span><b>Já instalou?</b> Abra sempre por este ícone, na tela do seu ' + (ipad ? 'iPad' : 'iPhone') + '.</span>') + '</p>'
    + (fora ? '<button type="button" class="gi-copiar" data-i="copiar">Copiar o link</button>'
      : '<details><summary>Não achou algum botão?</summary>' + AJUDA[caminho].map(function (a) { return '<p>' + ALTERNATIVA[a] + '</p>'; }).join('') + '</details>')
    + (seta ? '<div class="gi-aqui gi-' + seta[0] + '" aria-hidden="true"><svg class="gi-seta" viewBox="0 0 34 56" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 4v47M5 39.5l12 12 12-12"/></svg><div class="gi-balao"><b>1</b><span><span class="gi-aviso">Isto é só o desenho.<br></span>Toque em <span class="gi-mini">' + seta[1] + '</span> aqui embaixo</span></div></div>' : '')
    + '</div>';
  return {caminho: caminho, html: html};
}
module.exports = {guiaIphone, GUIA_IPHONE: guiaIphone.toString()};
