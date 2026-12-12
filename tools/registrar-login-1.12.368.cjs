'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const L=require('../equipe/canonico/lib.cjs');
const {BASE,OUT}=require('./gerar-login-1.12.368.cjs');
process.chdir(require('node:path').resolve(__dirname,'..'));
const base=L.lerJson(BASE),p=L.lerJson(OUT),manifest=L.lerJson('equipe/canonico/manifesto.json');
assert.equal(manifest.referencia.versao_efetiva,'1.12.367');
const antes=L.blocos(base.files['index.html']),depois=L.blocos(p.files['index.html']);
const changes=[...antes].filter(([id,b])=>depois.get(id)?.hash!==b.hash);
assert.deepEqual(changes.map(([id])=>id),['ap-student-ui']);
for(const name of ['professor.html','cadastro.html','avaliacoes.html'])assert.equal(p.files[name],base.files[name]);
const sha=L.sha256Bytes(fs.readFileSync(OUT));
fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/1.12.368.json',JSON.stringify({versao:p.version,sequencia:p.sequence,titulo:p.update.title,
  base:{referencia:manifest.referencia.id,impressao:manifest.referencia.impressao},
  pedido:'11/12/2026: usuário relatou falha após atualização: window.APstudentUI.activate indefinido. Correção da regressão da publicação já autorizada nesta conversa (Pode mesclar; Pode publicar para os alunos).',
  aprovado_por:'Usuário nesta conversa: correção e publicação da atualização dos alunos; sem ampliar o escopo.',
  gerador:'tools/gerar-login-1.12.368.cjs',alteracoes:changes.map(([id,b])=>({pagina:'index.html',id,antes:b.hash,depois:depois.get(id).hash,motivo:'Declara localmente os dois auxiliares da meta, antes das atribuições em modo estrito, permitindo concluir a inicialização de APstudentUI.'})),remocoes:[],reversoes:[]},null,2)+'\n');
const status=L.lerJson('equipe/canonico/status-pacotes.json');
status.pacotes['1.12.367'].publicado='sim: workflow Publicar site do aluno, execução 48888165020; /versao.json confirmado em 11/12/2026 com 1.12.367/473. Regressão de inicialização relatada pelo usuário e reproduzida no navegador.';
status.pacotes[p.version]={proposto:'sim: correção de inicialização sobre 1.12.367; SHA-256 '+sha,aprovado:'sim: publicação da atualização dos alunos autorizada pelo usuário nesta conversa, incluindo a correção da regressão relatada.',assinado:'não',publicado:'não',instalado:'não',validado:'não'};
fs.writeFileSync('equipe/canonico/status-pacotes.json',JSON.stringify(status,null,2)+'\n');
const file='equipe/canonico/gerar-manifesto.cjs';let text=fs.readFileSync(file,'utf8');
const line=text.split('\n').find(x=>x.includes("['1.12.367',"));assert(line);assert(!text.includes("['1.12.368',"));
text=text.replace(line,line+'\n'+`  ['1.12.368', '${OUT}', '${sha}', 'main'],`);fs.writeFileSync(file,text);
const estado='equipe/ESTADO.md',old=fs.readFileSync(estado,'utf8');
if(!old.includes('correção da inicialização do aluno, 1.12.368/474'))fs.writeFileSync(estado,old.replace('# Agenda Personal — ESTADO','# Agenda Personal — ESTADO\n\n**11/12/2026 (ChatGPT): correção da inicialização do aluno, 1.12.368/474.** O erro de APstudentUI.activate relatado após a publicação foi reproduzido: exLoadGoalText sem declaração interrompe ap-student-ui. Só esse bloco muda, declarando dois auxiliares locais; layout e demais páginas preservados. Base assinada 1.12.367; SHA-256 novo '+sha+'. Teste de navegador com controle negativo, ativação fictícia e metas por série, além da regressão no CI. Publicação já autorizada nesta conversa; status só atualizado após evidência. Não testado em iPhone físico. Instalação pelo site após assinatura; reversão por nova versão, sem limpar dados. Relatório: equipe/relatorios/2026-12-11-chatgpt-inicializacao-aluno.md.'));
console.log('Registrado',sha);
