'use strict';
// "Marcar pago" vai para a conta na hora (correção pagamentos-baixa-na-hora) no Chromium: a página REAL do professor na 1.12.410, com a
// sincronização REAL e os botões REAIS do Financeiro. Só o Firestore é falso (o do teste da sincronização leve). Dados FICTÍCIOS.
// A consulta de 30 s só acontece quando o teste chama: o que chega à conta antes dela chegou pela correção. A mesma página SEM a correção
// passa pelos mesmos passos e é o CONTROLE. Cada tempo é medido do toque no botão até o dado estar gravado na conta.
// Uso: node equipe/testes/navegador/baixa-na-hora/baixa-na-hora-chrome.cjs [--cena=<nome>] [--defeitos]
//      --defeitos: estraga a correção de propósito, um defeito por vez; as cenas têm de acusar cada um.
const {conta, aparelho, calma, trinta, editar, chromium} = require('../sincronizacao-leve/sincronizacao-leve-chrome.cjs');
const {L, T, passo} = require('../../sincronizacao-leve/comum.cjs'), path = require('node:path'), assert = require('node:assert/strict');
const ARQUIVO = 'AgendaPersonal-Pagamentos-Baixa-Na-Hora-Para-Revisar.agenda.json', DB_KEY = 'agendaPersonalTL_v1';
const base = passo('AgendaPersonal-1.12.410-Sincronizacao-Leve-Para-Revisar.agenda.json'), SEM = base.files['professor.html'];
const COM = L.aplicarCorrecao(base, L.lerJson(path.join(L.RAIZ, ARQUIVO))).files['professor.html'];
const espera = ms => new Promise(r => setTimeout(r, ms)), dia = n => new Date(Date.now() + n * 864e5 - 4 * 36e5).toISOString().slice(0, 10); // data em Cuiabá
const mais1mes = d => { const [a, m, x] = d.split('-').map(Number), fim = new Date(Date.UTC(a, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(x, fim))).toISOString().slice(0, 10); };
const VENCE = dia(5), NOVO_VENCE = mais1mes(VENCE), PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
// Quatro alunos com mensalidade em dia; nenhum pagamento.
const PREPARO = "state.students.forEach(s=>Object.assign(s,{financeEnabled:true,startDate:'2026-08-01',dueDate:a,monthlyValue:'240,00',paymentReminderDays:3}));state.payments=[]";
// Aplicativo do professor já aberto e sincronizado. __recados: o que o app mostrou; __android: a agenda que o celular recebeu para os alarmes.
async function app(nav, html, c = conta()) {
  const x = await aparelho(nav, html, c, true);
  await x.ctx.addInitScript(() => { window.__recados = []; window.__android = []; window.Android = {syncLessonAlarms: j => { window.__android.push(j); return true; }};
    addEventListener('DOMContentLoaded', () => { const t = window.toast; window.toast = function (m) { window.__recados.push(m); return t.apply(this, arguments); }; const q = window.confirm; window.__resposta = true; window.confirm = m => { window.__recados.push('? ' + m); return typeof window.__resposta === 'function' ? window.__resposta(m) : window.__resposta; }; }); });
  const p = await x.abrir(); await editar(p, PREPARO, VENCE); await trinta(p); return {c, x, p};
}
const botao = async (p, sid, nome) => { await p.evaluate(sid => { showScreen('finance'); setFinanceView(financeStatus(studentById(sid)).kind === 'overdue' ? 'overdue' : 'current'); }, sid); await p.locator(`.finance-card[data-student-id="${sid}"] button`, {hasText: nome}).first().click(); };
const pix = async (p, sid) => { // "Anexar comprovante", preenchido e conferido à mão, como num celular em que a leitura automática falhou
  await botao(p, sid, 'Anexar comprovante'); await p.setInputFiles('#receiptFile', {name: 'comprovante.png', mimeType: 'image/png', buffer: PNG}); await p.waitForFunction(() => !document.getElementById('receiptFields').disabled, null, {timeout: 9000});
  await p.fill('#receiptPayer', 'Pagador Fictício'); await p.fill('#receiptAmount', '240,00'); await p.fill('#receiptPaymentDate', dia(0)); for (const id of ['Payer', 'Amount', 'Date']) await p.check('#receiptConfirm' + id); await p.click('#receiptSubmit');
};
const guardado = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), DB_KEY), al = (a, id) => a.students.find(s => s.id === id), pagos = (a, id) => a.payments.filter(x => x.studentId === id && x.dueDate === VENCE).length;
const cartao = (p, sid) => p.evaluate(sid => { showScreen('finance'); setFinanceView('current'); const s = studentById(sid); return {vence: s.dueDate, pagamentos: state.payments.filter(x => x.studentId === sid).length, situacao: document.querySelector(`.finance-card[data-student-id="${sid}"] .finance-state`)?.textContent || null}; }, sid);
async function ate(c, ok, teto) { const t = Date.now(); while (Date.now() - t < teto) { if (ok(c.agenda().agenda)) return Date.now() - t; await espera(40); } return null; }
const ACOES = [['Marcar pago', p => botao(p, 's0', 'Marcar pago'), a => pagos(a, 's0') === 1 && al(a, 's0').dueDate === NOVO_VENCE], ['Marcar atraso', p => botao(p, 's1', 'Marcar atraso'), a => al(a, 's1').paymentOverdue === true && al(a, 's1').archived === true],
  ['Retirar atraso', p => botao(p, 's1', 'Retirar atraso'), a => al(a, 's1').paymentOverdue === false], ['Pix conferido', p => pix(p, 's2'), a => pagos(a, 's2') === 1 && al(a, 's2').dueDate === NOVO_VENCE]];
const semVolateis = v => JSON.parse(JSON.stringify(v).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '@').replace(/"(?=[a-z0-9]*\d)[a-z0-9]{12,24}"/g, '"#"'));

const CENAS = {
  async chega(nav, com, ver) { // as quatro ações, uma depois da outra: chegam sem a consulta de 30 s; sem a correção, só com ela
    const medir = async html => { const {c, x, p} = await app(nav, html), r = {}; for (const [nome, fazer, ok] of ACOES) { await fazer(p); r[nome] = await ate(c, ok, html === SEM ? 3500 : 6000); if (r[nome] === null) { await trinta(p); r[nome] = ok(c.agenda().agenda) ? 'só na consulta' : 'NÃO CHEGOU'; } await calma(p); } r.erros = x.erros; await x.ctx.close(); return r; };
    const [a, b] = await Promise.all([medir(SEM), medir(com)]);
    for (const [nome] of ACOES) { ver(nome + ': chega à conta em até 3 s (' + b[nome] + ' ms)', typeof b[nome] === 'number' && b[nome] < 3000, b[nome]); ver('controle: sem a correção, "' + nome + '" só chega na consulta de 30 s', a[nome] === 'só na consulta', a[nome]); }
    ver('sem erro de JavaScript', !a.erros.length && !b.erros.length, [...a.erros, ...b.erros].join(' | '));
  },
  async dois(nav, com, ver) { // baixa no celular, app fechado 2 s depois, outro aparelho aberto; com internet o tempo todo
    const rodar = async html => { const {c, x, p} = await app(nav, html), t = await aparelho(nav, html, c), r = {}; let q = await t.abrir(); await q.close(); await botao(p, 's0', 'Marcar pago'); await espera(2000); await p.close();
      q = await t.abrir(); await trinta(q); r.outro = await cartao(q, 's0'); if (r.outro.vence === VENCE) { await botao(q, 's0', 'Marcar pago'); await calma(q); await trinta(q); } // quem vê em aberto marca de novo
      const p2 = await x.abrir(); await trinta(p2); r.volta = await cartao(p2, 's0'); r.conflitos = await p2.evaluate(() => APTeacherSync.status().conflicts); r.erros = [...x.erros, ...t.erros]; await x.ctx.close(); await t.ctx.close(); return r; };
    const [a, b] = await Promise.all([rodar(SEM), rodar(com)]);
    ver('o outro aparelho já abre com a mensalidade paga e o próximo vencimento', b.outro.vence === NOVO_VENCE && b.outro.pagamentos === 1, JSON.stringify(b.outro)); ver('ao reabrir o celular: um pagamento só e nada para escolher', b.volta.pagamentos === 1 && b.conflitos === 0, JSON.stringify(b));
    ver('controle: sem a correção, o outro aparelho ainda mostra em aberto, e a segunda baixa pede uma escolha no celular', a.outro.vence === VENCE && a.outro.pagamentos === 0 && a.conflitos > 0, JSON.stringify(a)); ver('sem erro de JavaScript', !a.erros.length && !b.erros.length, [...a.erros, ...b.erros].join(' | '));
  },
  async nada(nav, com, ver) { // nada foi gravado: nada vai para a conta (nem uma consulta)
    const {c, x, p} = await app(nav, com), caso = async (nome, antes, sid, recado) => { const g = JSON.stringify(await guardado(p)); await p.evaluate(antes); c.pedidos = 0; await p.evaluate(() => { __recados.length = 0; }); await botao(p, sid, 'Marcar pago'); await espera(1800); const r = await p.evaluate(() => __recados.join(' / ')), pedidos = c.pedidos;
      await p.evaluate(() => { window.__resposta = true; if (window.__desfazer) { window.__desfazer(); window.__desfazer = null; } }); ver(nome + ': nada gravado e nenhum pedido à conta', JSON.stringify(await guardado(p)) === g && pedidos === 0 && recado.test(r), pedidos + ' pedidos; ' + r); };
    await caso('confirmação cancelada', () => { window.__resposta = false; }, 's0', /^\? Confirmar pagamento/);
    await caso('aparelho sem espaço', () => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'agendaPersonalTL_v1') throw new DOMException('cheio', 'QuotaExceededError'); return f.apply(this, arguments); }; window.__desfazer = () => { Storage.prototype.setItem = f; }; }, 's0', /Não foi possível salvar/);
    await caso('mensalidade diferente da que está gravada (mudou em outra janela)', () => { const s = studentById('s0'), v = s.monthlyValue; s.monthlyValue = '999,00'; window.__desfazer = () => { s.monthlyValue = v; }; }, 's0', /A mensalidade mudou/);
    await editar(p, "state.payments.unshift({id:'antigo',studentId:'s3',studentName:'Aluno Fictício 3',dueDate:a,paidAt:a+'T12:00:00.000Z',amount:'240,00'})", VENCE); await trinta(p);
    await caso('substituição do pagamento cancelada', () => { window.__resposta = m => !/já tem pagamento registrado/.test(m); }, 's3', /Nada foi registrado/); ver('sem erro de JavaScript', !x.erros.length, x.erros.join(' | ')); await x.ctx.close();
  },
  async igual(nav, com, ver) { // o que fica gravado, o que o app diz e o que o celular recebe para os alarmes: idênticos aos da versão sem a correção
    const rodar = async html => { const {x, p} = await app(nav, html); await p.evaluate(() => { __recados.length = __android.length = 0; }); for (const [, fazer] of ACOES) { await fazer(p); await calma(p); await espera(300); } await trinta(p);
      const r = {gravado: await guardado(p), recados: await p.evaluate(() => __recados), alarmes: await p.evaluate(() => [...new Set(__android)].map(j => JSON.parse(j))), erros: x.erros}; await x.ctx.close(); return semVolateis(r); };
    const [a, b] = await Promise.all([rodar(SEM), rodar(com)]); for (const k of ['gravado', 'recados', 'alarmes']) ver(k + ': igual à versão sem a correção', JSON.stringify(a[k]) === JSON.stringify(b[k]), JSON.stringify(a[k]).slice(0, 300) + ' × ' + JSON.stringify(b[k]).slice(0, 300));
    ver('a comparação não é vazia: 2 pagamentos, 4 perguntas ou recados e alarmes enviados', b.gravado.payments.length === 2 && b.recados.length >= 4 && b.alarmes.length > 0, b.recados.join(' / '));
  },
  async semInternet(nav, com, ver) {
    const {c, x, p} = await app(nav, com); c.fora = true; await botao(p, 's0', 'Marcar pago'); await espera(1800); ver('sem internet: a baixa fica guardada no aparelho', pagos(await guardado(p), 's0') === 1 && pagos(c.agenda().agenda, 's0') === 0);
    c.fora = false; await p.evaluate(() => dispatchEvent(new Event('online'))); const t = await ate(c, a => pagos(a, 's0') === 1 && al(a, 's0').dueDate === NOVO_VENCE, 6000); await calma(p); await trinta(p);
    ver('a internet volta: a baixa chega uma vez só (' + t + ' ms)', t !== null && pagos(c.agenda().agenda, 's0') === 1 && c.agenda().agenda.payments.length === 1 && await p.evaluate(() => APTeacherSync.status().conflicts) === 0, t); ver('sem erro de JavaScript', !x.erros.length, x.erros.join(' | ')); await x.ctx.close();
  },
  async protegido(nav, com, ver) { // proteções que já existem continuam valendo: backup restaurado espera o professor; sem conta, nada sai do aparelho
    const {c, x, p} = await app(nav, com); await p.evaluate(u => localStorage.setItem('agenda_backup_restored_pending_sync_v1_' + u, 'true'), T); c.pedidos = 0; await botao(p, 's0', 'Marcar pago'); await espera(2200);
    ver('backup restaurado à espera de "Sincronizar agora": a baixa não dispara o envio', c.pedidos === 0 && pagos(await guardado(p), 's0') === 1 && pagos(c.agenda().agenda, 's0') === 0, c.pedidos + ' pedidos');
    await p.evaluate(() => { window.APaccounts.isTeacher = () => true; window.APaccounts.teacherUid = () => ''; }); c.pedidos = 0; await botao(p, 's2', 'Marcar pago'); await espera(1500); ver('sem conta do professor: a baixa é gravada no aparelho e nada é enviado', c.pedidos === 0 && pagos(await guardado(p), 's2') === 1, c.pedidos + ' pedidos');
    ver('sem erro de JavaScript', !x.erros.length, x.erros.join(' | ')); await x.ctx.close();
  },
  async seguidas(nav, com, ver) { // baixas uma atrás da outra e uma no meio de um envio: todas chegam, uma vez cada
    const {c, x, p} = await app(nav, com); c.gravou = 0; for (const s of ['s0', 's1', 's2']) await botao(p, s, 'Marcar pago'); await calma(p); const envios = c.gravou, a = c.agenda().agenda; ver('três baixas em menos de 1 s: as três na conta', ['s0', 's1', 's2'].every(s => pagos(a, s) === 1) && a.payments.length === 3, a.payments.length);
    let entrou; const meio = new Promise(r => { entrou = r; }); c.noMeio = {fim: '/partes/0', f: async () => { await botao(p, 's3', 'Marcar pago'); entrou(); }}; await p.evaluate(() => { state.students[0].phone = '65 90000-1111'; save(); }); await meio; await calma(p); const b = c.agenda().agenda;
    ver('baixa durante o envio de outra mudança: as duas na conta, nada repetido, nenhum conflito', pagos(b, 's3') === 1 && b.payments.length === 4 && b.students[0].phone === '65 90000-1111' && await p.evaluate(() => APTeacherSync.status().conflicts) === 0, b.payments.length); ver('sem erro de JavaScript', !x.erros.length, x.erros.join(' | ')); await x.ctx.close(); return envios;
  },
  async ocupado(nav, com, ver) { // com a #368: quem paga e perdeu o horário vê o aviso, e a baixa vai para a conta com o aviso aberto
    const {c, x, p} = await app(nav, com), amanha = dia(1); await editar(p, "Object.assign(state.students[0],{dueDate:a.ontem});state.lessons=[{id:'la',studentId:'s0',date:a.amanha,time:'18:00',duration:60,type:'Treino individual',location:'',lead:15,repeat:'none',repeatDays:[],notes:''},{id:'lb',studentId:'s1',date:a.amanha,time:'18:00',duration:60,type:'Treino individual',location:'',lead:15,repeat:'none',repeatDays:[],notes:''}]", {ontem: dia(-3), amanha}); await trinta(p);
    await botao(p, 's0', 'Marcar pago'); const t = await ate(c, a => a.payments.some(g => g.studentId === 's0'), 6000), aberto = await p.evaluate(() => document.getElementById('apHorarioVolta')?.classList.contains('open') === true); ver('horário ocupado: o aviso abre e a baixa chega à conta em até 3 s (' + t + ' ms)', aberto && t !== null && t < 3000, 'aviso ' + aberto + ', ' + t); ver('sem erro de JavaScript', !x.erros.length, x.erros.join(' | ')); await x.ctx.close();
  },
};
const DEFEITOS = [['não avisa', "window.APTeacherSync?.changed()", '0', 'chega'], ['avisa mesmo sem gravar', 'if(resultado!==null)try', 'try', 'nada'], ['perde a resposta da gravação', 'return resultado;', '', 'igual']];

(async () => {
  const so = process.argv.find(a => a.startsWith('--cena='))?.slice(7), nomes = Object.keys(CENAS).filter(n => !so || n === so), t0 = Date.now(), nav = await chromium.launch({headless: true, args: ['--no-sandbox', '--proxy-server=http://127.0.0.1:9']}); let falhas = 0, total = 0; assert.ok(nomes.length, 'cena desconhecida: ' + so);
  const rodar = async (nome, com) => { const v = []; try { await CENAS[nome](nav, com, (n, ok, d = '') => v.push([n, !!ok, String(d)])); } catch (e) { v.push(['a cena terminou', false, String(e.stack || e).slice(0, 700)]); } return v; };
  const fila = process.argv.includes('--defeitos') ? DEFEITOS.map(([nome, de, para, cena]) => async () => { const i = COM.indexOf('// Baixa na hora.'), fim = COM.slice(i); assert.equal(fim.slice(0, 900).split(de).length, 2, de); const v = await rodar(cena, COM.slice(0, i) + fim.replace(de, () => para)), acusou = v.filter(x => !x[1]); return ['defeito de propósito: ' + nome, [['a cena "' + cena + '" acusa', acusou.length > 0, 'nenhuma verificação falhou']], acusou.map(x => x[0])]; })
    : nomes.map(nome => async () => [nome, await rodar(nome, COM)]);
  try { const r = []; let k = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (k < fila.length) { const i = k++; r[i] = await fila[i](); } }));
    for (const [nome, v, extra] of r) { console.log('--- ' + nome); for (const [n, ok, d] of v) { total++; if (!ok) falhas++; console.log((ok ? 'OK ' : 'FALHOU ') + n + (ok || !d ? '' : ' :: ' + d.slice(0, 700))); } if (extra) for (const n of extra) console.log('     acusado por: ' + n); }
  } finally { await nav.close(); }
  console.log((falhas ? 'RESULTADO: REPROVADO (' + falhas + ' de ' + total + ')' : 'RESULTADO: APROVADO (' + total + ' verificações)') + ' em ' + Math.round((Date.now() - t0) / 1000) + ' s'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
