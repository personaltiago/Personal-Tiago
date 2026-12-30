'use strict';
// Gera o pacote completo 1.12.423/529 (sem assinatura): a REFERÊNCIA 1.12.422/528 com um bloco novo de estilo em index.html, ap-login-foto-css.
// O login passa a rolar em tela pequena ou deitada, e a janela "Sua foto de perfil" fica arrumada. Pacote completo porque o site dos alunos só publica pacote completo.
// Uso: node tools/gerar-423.cjs [--conferir]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../equipe/canonico/lib.cjs');
const VERSAO = '1.12.423', SEQUENCIA = 529, NOME = 'AgendaPersonal-1.12.423-Login-E-Janela-Da-Foto-Para-Revisar.agenda.json';
const m = L.lerJson(path.join(L.RAIZ, 'equipe/canonico/manifesto.json'));
const REF = {arquivo: 'AgendaPersonal-1.12.422-Letras-E-Personalizacao-Para-Revisar.agenda.json', versao_efetiva: '1.12.422', sequencia_efetiva: 528};
const base = L.referenciaEfetiva({...m, referencia: {...REF, sha256: m.pacotes.find(p => p.arquivo === REF.arquivo).sha256}});
assert(!base.agendaSignature); assert.equal(base.version, REF.versao_efetiva); assert.equal(base.sequence, REF.sequencia_efetiva);
const PAGINA = 'index.html', html = base.files[PAGINA], ID = 'ap-login-foto-css', FIM = '</body></html>', estilo = fs.readFileSync(path.join(__dirname, 'login-foto-423/estilo.css'), 'utf8');
assert(html.trimEnd().endsWith(FIM) && !html.includes(ID)); assert(!/<\/style/i.test(estilo));
const regras = [...estilo.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(r => [r[1].trim(), r[2]]); assert(regras.length >= 6);
for (const [sel, corpo] of regras) assert(sel.startsWith('#profilePhotoDialog#profilePhotoDialog') || (sel === 'body[data-view=login] .login' && corpo === 'position:relative;inset:auto'), 'fora do combinado: ' + sel);
const i = html.lastIndexOf(FIM), novo = html.slice(0, i) + `<style id="${ID}">` + estilo + '</style>' + html.slice(i), files = {...base.files, [PAGINA]: novo};
const A = L.blocos(html), B = L.blocos(novo); for (const [id, a] of A) if (id !== L.FORA) assert.equal(B.get(id).hash, a.hash, 'bloco fora do combinado: ' + id); assert.equal(B.size, A.size + 1);
const alteracoes = [{pagina: PAGINA, id: ID, antes: null, depois: B.get(ID).hash, motivo: 'Bloco novo, só estilo. Login: em celular pequeno ou deitado, o botão "Entrar" e o aviso de erro ficavam fora da tela, sem rolagem; agora a página cresce com ele e rola. Conta, senha e "Lembrar de mim" não são tocados. Janela "Sua foto de perfil": o X volta ao canto, título e explicação de cada opção ficam em linhas separadas, "Ajustar recorte" só aparece quando há foto e a janela rola se não couber.'},
  {pagina: PAGINA, id: L.FORA, antes: A.get(L.FORA).hash, depois: B.get(L.FORA).hash, motivo: 'Só a marca do bloco novo, por último no documento. Sem o bloco, a página é idêntica, byte a byte, à da 1.12.422.'}];
const pacote = {...base, version: VERSAO, sequence: SEQUENCIA,
  notes: 'Login e foto de perfil:\n' +
    '• Em celular pequeno ou deitado, a tela de entrar agora sobe e desce com o dedo.\n' +
    '• O aviso de senha incorreta aparece por inteiro.\n' +
    '• A janela da foto de perfil ficou arrumada.',
  update: {category: 'general', title: 'Login e foto de perfil', summary: 'Em celular pequeno ou deitado, a tela de entrar agora sobe e desce com o dedo, e o aviso de senha incorreta aparece por inteiro. A janela da foto de perfil ficou arrumada.'},
  files};
const json = JSON.stringify(pacote), alvo = path.join(L.RAIZ, NOME), LIMITE = 24 * 1024 * 1024 - 2048; // 2 KB para a assinatura
assert(Buffer.byteLength(json) < LIMITE, 'acima de 24 MiB: o fluxo de assinatura e a tela "Publicar para os alunos" recusam');
module.exports = {NOME, pacote, base, alteracoes};
if (require.main === module) {
  if (process.argv.includes('--conferir')) assert.equal(fs.readFileSync(alvo, 'utf8'), json, 'o arquivo da raiz não é o gerado');
  else {
    assert.equal(m.referencia.arquivo, REF.arquivo, 'a referência mudou: refaça a autorização'); fs.writeFileSync(alvo, json);
    fs.writeFileSync(path.join(L.RAIZ, `equipe/canonico/alteracoes-autorizadas/${VERSAO}.json`), JSON.stringify({versao: VERSAO, sequencia: SEQUENCIA, titulo: pacote.update.title,
      base: {referencia: m.referencia.id, impressao: m.referencia.impressao},
      pedido: 'Tiago, 30/12/2026: "pode destravar o login e arrumar a janela da foto", depois de receber a lista do que a procura por telas travadas achou, a imagem do login e o aviso de que no login só mudaria a rolagem.',
      aprovado_por: 'O Tiago autorizou preparar a correção, inclusive no login; ainda não viu o resultado nem aprovou mesclar, assinar ou publicar esta versão.',
      observacao: 'O login é área protegida: muda só a posição da caixa, para a página rolar. Não mexe em autenticação, conta, sincronização, descanso, cronômetros, alarmes, notificações, Financeiro nem mascotes.',
      gerador: 'tools/gerar-423.cjs sobre a referência 1.12.422/528',
      alteracoes, remocoes: [], reversoes: []}, null, 2) + '\n');
  }
  console.log(NOME, L.sha256(json), Buffer.byteLength(json), 'a mais', Buffer.byteLength(json) - Buffer.byteLength(JSON.stringify(base)), 'sobram', LIMITE - Buffer.byteLength(json));
}
