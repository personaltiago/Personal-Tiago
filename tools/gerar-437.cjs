'use strict';
// Gera o pacote completo 1.12.437/543 (sem assinatura): a 1.12.436/542 com o manequim do aluno seguindo o sexo do cadastro ou da ficha.
// Muda três blocos já existentes, sem bloco novo. Uso: node tools/gerar-437.cjs [--conferir | --para <arquivo>]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.437', SEQUENCIA = 543, NOME = 'AgendaPersonal-1.12.437-Manequim-Por-Sexo-Para-Revisar.agenda.json', ALUNO = 'index.html', PROF = 'professor.html';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json')), REF = {arquivo: 'AgendaPersonal-1.12.436-Partes-Dos-Musculos-Para-Revisar.agenda.json', versao_efetiva: '1.12.436', sequencia_efetiva: 542};
const base = L.lerJson(path.join(L.RAIZ, REF.arquivo)); assert.equal(L.sha256Bytes(fs.readFileSync(path.join(L.RAIZ, REF.arquivo))), m.pacotes.find(p => p.arquivo === REF.arquivo).sha256);
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
// troca um trecho, que precisa existir uma vez só, dentro de um bloco
const mudar = (html, id, antes, depois) => { const a = `<script id="${id}">`, i = html.indexOf(a); assert(i >= 0 && html.indexOf(a, i + 1) < 0, 'bloco ausente ou repetido: ' + id); const f = html.indexOf('</script>', i), b = html.slice(i, f); assert.equal(b.split(antes).length, 2, 'trecho ausente ou repetido em ' + id); return html.slice(0, i) + b.replace(antes, () => depois) + html.slice(f); };
let aluno = base.files[ALUNO], prof = base.files[PROF];
// 1) aluno: o manequim segue o sexo que o professor envia, depois o do cadastro; sem nenhum, a aparência escolhida no app, como antes
aluno = mudar(aluno, 'ap-workout-muscle-preview', 'A.APWorkoutMuscles=Object.freeze({identify:u,render:', 'const G=()=>{const l=A.__AP_STUDENT_CONTEXT;for(const A of[l?.area?.profile?.gender,l?.profile?.gender]){if("Masculino"===A)return"male";if("Feminino"===A)return"female"}return"function"==typeof currentProfileGender&&"Masculino"===currentProfileGender()?"male":"female"};A.APWorkoutMuscles=Object.freeze({genero:G,identify:u,render:');
aluno = mudar(aluno, 'ap-workout-muscle-preview', 'X="function"==typeof currentProfileGender&&"Masculino"===currentProfileGender()?"male":"female",M=', 'X=G(),M=');
aluno = mudar(aluno, 'ap-musculos-corpo', "const genero = typeof currentProfileGender === 'function' && currentProfileGender() === 'Masculino' ? 'male' : 'female';", 'const genero = APWorkoutMuscles.genero();');
// 2) professor: aluno sem sexo no cadastro leva o do PDF importado ou o das fichas dele, se todas disserem o mesmo
prof = mudar(prof, 'ap-musculos-cadastro', 'makeArea = function (estado) {\n      const area = publicar.apply(this, arguments);\n', `makeArea = function (estado, aluno) {
      const area = publicar.apply(this, arguments);
      if (area?.profile && !area.profile.gender) {
        const fichas = [...new Set((estado?.workoutPlans || []).filter(p => p.studentId === aluno?.id).map(p => p.sex).filter(Boolean))], sexo = aluno?.importedTrainingProfile?.sex || (fichas.length === 1 ? fichas[0] : '');
        area.profile.gender = {feminino: 'Feminino', masculino: 'Masculino'}[String(sexo).toLowerCase()] || '';
      }
`);

const MOTIVOS = {
  [ALUNO]: {'ap-workout-muscle-preview': 'O corpo dos cartões de treino segue o sexo enviado pelo professor, depois o do cadastro; sem nenhum, a aparência escolhida no app, como antes. Os músculos marcados são os mesmos.', 'ap-musculos-corpo': 'A aba Músculos usa a mesma regra dos cartões para escolher o corpo.'},
  [PROF]: {'ap-musculos-cadastro': 'Aluno sem sexo no cadastro leva na área dele o sexo do PDF importado ou das fichas (só se todas disserem o mesmo). Cadastro preenchido, inclusive "Prefiro não informar", não muda.'}};
const alteracoes = [];
for (const [pagina, novo] of [[ALUNO, aluno], [PROF, prof]]) {
  const A = L.blocos(base.files[pagina]), B = L.blocos(novo), mudou = [...B].filter(([id, b]) => A.get(id)?.hash !== b.hash).map(([id]) => id);
  for (const id of A.keys()) assert(B.has(id), 'bloco perdido: ' + id);
  assert.deepEqual([...mudou].sort(), Object.keys(MOTIVOS[pagina]).sort(), 'mudou algo fora do combinado em ' + pagina);
  for (const id of Object.keys(MOTIVOS[pagina])) alteracoes.push({pagina, id, antes: A.get(id)?.hash ?? null, depois: B.get(id).hash, motivo: MOTIVOS[pagina][id]});
}
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Manequim do treino:\n• Nos cartões de treino e na aba Músculos, o corpo desenhado agora segue o cadastro: masculino para homem e feminino para mulher.\n• Os músculos marcados continuam os mesmos.',
  update: {category: 'general', title: 'Manequim masculino e feminino', summary: 'O corpo desenhado no treino segue o cadastro do aluno. Os músculos marcados continuam os mesmos.'},
  files: {...base.files, [ALUNO]: aluno, [PROF]: prof}};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  const para = process.argv.indexOf('--para');
  if (para > 0) fs.writeFileSync(path.resolve(process.argv[para + 1]), json);
  else if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 02/01/2027: "eu quero que você usa o manequim masculino para homem e um manequim feminino para mulher não vai mudar em nada só vai mudar o formato do manequim".',
      aprovado_por: 'Tiago, 02/01/2027, depois das telas: "Sim", à pergunta "Posso mesclar e assinar a 1.12.437, publicar no site dos alunos e te mandar o link para instalar no seu app?".',
      observacao: 'Pacote completo, e não correção por área, porque muda o site do aluno, que só publica pacote completo.',
      gerador: 'tools/gerar-437.cjs sobre a referência 1.12.436/542',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
