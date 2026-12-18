'use strict';
const trocar = require('./trocar.cjs');
// showScreen normaliza todas as abas de Alunos para students e redesenha a lista na entrada.
// Só filtrar chamadas internas de renderAll. Manter as chamadas diretas de renderStudents.
module.exports = html => trocar(html, "const mapa={renderWeek:['week'],",
  "const mapa={renderStudents:['students'],renderWeek:['week'],");
