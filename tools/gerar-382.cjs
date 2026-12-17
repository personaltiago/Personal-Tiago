'use strict';
// Gera o pacote 1.12.382 (sem assinatura) a partir da referência 1.12.381/487, montada por equipe/canonico/lib.cjs como o CI.
// Pedido do Tiago (17/12/2026, prints do "Editar perfil" de uma aluna): "tô tentando atualizar o nome da aluna ... quando ela
// salva não fica salvo o nome dela não muda". Decisão dele, depois do diagnóstico: "se quando ela fazer o cadastro ela errar
// o número de telefone ou errar o próprio nome ... ela pode ir lá e mudar depois e aí eu recebo normal" e "Pode fazer o
// pacote 1.12.382".
// Causa: no app conectado, profileData (ap-student-ui) sempre usa nome, nascimento, e-mail e telefone da área publicada pelo
// professor; o que o aluno salvava ficava só no aparelho e não aparecia. E as regras do Firestore não deixavam o aluno
// aprovado alterar o próprio cadastro.
// Muda (dois blocos novos, nenhum bloco existente alterado):
//  - index.html, ap-aluno-corrige-cadastro (logo depois de ap-student-accounts): o "Editar perfil" do aluno grava nome,
//    nascimento e telefone em usuarios/{uid} (com dadosAlteradosEm do servidor) e o perfil passa a mostrá-los; e-mail travado.
//  - professor.html, ap-cadastro-aluno-recebe (logo depois do bloco data-ap-student-area): a agenda recebe a correção e,
//    depois dela, leva ao cadastro do aluno as mudanças que o professor fizer nesses três dados.
// Depende de firebase/firestore.rules (mesmo PR): sem as regras publicadas, o aluno vê "O servidor ainda não aceita esta
// correção" e nada muda.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const lib = require('../equipe/canonico/lib.cjs');
const VERSION = '1.12.382', SEQUENCE = 488, BASE_VERSION = '1.12.381', BASE_SEQUENCE = 487;
const ARQUIVO = 'AgendaPersonal-1.12.382-Aluno-Corrige-Cadastro-Para-Revisar.agenda.json';
const TITLE = 'Aluno corrige o próprio cadastro';
const SUMMARY = 'No Editar perfil, o aluno corrige nome, nascimento e telefone; a correção vai para o cadastro e chega na agenda do professor.';
const NOTES = 'Aluno: no Perfil → Editar perfil, nome, nascimento e telefone agora são corrigidos de verdade no cadastro (antes a tela dizia "Perfil atualizado", mas o nome não mudava). O e-mail é o login e fica travado. Sem internet, aparece um aviso e nada muda.\n\n'
  + 'Professor: quando um aluno corrige o cadastro, a agenda recebe a correção (nome, WhatsApp e nascimento), com aviso e registro no histórico. Se depois você mudar esses dados na agenda, a mudança também vai para o app do aluno.\n\n'
  + 'Precisa das regras novas do Firebase publicadas antes. Não muda treino, descanso, alarmes, financeiro, login nem fotos. Inclui tudo do 1.12.381.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const ler = nome => fs.readFileSync(path.join(__dirname, 'cadastro-aluno-382', nome), 'utf8').replace(/\n+$/, '');
function inserirDepois(html, marcaInicio, bloco, separador) {
  assert.equal(html.split(marcaInicio).length, 2, marcaInicio + ' precisa aparecer uma vez');
  const i = html.indexOf(marcaInicio), fim = html.indexOf('</script>', i) + '</script>'.length;
  assert(fim > i + marcaInicio.length);
  return html.slice(0, fim) + separador + bloco + html.slice(fim);
}
function gerar(base) {
  assert.equal(base.version, BASE_VERSION); assert.equal(base.sequence, BASE_SEQUENCE);
  const files = { ...base.files };
  const aluno = ler('aluno.js'), professor = ler('professor.js');
  for (const codigo of [aluno, professor]) assert(!/<\/script/i.test(codigo));
  for (const id of ['ap-aluno-corrige-cadastro', 'ap-cadastro-aluno-recebe'])
    for (const f of Object.keys(files)) assert(!files[f].includes('id="' + id + '"'), id + ' já existe em ' + f);
  files['index.html'] = inserirDepois(files['index.html'], '<script id="ap-student-accounts">', '<script id="ap-aluno-corrige-cadastro">' + aluno + '</script>', '');
  files['professor.html'] = inserirDepois(files['professor.html'], '<script data-ap-student-area>', '<script id="ap-cadastro-aluno-recebe">' + professor + '</script>', '\n');
  for (const f of ['avaliacoes.html', 'cadastro.html']) assert.equal(files[f], base.files[f]);
  const { agendaSignature, ...resto } = base;
  return { ...resto, files, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY } };
}
function referencia() { return lib.referenciaEfetiva(JSON.parse(fs.readFileSync(path.join(lib.RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'))); }
if (require.main === module) {
  const destino = path.join(lib.RAIZ, ARQUIVO);
  const json = JSON.stringify(gerar(referencia()));
  fs.writeFileSync(destino, json, { flag: process.argv.includes('--sobrescrever') ? 'w' : 'wx' });
  console.log(destino, crypto.createHash('sha256').update(json).digest('hex'), json.length);
}
module.exports = { gerar, referencia, sha, ARQUIVO };
