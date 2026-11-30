'use strict';

// Gera o pacote 1.12.322 / 428 (sem assinatura) a partir do 1.12.320 / 426 (referência assinada; SHA-256 conferido,
// registro ainda pendente de merge nas PRs #69/#71).
//
// Pedido: Tiago reportou "Urgente" (30/11/2026, dois prints) que a tela "Alunos para aprovar" (professor.html) está
// mostrando "Não foi possível carregar os cadastros." / "O cadastro online ainda não permite esta operação. Confira
// as permissões do Firebase.", mesmo com 1 cadastro aguardando aprovação (aviso "1 aluno aguardando aprovação"
// aparece normalmente; só a lista de aprovação falha ao carregar).
//
// Causa raiz confirmada (não é hipótese): a única leitura em lista (getDocs) de todo o app fica em professor.html,
// dentro do script sem id `data-agenda-registration` (função minificada U()):
//   o.getDocs(o.query(o.collection(o.db,"usuarios"), o.where("professorId","==",e)))
// Essa query NUNCA mudou (existe desde o 1.12.283, "Alunos para aprovar") e sempre filtrou perfil==="aluno" só
// depois, em JavaScript, no cliente (`.filter(t=>t.perfil==="aluno"&&t.professorId===e)`).
// As regras publicadas em 28/11 (PR #72) passaram a exigir, para `allow list` em /usuarios/{uid}:
//   allow list: if teacher() && relatedStudent(resource.data);
//   function relatedStudent(data) { return data.perfil=="aluno" && data.professorId==TEACHER; }
// Para uma query de lista, o Firestore não filtra o resultado pela regra — ele precisa PROVAR, só pelos filtros da
// própria query, que todo documento que ela poderia alcançar passaria na regra ("regras não são filtros": é doc
// oficial do Firestore). Como a query só tem where("professorId","==",e) e não tem where("perfil","==","aluno"),
// o Firestore não consegue provar isso (em tese um documento com professorId==e e perfil!=="aluno" poderia existir)
// e nega a lista inteira com permission-denied — é exatamente esse código que professor.html mapeia para a frase
// "O cadastro online ainda não permite esta operação. Confira as permissões do Firebase." (função k(t) do arquivo).
// A própria suíte de testes do PR #72 (firebase/security/test/firestore.test.cjs, linha 79) já valida como correta
// a query COM os dois filtros — só o código real de professor.html nunca foi atualizado para usar essa forma.
// Antes de 28/11 isso nunca deu problema porque a regra antiga de `list` não dependia de `perfil`.
//
// Só em professor.html, dentro do mesmo script sem id (`data-agenda-registration`), função U(): a query passa a
// incluir também where("perfil","==","aluno"), igual à que a suíte de segurança já espera. Duas condições de
// igualdade em campos diferentes não exigem índice composto novo no Firestore.
//
// Não muda: index.html, avaliacoes.html, cadastro.html (idênticos byte a byte ao 1.12.320); dentro de
// professor.html, nada além da query descrita acima — o resto da tela de cadastro online, o fluxo de aprovação em
// si (S/E), treino, descanso, cronômetros, alarmes, financeiro, login, mascotes e as regras do Firestore
// (firebase/firestore.rules) continuam exatamente como estão. Esta mudança é só no código do app (como ele monta a
// consulta), não na configuração do Firebase nem nos dados de alunos.
//
// Uso: node tools/gerar-corrigir-lista-aprovacao-1.12.322.cjs [pacote-1.12.320.agenda.json] [saida.agenda.json]

const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

const version = '1.12.322';
const sequence = 428;
const title = 'Corrige lista de alunos para aprovar';
const summary = 'A lista de cadastros aguardando aprovação parava de carregar ("permissões do Firebase"). A consulta agora bate com a regra publicada.';
const notesText = 'Corrige a tela "Alunos para aprovar" (professor.html).\n\n'
  + 'Desde a publicação das regras de segurança do Firestore (28/11/2026), a lista de cadastros aguardando '
  + 'aprovação podia parar de carregar, mostrando "Não foi possível carregar os cadastros." e "O cadastro online '
  + 'ainda não permite esta operação. Confira as permissões do Firebase." — mesmo com o aviso de "X aluno(s) '
  + 'aguardando aprovação" aparecendo normalmente.\n\n'
  + 'Causa: a consulta ao Firestore que busca os cadastros só filtrava pelo professor, e deixava o filtro de '
  + '"é aluno" para depois, no aparelho. A regra de segurança publicada exige que os dois filtros já venham na '
  + 'própria consulta para conseguir autorizar a lista inteira. Sem isso, o Firestore nega a lista toda, mesmo '
  + 'quando o professor tem permissão para ver aqueles cadastros.\n\n'
  + 'A correção ajusta só essa consulta, no aplicativo. Não muda nenhuma configuração do Firebase, nenhuma regra '
  + 'de segurança, nem como os cadastros são aprovados, salvos ou vinculados à agenda.\n\n'
  + 'Inclui tudo do 1.12.320 e deve ser instalado no lugar dele.';
const APP_ID = 'com.tiagolima.agendapersonal';
const SOURCE_NAME = 'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json';
const SOURCE_SHA256 = 'd61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400';
const TARGET_NAME = 'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json';
const count = (text, part) => text.split(part).length - 1;
const sha256 = data => createHash('sha256').update(data).digest('hex');

const OLD_QUERY = 'o.collection(o.db,"usuarios"),o.where("professorId","==",e)';
const NEW_QUERY = 'o.collection(o.db,"usuarios"),o.where("professorId","==",e),o.where("perfil","==","aluno")';

function editProfessor(html) {
  for (const needed of [
    '<script data-agenda-registration>',
    'o.getDocs(o.query(' + OLD_QUERY + '))',
    '.filter(t=>t.perfil==="aluno"&&t.professorId===e)',
  ]) assert.ok(count(html, needed) >= 1, 'Dependência ausente no 1.12.320 (professor.html): ' + needed);
  assert.equal(count(html, OLD_QUERY), 1, 'A consulta não é única em professor.html');
  assert.equal(count(html, NEW_QUERY), 0, 'O 1.12.320 já tem a consulta corrigida');
  return html.replace(OLD_QUERY, () => NEW_QUERY);
}
function makeUpdate(source) {
  assert.equal(source.format, 1);
  assert.equal(source.appId, APP_ID);
  assert.equal(source.version, '1.12.320');
  assert.equal(source.sequence, 426);
  assert.equal(sequence, source.sequence + 2, 'sequência esperada = referência + 2 (1.12.321 já ocupa +1)');
  assert.equal(sequence - 106, Number(version.split('.')[2]), 'A regra do projeto: sequência = número da versão + 106');
  assert.ok(summary.length <= 200, 'resumo: ' + summary.length);
  assert.ok(notesText.length <= 4000, 'notas: ' + notesText.length);
  const { agendaSignature, ...original } = source;
  const files = { ...original.files, 'professor.html': editProfessor(original.files['professor.html']) };
  return { ...original, files, version, sequence, notes: notesText, update: { category: 'general', title, summary } };
}
function loadSource(file) {
  const bytes = readFileSync(file);
  assert.equal(sha256(bytes), SOURCE_SHA256, 'O arquivo não é o pacote 1.12.320 da referência (SHA-256 diferente): ' + file);
  return JSON.parse(bytes.toString('utf8'));
}
if (require.main === module) {
  const [, , sourceFile = SOURCE_NAME, targetFile = TARGET_NAME] = process.argv;
  const payload = JSON.stringify(makeUpdate(loadSource(sourceFile)), null, 2) + '\n';
  writeFileSync(targetFile, payload, { encoding: 'utf8', flag: 'wx' });
  console.log(targetFile + ' ' + sha256(Buffer.from(payload, 'utf8')));
}
module.exports = { makeUpdate, loadSource, editProfessor, version, sequence, TARGET_NAME, SOURCE_NAME, OLD_QUERY, NEW_QUERY };
