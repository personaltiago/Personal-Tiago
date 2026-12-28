'use strict';
// Faz o pet do cartão olhar para um ponto e lê a roupa em TODOS os quadros do movimento, dentro da página. Uma leitura só, com hora marcada pelo relógio da máquina,
// podia cair depois do fim (o movimento dura 1,7 s) e não via um chapéu que parasse no meio. `troca`: ms depois do toque em que a camada de roupa é refeita pelo próprio cartão.
module.exports = (p, {ponto = {x: 1.3, y: -.3}, troca = 0} = {}) => p.evaluate(async ([ponto, troca]) => {
  const h = document.getElementById('apMascotHome'), camada = n => h.querySelector(`[data-pet-parte=${n}]`), le = n => camada(n)?.getAttribute('transform') || '', antes = [le('cabeca'), le('corpo')], quadros = [], t0 = performance.now(); let trocou = !troca, parado = 0, semPintar = false;
  APMascotPetting.respond(h, APmascot.state(), 'look', ponto);
  if (troca) setTimeout(() => { const velha = camada('cabeca'); h.querySelectorAll('[data-pet-roupa]').forEach(n => { n.dataset.petRoupa += ' velha'; }); APmascot.refreshHome(); semPintar = true; trocou = !!camada('cabeca') && camada('cabeca') !== velha && !!h.querySelector('[data-pet-local-motion]'); }, troca);
  // lê o que foi pintado: dentro do quadro, a leitura poderia passar na frente de quem gira o chapéu; e a camada trocada depois da pintura só conta no quadro seguinte
  const canal = new MessageChannel(), proximo = () => requestAnimationFrame(() => { semPintar = false; canal.port2.postMessage(0); });
  await new Promise(fim => { canal.port1.onmessage = () => { if (semPintar) return proximo(); const move = !!h.querySelector('[data-pet-local-motion]'); if (move) quadros.push([le('cabeca'), le('corpo')]); else if (h.dataset.petAffection && /rotate/.test(le('cabeca'))) parado++; if (!h.dataset.petAffection || performance.now() - t0 > 15000) return fim(); proximo(); }; proximo(); }); canal.port1.close();
  await new Promise(r => setTimeout(r, 150)); const giro = quadros.map(q => Math.abs(Number(/rotate\(([-\d.]+)/.exec(q[0])?.[1] ?? NaN)));
  // o primeiro quadro ainda está com a cabeça no lugar: é o único que pode vir sem giro
  return {quadros: quadros.length, semGiro: giro.slice(1).filter(g => !Number.isFinite(g)).length, graus: Math.max(0, ...giro.filter(Number.isFinite)), corpoParado: quadros.every(q => q[1] === antes[1]), giraSozinho: parado, trocou, voltou: le('cabeca') === antes[0] && le('corpo') === antes[1], vestido: !!camada('cabeca')};
}, [ponto, troca]);
