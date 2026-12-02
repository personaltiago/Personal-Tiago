'use strict';
// Gera o 1.12.337 a partir da referência 1.12.336: acrescenta só o bloco ap-sem-imagem-fundo no index.html.
// Pedido (Tiago, chat, 02/12/2026 19:06–19:15, com print da Personalização do aluno): "tem alguma coisa ali embaixo… um tema de fundo,
// a gente clicava e não dava nada, então já elimina". Esconde a linha "Imagem de fundo" da Personalização (botão openBackgrounds()).
// Não apaga código nem preferência salva: só deixa de mostrar a opção. Reverter = reinstalar o 1.12.336.
// Não mexe em descanso, cronômetros, alarmes, notificações, Firebase, login, financeiro nem mascotes.
// Uso: node tools/gerar-sem-imagem-fundo-1.12.337.cjs [pacote-1.12.336.agenda.json] [saida.agenda.json]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const VERSION = '1.12.337', SEQUENCE = 443;
const TITLE = 'Personalização sem a opção Imagem de fundo';
const SUMMARY = 'A opção Imagem de fundo, que não fazia nada, saiu da Personalização.';
const NOTES = 'Na Personalização, a opção Imagem de fundo saiu: ela abria uma escolha que não mudava nada no app.\n\n'
  + 'As outras opções (foto de perfil, tema, cores, modo claro ou escuro, ícones e o resto) continuam iguais.\n\n'
  + 'Não muda o treino, o descanso, o login, o financeiro nem os dados. Inclui tudo do 1.12.336 e deve ser instalado no lugar dele.';
// Esconde com estilo na própria linha (vence regras de tela com id que também usam !important).
const BLOCO = '<script id="ap-sem-imagem-fundo">/* 1.12.337: esconde "Imagem de fundo" da Personalização (Tiago, 02/12/2026). */'
  + '(function(){function e(){for(var b of document.querySelectorAll(\'[onclick="openBackgrounds()"],#bgDialog\'))b.style.setProperty("display","none","important")}'
  + 'document.readyState==="loading"?document.addEventListener("DOMContentLoaded",e,{once:true}):e()})();</script>';
function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  assert.equal(base.version, '1.12.336');
  const index = base.files['index.html'];
  assert.equal((index.match(/onclick="openBackgrounds\(\)"/g) || []).length, 1, 'botão Imagem de fundo não encontrado');
  assert.ok(!index.includes('id="ap-sem-imagem-fundo"'));
  const fim = index.indexOf('</head>');
  assert.ok(fim > 0);
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': index.slice(0, fim) + BLOCO + index.slice(fim) } };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.336-Publicar-Pelo-GitHub-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.337-Sem-Imagem-De-Fundo-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
