// Objetos do jogo: comidas (render 3D em três estados) e bolas (esfera sombreada na hora).
const AP_PET_OBJETOS = (() => {
  'use strict';
  const COMIDAS = {
    racao:  {enche: 30, anima: 4, cor: [.72, .48, .27]},
    fruit:  {enche: 34, anima: 10, cor: [.88, .30, .24], cesta: true},
    melon:  {enche: 36, anima: 12, cor: [.90, .28, .30], favorita: 'capybara'},
    bowl:   {enche: 52, anima: 12, cor: [.86, .62, .34]},
    fish:   {enche: 56, anima: 14, cor: [.93, .56, .40], favorita: 'kitten'},
    meat:   {enche: 62, anima: 14, cor: [.58, .27, .18], favorita: 'wolf'}
  };
  const BOLAS = {
    ball:   {tipo: 0, raio: .0225, quica: .60, freio: 1.5},
    basket: {tipo: 1, empurra: true, raio: .0335, quica: .72, freio: 1.1},
    beach:  {tipo: 2, empurra: true, raio: .0420, quica: .62, freio: 1.9, ar: .85},
    yarn:   {tipo: 3, empurra: true, raio: .0300, quica: .22, freio: 2.4}
  };
  const carrega = src => new Promise((ok, ruim) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ruim(Error('figura')); i.src = src; });
  const webp = b => 'data:image/webp;base64,' + b;
  // devolve o objeto que a cena sabe desenhar; as figuras são decodificadas na primeira vez que a comida é servida
  async function comida(G, figuras, id, especie) {
    const c = COMIDAS[id], F = figuras.comida, nomes = [id + '-2', id + '-1', c.cesta ? 'fruit-0' : 'vazia'], T = await Promise.all(nomes.map(async n => G.textura(await carrega(webp(F[n].i)), false))), w = .150, p = F[nomes[0]].p;
    return {id, w, h: w * p, mordidas: 4, cor: c.cor, favorita: c.favorita === especie, fim() { for (const t of T) G.g.deleteTexture(t); },
      desenha(G, x, y, w, h, resta, luz) { G.figura(T[resta > .76 ? 0 : resta > .01 ? 1 : 2], x, y - h * .455, w, h, 0, undefined, [luz[0], luz[1] * .965, luz[2] * .89, luz[3]]); }};
  }
  const bola = id => { const b = BOLAS[id]; return {id, raio: b.raio, quica: b.quica, freio: b.freio, ar: b.ar, empurra: b.empurra, desenha(G, x, y, r, ang, luz, sy) { G.bola(x, y, r, ang, b.tipo, luz, sy); }}; };
  return {COMIDAS, BOLAS, comida, bola, carrega, webp};
})();
