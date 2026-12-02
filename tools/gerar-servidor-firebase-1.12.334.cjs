'use strict';

// Gera o pacote 1.12.334 / 440 (sem assinatura) a partir da referência 1.12.333 / 439.
//
// Pedido (Tiago, chat, 02/12/2026 14:00–14:27): "não quero ser mais refém do chat… quero me libertar do chat". Etapa 1 da saída
// do servidor do ChatGPT Sites, com autorização expressa para o Firebase ("autorizo o Firebase para a etapa 1", 14:24).
// O Tiago aceitou perder o histórico antigo que só existe no servidor do ChatGPT (14:24: "o máximo que pode perder é o negócio
// antigo… os alunos sabem que é um aplicativo teste").
//
// O que faz: põe no começo do <head> de index.html, professor.html e cadastro.html o bloco ap-servidor-firebase
// (tools/servidor-firebase/ponte.js). Ele atende, no próprio aparelho e com o token do Firebase do usuário, as rotas
// /api/student-workout(s), /api/student-evolution, /api/feedback-request|inbox|submit e /api/teacher-agenda, lendo e gravando
// no Firestore (regras em firebase/firestore.rules), com as mesmas respostas do servidor antigo. Fotos, áudios, publicação e
// instalador continuam no servidor antigo (etapas seguintes). Nenhum outro bloco muda; o restante do app não percebe a troca.
//
// Uso: node tools/gerar-servidor-firebase-1.12.334.cjs [pacote-1.12.333.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.334';
const SEQUENCE = 440;
const TITLE = 'Treinos, evolução e feedback saem do servidor do ChatGPT';
const SUMMARY = 'Treinos enviados, evolução, feedback e a sincronização do professor passam a ficar no Firebase do Agenda Personal.';
const NOTES = 'Os treinos que o aluno registra, a evolução, os pedidos e as respostas de feedback e a sincronização da conta do professor deixam de ficar no servidor do ChatGPT e passam a ficar no Firebase do próprio Agenda Personal.\n\n'
  + 'Nada muda na tela. Na primeira sincronização depois de instalar, a agenda do professor é enviada para o Firebase; os históricos que existiam só no servidor antigo não são copiados (combinado com o Tiago).\n\n'
  + 'Fotos de progresso, áudios do treino e a publicação de atualizações continuam como estão por enquanto. Inclui tudo do 1.12.333 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const PONTE = fs.readFileSync(path.join(__dirname, 'servidor-firebase', 'ponte.js'), 'utf8');
assert.ok(!PONTE.includes('</script'), 'a ponte não pode conter </script');
const BLOCO = '<script id="ap-servidor-firebase">' + PONTE + '</script>';
const PAGINAS = ['index.html', 'professor.html', 'cadastro.html'];

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  assert.equal(base.version, '1.12.333');
  const files = { ...base.files };
  for (const pagina of PAGINAS) {
    const html = files[pagina];
    assert.ok(!html.includes('id="ap-servidor-firebase"'), pagina + ': a ponte já existe');
    const i = html.search(/<head>/i);
    assert.ok(i >= 0, pagina + ': <head> não encontrado');
    const fim = i + '<head>'.length;
    files[pagina] = html.slice(0, fim) + BLOCO + html.slice(fim);
  }
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY }, files };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.333-Evolucao-Primeira-Carga-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.334-Servidor-Firebase-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
