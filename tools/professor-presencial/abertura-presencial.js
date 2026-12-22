// Fim da cortina de abertura (Tiago, 22/12/2026: "ele entra e ele tipo mostra uma coisa e depois vai pra outra"). A página é a do
// professor do APK: enquanto os 5 MB carregavam, aparecia o painel dele por meio segundo. A cortina está no <head> (montar-site.cjs),
// com o logo e o fundo da abertura do Android, no mesmo lugar; aqui ela sai, quando a tela de treino e o emblema roxo estão prontos.
(function (global) {
  'use strict';
  const doc = global.document, raiz = doc.documentElement;
  const emblema = () => { const e = doc.querySelector('.brand .ap-app-symbol'); return !e || !!e.style.getPropertyValue('--ap-sym-img'); };
  function sair() {
    raiz.setAttribute('data-ap-abrindo', 'saindo');
    setTimeout(() => raiz.removeAttribute('data-ap-abrindo'), 220);
  }
  function esperar() {
    const limite = Date.now() + 1200; // o emblema nunca segura a entrada por mais que isso
    const ver = () => emblema() || Date.now() > limite ? global.requestAnimationFrame(() => global.requestAnimationFrame(sair)) : setTimeout(ver, 30);
    ver();
  }
  // Depois dos outros trechos: eles montam a tela de treino no mesmo evento.
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => setTimeout(esperar, 0), {once: true}); else esperar();
})(globalThis);
