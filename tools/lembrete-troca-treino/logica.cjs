'use strict';
// Regra do lembrete de troca de treino. Pura: não lê localStorage nem o DOM.
// Referência: a data de início da ficha ativa mais recente (startDate, AAAA-MM-DD).
// Cadência: 0 (desligado), 1, 2 ou 3 meses.

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function somarMeses(iso, meses) {
  const [y, m, d] = iso.split('-').map(Number);
  const total = (m - 1) + meses;
  const ano = y + Math.floor(total / 12);
  const mes = total % 12;                       // 0..11
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);              // 31/01 + 1 mês = 28/02 (ou 29)
  return [ano, String(mes + 1).padStart(2, '0'), String(dia).padStart(2, '0')].join('-');
}

function fichaAtiva(planos, arquivada) {
  return (planos || [])
    .filter(p => p && ISO.test(p.startDate || '') && !arquivada(p))
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0] || null;
}

function proximaTrocaTreino({ planos, cadenciaMeses, hoje, arquivada }) {
  const meses = Number(cadenciaMeses) || 0;
  if (![0, 1, 2, 3].includes(meses) || meses === 0) return null;
  const ficha = fichaAtiva(planos, arquivada);
  if (!ficha) return null;
  const vence = somarMeses(ficha.startDate, meses);
  return { fichaId: ficha.id, inicio: ficha.startDate, vence, atrasado: vence <= hoje };
}

module.exports = { somarMeses, fichaAtiva, proximaTrocaTreino };
