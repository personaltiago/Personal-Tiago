'use strict';
// Confere, antes de publicar o site do aluno, que o arquivo assinado baixado é exatamente o pacote aprovado e assinado da cadeia:
// a versão está no manifesto com "aprovado" e "assinado" = sim, o proposto da main tem o SHA-256 do manifesto e o assinado, sem a
// assinatura, é idêntico ao proposto. Uso: node site-aluno/conferir-pacote.cjs <versao> <assinado.agenda.json>  → imprime a tag.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const RAIZ = path.resolve(__dirname, '..');
const [versao, assinadoPath] = process.argv.slice(2);
const falha = m => { console.error('REPROVADO: ' + m); process.exit(1); };
if (!/^\d+\.\d+\.\d+$/.test(versao || '') || !assinadoPath) falha('uso: conferir-pacote.cjs <versao> <assinado.agenda.json>');
const manifesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'equipe/canonico/manifesto.json'), 'utf8'));
const p = (manifesto.pacotes || []).find(x => x.versao === versao && x.tipo === 'pacote-completo');
if (!p) falha('versão fora da cadeia do manifesto');
if (!/^sim/.test(p.status?.aprovado || '') || !/^sim/.test(p.status?.assinado || '')) falha('versão não está aprovada e assinada');
const tag = (String(p.status.assinado).match(/conteudo-\d+-\d+/) || [])[0];
if (!tag) falha('sem pré-lançamento registrado');
// pacotes antigos foram tirados da raiz em 08/12/2026 (equipe/pacotes-antigos/); a versão em publicação costuma estar na raiz
const propostoCaminho = [path.join(RAIZ, p.arquivo), path.join(RAIZ, 'equipe/pacotes-antigos', p.arquivo)].find(f => fs.existsSync(f));
if (!propostoCaminho) falha('proposto da main não encontrado (nem na raiz, nem em equipe/pacotes-antigos)');
const propostoTexto = fs.readFileSync(propostoCaminho);
if (crypto.createHash('sha256').update(propostoTexto).digest('hex') !== p.sha256) falha('proposto da main difere do manifesto');
const {agendaSignature, ...semAssinatura} = JSON.parse(fs.readFileSync(assinadoPath, 'utf8'));
if (typeof agendaSignature !== 'string' || agendaSignature.length < 100) falha('arquivo sem assinatura');
if (JSON.stringify(semAssinatura) !== JSON.stringify(JSON.parse(propostoTexto))) falha('assinado difere do proposto aprovado');
console.log(tag);
