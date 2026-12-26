// As mesmas provas de comportamento com uma casinha comprada no gramado: todo ambiente criado sai com ela, e ela é posta de novo quando a tela muda, como no jogo.
//   CASINHA=den-castle node -r ./prova/com-casinha.cjs prova/mistura.cjs capybara_adult
// CASINHA=todas: cada ambiente criado recebe a próxima das cinco
const L = require('../motor/lugar.js'), C = require('../motor/casinha.js'), quer = process.env.CASINHA;
if (quer) { const {casa} = L, ids = Object.keys(C.CASINHAS); let k = 0; if (quer !== 'todas' && !C.CASINHAS[quer]) throw Error('casinha desconhecida: ' + quer);
  L.casa = (...a) => { const l = casa(...a), id = quer === 'todas' ? ids[k++ % ids.length] : quer, {vista} = l, poe = () => l.poe(id, C.CASINHAS[id].pe); poe(); l.vista = (...b) => { const m = vista(...b); if (m) poe(); return m; }; return l; }; }
