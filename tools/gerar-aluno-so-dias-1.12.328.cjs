'use strict';

// Gera o pacote 1.12.328 / 434 (sem assinatura) a partir da referência 1.12.327 / 433.
//
// Pedido (Tiago, chat, 01/12/2026 13:20), com print de um iPhone de aluno em "Meus treinos": "Ainda tá aparecendo a segunda e
// terça e ABC". No 1.12.324 o app do aluno passou a abrir em "Seg. a sex.", mas manteve o seletor "Organização: Treinos A–E /
// Seg. a sex." e respeitava a escolha antiga do aluno (quem tinha escolhido A–E continuava em A–E, como no print).
//
// O que muda (index.html, só o bloco ap-student-ui):
//  - "Meus treinos" fica sempre por dia da semana; o seletor "Organização" some.
//  - Nenhum "Treino A/B/C" nos cartões: o título é o dia; embaixo, o nome do treino e da ficha. Treino sem dia (do 8º em
//    diante) aparece em "Sem dia definido", com o título "Sem dia definido".
//  - A visão por dia já mostra sábado/domingo quando há treino neles e lista os treinos sem dia, então nenhum treino some.
// Não muda o professor, a execução do treino, o descanso nem a sincronização.
//
// Uso: node tools/gerar-aluno-so-dias-1.12.328.cjs [pacote-1.12.327.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.328';
const SEQUENCE = 434;
const TITLE = 'Meus treinos do aluno só por dia da semana';
const SUMMARY = 'Em Meus treinos, o aluno vê os treinos só pelos dias da semana: sai a opção Treinos A–E e o "Treino A/B/C" dos cartões.';
const NOTES = 'Meus treinos do aluno agora é sempre organizado por dia da semana: a opção "Treinos A–E" saiu, e os cartões mostram o dia e o nome do treino, sem "Treino A/B/C". Sábado e domingo aparecem quando têm treino, e treinos sem dia aparecem em "Sem dia definido"; nenhum treino some. O aluno continua podendo abrir qualquer treino.\n\n'
  + 'Não muda o app do professor, a execução do treino, o descanso nem a sincronização. Inclui tudo do 1.12.327 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

function substituirUnico(texto, de, para, descricao) {
  const n = texto.split(de).length - 1;
  if (n !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${n}`);
  return texto.split(de).join(para);
}

function corrigirIndexHtml(html) {
  html = substituirUnico(html, 'renderWorkoutsWeekMode(),el("wsOrganize").hidden=!0;',
    'wsMode="days",renderWorkoutsWeekMode(),el("wsOrganize").hidden=!0;{const v=el("wsModeLetters")?.closest(".ws-view-switch");v&&(v.hidden=!0,v.style.display="none")}',
    'ap-student-ui: sempre por dia, sem o seletor');
  html = substituirUnico(html, 'htmlSafe(n&&null!==o?s[o]:"Treino "+t)', 'htmlSafe(null!==o?s[o]:"Sem dia definido")', 'ap-student-ui: título do cartão');
  html = substituirUnico(html, 'htmlSafe((n?"Treino "+t+" · ":"")+e.planName)', 'htmlSafe(e.planName)', 'ap-student-ui: linha da ficha');
  return html;
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': corrigirIndexHtml(base.files['index.html']) } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.327-Dupla-Com-Nomes-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.328-Aluno-So-Dias-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
