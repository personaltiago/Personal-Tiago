'use strict';
// Gera a correção por área "pagamentos-baixa-na-hora" (agenda-patch/2, pagamentos/recibos) sobre a REFERÊNCIA do manifesto.
// Acrescenta trecho.js no fim de ap-pix-receipt em professor.html, o bloco que grava a baixa. O que já existe nele não muda.
// Uso: node tools/baixa-na-hora/gerar.cjs [--conferir]
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const L = require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const m = L.lerJson('equipe/canonico/manifesto.json'), ref = m.referencia;
// Fixa a base: se a referência mudar, o arquivo e a autorização precisam ser refeitos, nunca em silêncio.
assert.equal(ref.id, 'pacote-1-12-410-sincronizacao-mais-leve');
assert.equal(ref.impressao, '1bbba45550c1f548f77aed6070fa642e30ad17f8c1cc3cf8e7404b3be56bfa81');
const base = L.referenciaEfetiva(m), page = 'professor.html', id = 'ap-pix-receipt', html = base.files[page], b = L.blocos(html).get(id);
assert.equal(`${base.version}/${base.sequence}`, '1.12.410/516'); assert.equal(b.vezes, 1);
assert.equal(b.hash, '230982b8b151dd54f5581e1c2cde36af059c522e0ddef66e1a1b26edb05c0700');
const content = html.slice(b.inicio, b.fim) + '\n' + fs.readFileSync(path.join(__dirname, 'trecho.js'), 'utf8');
new vm.Script(content); assert(!/<\/script|<!--/i.test(content));
const changes = [{page, id, before: b.hash, after: L.sha256(content), content}];
const patch = {format: 'agenda-patch/2', appId: base.appId, bridgeVersion: 3, dataSchema: 4, id: 'pagamentos-baixa-na-hora',
  area: 'pagamentos', module: 'recibos', version: '1.0.0', title: 'Marcar pago vai para a conta na hora',
  notes: 'Marcar pago, Pix conferido, Marcar atraso e Retirar atraso passam a ser enviados à conta cerca de 1 segundo depois, como já acontece ao editar o cadastro do aluno. ' +
    'Antes só iam na consulta de 30 segundos ou quando o app voltava à tela: quem fechasse o app antes disso podia ver a mensalidade ainda em aberto no outro aparelho e registrar o pagamento de novo. ' +
    'Valores, vencimentos, mensagens e alarmes não mudam. Sem internet, a baixa continua guardada no aparelho e segue quando a conexão voltar. ' +
    'Só no app do professor. Não precisa de APK novo. Para sair, desinstale.', changes};
assert(patch.notes.length <= 700 && patch.title.length <= 90, 'notas ou título longos demais: ' + patch.notes.length);
const nome = 'AgendaPersonal-Pagamentos-Baixa-Na-Hora-Para-Revisar.agenda.json', bytes = JSON.stringify(patch);
if (process.argv.includes('--conferir')) {
  assert.equal(fs.readFileSync(nome, 'utf8'), bytes, nome + ' não é o que o gerador produz');
  console.log(nome + ' confere: ' + L.sha256(bytes));
} else {
  fs.writeFileSync(nome, bytes);
  fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/' + patch.id + '.json', JSON.stringify({base: {referencia: ref.id, impressao: ref.impressao},
    pedido: 'Tiago, 23/12/2026: "Pode preparar a correção do Marcar pago e abrir o PR", em resposta à pergunta do Claude: "Posso preparar a correção do "Marcar pago" no Financeiro, em rascunho, sem assinar nem instalar, e abrir um PR em rascunho com a correção do GitHub?"',
    aprovado_por: 'Tiago, 23/12/2026, na mesma mensagem: autoriza preparar a correção em rascunho. Não autoriza mesclar, assinar, publicar nem instalar.',
    alteracoes: changes.map(c => ({pagina: page, id: c.id, antes: c.before, depois: c.after, motivo: 'Acrescenta no fim do bloco o aviso à sincronização depois que commitFinanceChange grava. Conferência, cálculo, gravação e mensagens do pagamento ficam iguais.'})),
    remocoes: [], reversoes: []}, null, 2) + '\n');
  console.log(nome, L.sha256(bytes), Buffer.byteLength(bytes), 'bytes, notas', patch.notes.length); for (const c of changes) console.log(c.id, c.before, '->', c.after);
}
