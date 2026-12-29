'use strict';
// O vencimento da mensalidade vale pela hora do servidor, e não pela data do celular (site-aluno/hora-certa.cjs).
// Uso: node equipe/testes/navegador/site-rede-e-hora/hora-certa-chrome.cjs [pacote.agenda.json] [--so=<nome>]
const fs = require('node:fs'), path = require('node:path');
const {bancada, rodar, ver, espera, site, pacoteAtual} = require('./bancada.cjs');
const args = process.argv.slice(2), PACOTE = args.find(a => a.endsWith('.json')) || pacoteAtual(), SO = args.find(a => a.startsWith('--so='))?.slice(5), DIA = 864e5;
const NOVO = site(PACOTE), SEM_CORRECAO = site(PACOTE, p => { const a = path.join(p, 'index.html'), t = fs.readFileSync(a, 'utf8'), n = t.replace(/<script id="ap-site-aluno-hora">[\s\S]*?<\/script>/, ''); if (n === t) throw Error('bloco da hora não encontrado'); fs.writeFileSync(a, n); });
// Vencimento a tantos dias de hoje, no fuso do teste (Cuiabá, UTC−4).
const vence = (dias, extra = {}) => ({billing: {enabled: true, amountCents: 15000, dueDate: new Date(Date.now() + dias * DIA - 4 * 36e5).toISOString().slice(0, 10), startDate: '', manualOverdue: false, pixKey: '65999990000', history: [], ...extra}});
const DIAS = () => window.__AP_STUDENT_CONTEXT?.area?.plans?.[0]?.days?.length || 0;
async function pronto(ficha, pasta = NOVO) { const b = await bancada(pasta), cel = await b.celular(); await b.professor.ficha(ficha); await cel.entrar(); await espera(900); return {b, cel}; }
// Como o app confere: ao voltar para a tela. A resposta do servidor chega logo depois.
const voltar = async cel => { await cel.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await espera(700); };

// [situação, vencimento em dias, dias de erro no relógio do celular, ficha, bloqueia?]
const TABELA = [
  ['venceu há 5 dias, celular certo', -5, 0, {}, true],
  ['venceu há 5 dias, celular 10 dias atrasado', -5, -10, {}, true],
  ['vence em 5 dias, celular certo', 5, 0, {}, false],
  ['vence em 5 dias, celular 10 dias adiantado', 5, 10, {}, false],
  ['vence hoje, celular certo', 0, 0, {}, false],
  ['atraso marcado pelo professor, celular 10 dias atrasado', 5, -10, {manualOverdue: true}, true],
  ['cobrança desligada, celular 10 dias adiantado', -5, 10, {enabled: false}, false]
];
const daTabela = ([nome, dias, desvio, extra, bloqueia]) => async function tabela() {
  const {b, cel} = await pronto(extra.enabled === false ? {billing: {enabled: false}} : vence(dias, extra)); await cel.relogio(desvio);
  await cel.abrir(); await espera(900); const um = (await cel.olhar()).bloqueado; await cel.abrir(); await espera(900); const dois = (await cel.olhar()).bloqueado, treinos = await cel.p.evaluate(DIAS);
  ver(nome + ': ' + (bloqueia ? 'bloqueia' : 'libera, com o treino'), um === bloqueia && dois === bloqueia && (bloqueia ? treinos === 0 : treinos === 1), {um, dois, treinos}); ver(nome + ': sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
};

const situacoes = [
  ...TABELA.map(daTabela),
  async function semInternetAtrasado() {
    const {b, cel} = await pronto(vence(-5)); await cel.copia(); ver('sem internet: em atraso, já bloqueado antes', (await cel.olhar()).bloqueado); await cel.relogio(-10); await cel.semRede(); await cel.abrir(); await espera(600);
    const v = await cel.olhar(); ver('sem internet, celular 10 dias atrasado: continua bloqueado pela última hora do servidor', v.bloqueado, v); await b.fim();
  },
  async function semInternetVenceu() {
    const {b, cel} = await pronto(vence(1)); await cel.copia(); await cel.semRede(); await cel.abrir(); await espera(500); const antes = (await cel.olhar()).bloqueado; await cel.relogio(3); await cel.abrir(); await espera(500);
    ver('sem internet, três dias depois a mensalidade venceu: bloqueia pela data do celular', !antes && (await cel.olhar()).bloqueado, antes); await b.fim();
  },
  async function dataTrocadaParaTras() {
    const {b, cel} = await pronto(vence(-5)); await cel.relogio(-10); await voltar(cel); const v = await cel.olhar();
    ver('data trocada para trás com o app aberto: continua bloqueado', v.bloqueado && await cel.p.evaluate(DIAS) === 0, v); await b.fim();
  },
  async function dataTrocadaParaFrente() {
    const {b, cel} = await pronto(vence(5)); b.e.site = 'pendurado'; await cel.relogio(10); await voltar(cel); const antes = (await cel.olhar()).bloqueado; b.e.site = 'ok'; b.cortar(); await voltar(cel); const v = await cel.olhar();
    ver('celular adiantado com o app aberto: o servidor responde, libera na hora e devolve o treino', antes && !v.bloqueado && await cel.p.evaluate(DIAS) === 1, {antes, ...v}); ver('celular adiantado com o app aberto: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function virouODia() {
    const {b, cel} = await pronto(vence(0)); const antes = (await cel.olhar()).bloqueado; b.e.hora = () => Date.now() + DIA; await voltar(cel);
    ver('virou o dia no servidor com o app aberto: bloqueia na conferência seguinte', !antes && (await cel.olhar()).bloqueado, antes); await b.fim();
  },
  async function pagou() {
    const {b, cel} = await pronto(vence(-5)); const antes = (await cel.olhar()).bloqueado; await b.professor.ficha(vence(25)); const abriu = await cel.p.waitForFunction(() => window.__AP_STUDENT_CONTEXT?.area?.enabled === true && document.getElementById('apStudentAccessBlocked')?.hidden !== false, null, {timeout: 15000}).then(() => true, () => false);
    ver('o professor registra o pagamento: libera sem reabrir', antes && abriu && await cel.p.evaluate(DIAS) === 1, {antes, abriu}); await b.fim();
  },
  async function arquivado() {
    const {b, cel} = await pronto(vence(5)); await cel.copia(); await b.professor.ficha({...vence(5), enabled: false, archived: true, plans: []}); await espera(1500); const online = (await cel.olhar()).bloqueado; await cel.relogio(-10); await cel.semRede(); await cel.abrir(); await espera(600); const v = await cel.olhar();
    ver('arquivado pelo professor: bloqueado com e sem internet, com qualquer data', online && !v.ficha && (v.bloqueado || v.tela === 'login'), {online, ...v}); await b.fim();
  },
  async function servidorSemHora() {
    const {b, cel} = await pronto(vence(5)); b.e.hora = () => null; await cel.p.evaluate(() => localStorage.removeItem('ap_site_hora_v1')); await cel.abrir(); await espera(900); const emDia = (await cel.olhar()).bloqueado; await b.professor.ficha(vence(-5)); await espera(1500); await cel.abrir(); await espera(900);
    ver('resposta sem a hora: vale a data do celular, como antes', !emDia && (await cel.olhar()).bloqueado, {emDia}); ver('resposta sem a hora: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function controles() {
    // As provas da tabela têm de reprovar o site sem a correção.
    const {b, cel} = await pronto(vence(-5), SEM_CORRECAO); await cel.relogio(-10); await cel.abrir(); await espera(900); ver('controle: sem a correção, celular atrasado libera quem está em atraso', !(await cel.olhar()).bloqueado);
    await b.professor.ficha(vence(5)); await espera(1200); await cel.relogio(10); await cel.abrir(); await espera(900); ver('controle: sem a correção, celular adiantado bloqueia quem está em dia', (await cel.olhar()).bloqueado); await b.fim();
  }
];
rodar(SO ? situacoes.filter(f => f.name === SO) : situacoes);
