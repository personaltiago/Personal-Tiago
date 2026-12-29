'use strict';
// O aluno continua conectado depois de fechar o app, pelo Google ou por e-mail; a conta do professor, nunca (site-aluno/fica-conectado.cjs).
// Uso: node equipe/testes/navegador/site-rede-e-hora/fica-conectado-chrome.cjs [pacote.agenda.json] [--telas=<pasta>] [--so=<nome>]
const fs = require('node:fs'), path = require('node:path');
const {bancada, rodar, ver, espera, ate, site, pacoteAtual} = require('./bancada.cjs');
const args = process.argv.slice(2), PACOTE = args.find(a => a.endsWith('.json')) || pacoteAtual(), TELAS = args.find(a => a.startsWith('--telas='))?.slice(8), SO = args.find(a => a.startsWith('--so='))?.slice(5);
if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const foto = (cel, nome) => TELAS ? cel.p.screenshot({path: path.join(TELAS, nome + '.png')}) : null;
const trocar = f => site(PACOTE, pasta => { const a = path.join(pasta, 'index.html'), t = fs.readFileSync(a, 'utf8'), n = f(t); if (n === t) throw Error('nada mudou no index.html'); fs.writeFileSync(a, n); });

const NOVO = site(PACOTE), SEM = trocar(t => t.replace(/<script id="ap-site-aluno-conectado">[\s\S]*?<\/script>/, '')), SEM_PROTECAO = trocar(t => t.replace('conta.currentUser.uid !== win.APStudentModel.TEACHER', 'true')), DESLIGADO = trocar(t => t.replace(')(window, true);</script>', ')(window, false);</script>'));
// A janela do Google não abre aqui. No lugar dela, o login recebe direto a credencial que ela devolveria; o resto é o SDK de verdade.
const JANELA = () => { let v; Object.defineProperty(window, 'APLoginSession', {configurable: true, get: () => v, set: o => { v = {...o, configure: (r, manter) => { r.signInWithPopup = conta => r.signInWithCredential(conta, r.GoogleAuthProvider.credential('ficticia')); return o.configure(r, manter); }}; }}); };
const novo = async (pasta, conta = 'aluno') => { const b = await bancada(pasta); b.e.conta = conta; return {b, cel: await b.celular({inicio: JANELA, escala: TELAS ? 2 : 1})}; };

const naTela = r => r.tela === 'home' && r.ficha === 'Ficha fictícia', naEntrada = r => !r.ficha && !r.papel && ['landing', 'login'].includes(r.tela);
// O que se vê e onde o acesso ficou: no aparelho (sobrevive a fechar o app) ou só nesta abertura.
const olhar = async cel => ({...await cel.olhar(), ...await cel.p.evaluate(async () => {
  const tem = l => l.some(k => String(k).startsWith('firebase:authUser')), nome = 'firebaseLocalStorageDb', loja = 'firebaseLocalStorage';
  const banco = (await indexedDB.databases()).some(d => d.name === nome) ? await new Promise(ok => {
    const q = indexedDB.open(nome); q.onerror = () => ok([]);
    q.onsuccess = () => { const d = q.result, fim = l => { d.close(); ok(l); }; if (!d.objectStoreNames.contains(loja)) return fim([]); const g = d.transaction(loja).objectStore(loja).getAllKeys(); g.onsuccess = () => fim(g.result); g.onerror = () => fim([]); };
  }) : [];
  return {papel: document.body.dataset.apAccount || null, professor: !!window.APaccounts?.isTeacher(), marcada: document.getElementById('remember').checked, noAparelho: tem(Object.keys(localStorage)) || tem(banco), nestaAbertura: tem(Object.keys(sessionStorage))};
})});
// Entradas como o aluno faz. Nenhuma mexe na caixinha, a não ser quando pedido.
async function peloGoogle(cel) { const tocar = () => cel.p.tap('#apGoogleAccess'); await cel.abrir(3500); await tocar(); await cel.chegar(tocar); return olhar(cel); }
async function porEmail(cel, b, {mudarCaixinha = false, texto = ''} = {}) {
  const tocar = () => cel.p.tap('#form button[type=submit]'); await cel.abrir(3500); if (await cel.p.evaluate(() => document.body.dataset.view) === 'landing') await cel.p.tap('#apSiteEmail');
  await cel.p.fill('#email', b.email); await cel.p.fill('#password', 'Ficticia1a'); if (mudarCaixinha) await cel.p.tap('#remember'); await foto(cel, 'entrada-email');
  await tocar(); await cel.chegar(tocar, texto); await espera(300); return olhar(cel);
}
const recado = async (cel, texto) => { await ate(cel.p, t => document.getElementById('apAccountStatus')?.textContent.includes(t), texto); await espera(500); return olhar(cel); };
// Trocar de aplicativo e voltar: o app confere a conta de novo nesses avisos do navegador.
const voltarParaOApp = async cel => { await cel.p.evaluate(() => { window.dispatchEvent(new Event('pageshow')); document.dispatchEvent(new Event('visibilitychange')); }); await espera(2500); return olhar(cel); };
const reabrir = async (cel, prazo = 9000) => { await cel.abrir(prazo); await espera(500); return olhar(cel); };

const situacoes = [
  async function primeiraVez() {
    const {b, cel} = await novo(NOVO);
    // O botão do Google já funciona no meio do carregamento da página: a caixinha tem de estar marcada desde esse instante.
    await cel.ctx.addInitScript(() => { let v; Object.defineProperty(window, 'APaccounts', {configurable: true, get: () => v, set: o => { v = o; window.__cedo ??= document.getElementById('remember').checked; }}); });
    await cel.abrir(3500); ver('primeira vez: já marcada no instante em que o botão do Google passa a funcionar', await cel.p.evaluate(() => window.__cedo) === true);
    await cel.p.tap('#apSiteEmail'); await espera(500); await foto(cel, 'primeira-vez'); const v = await cel.p.evaluate(() => { const c = document.getElementById('remember'); return {marcada: c.checked, visivel: c.checkVisibility(), nome: c.closest('label').textContent.trim()}; });
    ver('primeira vez: “Lembrar de mim” aparece marcada na entrada por e-mail', v.marcada && v.visivel && v.nome === 'Lembrar de mim', v); ver('primeira vez: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function email() {
    const {b, cel} = await novo(NOVO), v = await porEmail(cel, b); ver('e-mail, sem mexer na caixinha: entra e o acesso fica no aparelho', naTela(v) && v.noAparelho, v);
    const r = await reabrir(cel); ver('e-mail: fechou, abriu, está no treino', naTela(r), r); await cel.semRede(); const s = await reabrir(cel); ver('e-mail: em modo avião, está no treino', naTela(s), s);
    ver('e-mail: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function google() {
    const {b, cel} = await novo(NOVO), v = await peloGoogle(cel); ver('Google: entra e o acesso fica no aparelho', naTela(v) && v.noAparelho, v);
    const r = await reabrir(cel); ver('Google: fechou, abriu, está no treino', naTela(r), r); await cel.semRede(); const s = await reabrir(cel); ver('Google: em modo avião, está no treino', naTela(s), s);
    ver('Google: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function quemJaUsava() {
    // Entrou pelo Google na versão de hoje, a nova foi publicada e ele abriu o app: entra mais uma vez, a última.
    const {b, cel} = await novo(SEM), v = await peloGoogle(cel); ver('controle: sem a mudança, o Google só vale até fechar o app', naTela(v) && !v.noAparelho && v.nestaAbertura, v);
    const antes = await reabrir(cel, 5000); ver('controle: sem a mudança, fechou e abriu, pede para entrar', naEntrada(antes) && !antes.marcada, antes);
    b.e.pasta = NOVO; const n = await reabrir(cel, 5000); ver('quem já usava: na versão nova a caixinha aparece marcada, apesar do “não” guardado', naEntrada(n) && n.marcada, n);
    await peloGoogle(cel); const r = await reabrir(cel); ver('quem já usava: entra mais uma vez e fica', naTela(r) && r.noAparelho, r); await b.fim();
  },
  async function abertoNaTroca() {
    // Estava com o app aberto quando a página nova entrou: o acesso daquela vez não muda de lugar sozinho.
    const {b, cel} = await novo(SEM); await peloGoogle(cel); b.e.pasta = NOVO; await cel.p.reload(); await cel.p.waitForFunction(() => window.__AP_STUDENT_CONTEXT?.area, null, {timeout: 20000}); await espera(400); const v = await olhar(cel);
    ver('app aberto na hora da troca: continua no treino, e aquele acesso ainda acaba ao fechar', naTela(v) && !v.noAparelho && v.nestaAbertura, v); await b.fim();
  },
  async function desmarcou() {
    const {b, cel} = await novo(NOVO), v = await porEmail(cel, b, {mudarCaixinha: true}); ver('desmarcou: entra, e nada fica no aparelho', naTela(v) && !v.noAparelho && v.nestaAbertura, v);
    const r = await reabrir(cel, 5000); ver('desmarcou: fechou, abriu, pede para entrar, com a caixinha ainda desmarcada', naEntrada(r) && !r.marcada && !r.noAparelho, r);
    await porEmail(cel, b, {mudarCaixinha: true}); const n = await reabrir(cel); ver('marcou de novo: volta a ficar conectado', naTela(n) && n.noAparelho, n); await b.fim();
  },
  async function desligar() {
    // LIGADO = false em fica-conectado.cjs, num celular que já tinha aberto a versão ligada.
    const {b, cel} = await novo(NOVO); await peloGoogle(cel); b.e.pasta = DESLIGADO; const v = await reabrir(cel); ver('recurso desligado: quem já estava conectado continua', naTela(v), v);
    await cel.p.evaluate(() => APaccounts.logout()); await espera(600); const r = await reabrir(cel, 5000); ver('recurso desligado: a caixinha volta a vir desmarcada', naEntrada(r) && !r.marcada, r);
    await peloGoogle(cel); const n = await reabrir(cel, 5000); ver('recurso desligado: o Google volta a valer só até fechar o app', naEntrada(n) && !n.noAparelho, n);
    b.e.conta = 'professor'; const p = await porEmail(cel, b, {mudarCaixinha: true, texto: 'Esta conta é do professor'}); ver('recurso desligado: a conta do professor continua sem ficar guardada', p.marcada && naEntrada(p) && !p.noAparelho && !p.nestaAbertura, p); await b.fim();
  },
  async function saiu() {
    const {b, cel} = await novo(NOVO); await peloGoogle(cel); await cel.p.evaluate(() => route('profile')); await cel.p.locator('#profileScreen button', {hasText: 'Sair da conta'}).first().tap();
    await ate(cel.p, () => document.body.dataset.view === 'landing', null, 8000); await espera(600); const v = await olhar(cel); ver('“Sair da conta”: volta para a entrada e o acesso sai do aparelho', naEntrada(v) && !v.noAparelho && !v.nestaAbertura, v);
    const r = await reabrir(cel, 5000); ver('saiu: fechou, abriu, pede para entrar', naEntrada(r), r); await cel.semRede(); const s = await reabrir(cel, 5000); ver('saiu: em modo avião, também pede para entrar', naEntrada(s), s); await b.fim();
  },
  async function aguardandoAprovacao() {
    const {b, cel} = await novo(NOVO); await b.professor.cadastro({ativo: false}); const v = await porEmail(cel, b, {texto: 'aguardando a aprovação'}); ver('cadastro ainda não aprovado: não entra', naEntrada(v) && /aguardando a aprovação/.test(v.recado), v);
    await cel.abrir(9000); const r = await recado(cel, 'aguardando a aprovação'); ver('ainda não aprovado: fechou, abriu, continua de fora e o recado diz por quê', naEntrada(r) && /aguardando a aprovação/.test(r.recado), r); await foto(cel, 'aguardando');
    await b.professor.cadastro({ativo: true}); const n = await reabrir(cel); ver('o professor aprovou: abre direto no treino', naTela(n), n); await b.fim();
  },
  async function desligadoPeloProfessor() {
    const {b, cel} = await novo(NOVO); await peloGoogle(cel); await b.professor.cadastro({ativo: false}); await cel.abrir(9000); const v = await recado(cel, 'aprovação'); ver('desligado pelo professor: conectado, mas fica de fora ao abrir', naEntrada(v) && !!v.recado, v); await b.fim();
  },
  async function excluidoPeloProfessor() {
    const {b, cel} = await novo(NOVO); await peloGoogle(cel); await cel.abrir(); const resto = () => cel.p.evaluate(u => Object.keys(localStorage).filter(k => k.includes(u) && !k.startsWith('agendaPersonalLimpeza_') && !k.startsWith('firebase:')), b.uid), tinha = (await resto()).length;
    await b.professor.excluir(); await cel.abrir(9000); const limpou = await ate(cel.p, u => !Object.keys(localStorage).some(k => k.includes(u) && !k.startsWith('agendaPersonalLimpeza_') && !k.startsWith('firebase:')), b.uid, 25000); await espera(500); const v = await olhar(cel);
    ver('excluído pelo professor: conectado, mas fica de fora, e o que estava no celular é apagado', tinha > 0 && limpou && naEntrada(v), {tinha, resto: await resto(), ...v});
    await cel.semRede(); const s = await reabrir(cel); ver('excluído pelo professor: em modo avião, não vê o treino', naEntrada(s) && !s.salvo, s); await b.fim();
  },
  async function professorPorEmail() {
    const {b, cel} = await novo(NOVO, 'professor'), v = await porEmail(cel, b, {texto: 'Esta conta é do professor'});
    ver('professor por e-mail, com a caixinha marcada: recusado, o recado fica na tela e o acesso não fica em lugar nenhum', v.marcada && naEntrada(v) && /do professor/.test(v.recado) && !v.noAparelho && !v.nestaAbertura, v);
    const s = await voltarParaOApp(cel); ver('professor por e-mail: sair do app e voltar não abre nada', naEntrada(s) && !s.professor, s);
    const r = await reabrir(cel, 6000); ver('professor por e-mail: fechou, abriu, ninguém conectado', naEntrada(r) && !r.professor && !r.noAparelho, r); await b.fim();
  },
  async function professorPeloGoogle() {
    const {b, cel} = await novo(NOVO, 'professor'); await cel.abrir(3500); await cel.p.tap('#apGoogleAccess'); await ate(cel.p, () => window.APaccounts?.isTeacher()); await espera(800);
    const v = await olhar(cel); ver('professor pelo Google: entra como hoje, e nada fica no aparelho', v.professor && !v.noAparelho && v.nestaAbertura, v);
    const r = await reabrir(cel, 6000); ver('professor pelo Google: fechou, abriu, ninguém conectado', naEntrada(r) && !r.professor, r); await b.fim();
  },
  async function professorJaGuardado() {
    // Celular que ficou com a conta do professor antes desta versão: ela sai dele.
    const {b, cel} = await novo(SEM_PROTECAO, 'professor'); await porEmail(cel, b, {texto: 'Esta conta é do professor'}); await cel.abrir(4000); await ate(cel.p, () => window.APaccounts?.isTeacher(), null, 8000); const antes = await olhar(cel);
    ver('controle: sem a proteção, a conta do professor ficaria no aparelho', antes.professor && antes.noAparelho, antes);
    b.e.pasta = NOVO; await cel.abrir(4000); await ate(cel.p, () => !Object.keys(localStorage).some(k => k.startsWith('firebase:authUser')) && Object.keys(sessionStorage).some(k => k.startsWith('firebase:authUser')), null, 8000); await espera(500); const v = await olhar(cel);
    ver('professor já guardado: a versão nova tira o acesso do aparelho', !v.noAparelho, v); const r = await reabrir(cel, 6000); ver('professor já guardado: na abertura seguinte, ninguém conectado', naEntrada(r) && !r.professor, r); await b.fim();
  },
  async function controleVoltar() {
    const {b, cel} = await novo(SEM_PROTECAO, 'professor'); await porEmail(cel, b, {texto: 'Esta conta é do professor'}); const v = await voltarParaOApp(cel); ver('controle: a prova de sair do app e voltar sabe reprovar', v.professor, v); await b.fim();
  }
];
rodar(SO ? situacoes.filter(f => f.name === SO) : situacoes);
