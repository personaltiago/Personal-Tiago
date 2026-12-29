'use strict';
// O app do aluno abre e funciona sem internet (site-aluno/sem-internet.cjs), e com internet continua valendo sempre o servidor.
// Uso: node equipe/testes/navegador/site-rede-e-hora/sem-internet-chrome.cjs [pacote.agenda.json] [--telas=<pasta>] [--so=<nome>]
const fs = require('node:fs'), path = require('node:path');
const {bancada, rodar, ver, espera, site, pacoteAtual, TMP, RAIZ} = require('./bancada.cjs'), {servicoDesligado} = require(path.join(RAIZ, 'site-aluno/sem-internet.cjs'));
const args = process.argv.slice(2), PACOTE = args.find(a => a.endsWith('.json')) || pacoteAtual(), TELAS = args.find(a => a.startsWith('--telas='))?.slice(8), SO = args.find(a => a.startsWith('--so='))?.slice(5);
if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const foto = (cel, nome) => TELAS ? cel.p.screenshot({path: path.join(TELAS, nome + '.png')}) : null;
const AVISO = 'Treino salvo neste aparelho. Aguardando conexão.', naTela = r => r.tela === 'home' && r.ficha === 'Ficha fictícia';
const trocar = (pasta, nome, f) => { const a = path.join(pasta, nome), t = fs.readFileSync(a, 'utf8'), n = f(t); if (n === t) throw Error('nada mudou em ' + nome); fs.writeFileSync(a, n); };

const NOVO = site(PACOTE);
// Versão seguinte, fictícia: só para ver a troca. Nunca é publicada.
const SEGUINTE = (() => { const p = JSON.parse(fs.readFileSync(PACOTE, 'utf8')); p.version = '9.9.9'; p.sequence++; p.files['index.html'] = p.files['index.html'].replace('</title>', ' seguinte</title>'); const f = path.join(TMP, 'seguinte.json'); fs.writeFileSync(f, JSON.stringify(p)); return site(f); })();
const semBloco = t => t.replace(/<script id="ap-site-aluno-sem-internet">[\s\S]*?<\/script>/, '');

async function pronto(pasta = NOVO) { const b = await bancada(pasta), cel = await b.celular({escala: TELAS ? 2 : 1}); await cel.entrar(); return {b, cel}; }

// Faz a ficha do começo ao fim, como o aluno: iniciar, marcar as séries, finalizar.
async function treinar(cel) {
  await cel.p.getByRole('button', {name: /Iniciar treino/}).first().tap(); await espera(400);
  await cel.p.evaluate(() => { beginExerciseWorkout(); toggleExerciseSet(0, 0, true); toggleExerciseSet(0, 1, true); toggleExerciseSet(1, 0, true); finishExerciseWorkout(); });
  await cel.p.selectOption('#exFinishIntensity', {label: 'Moderada'}); await cel.p.tap('#exFinishConfirm'); await espera(900);
}
const historico = cel => cel.p.evaluate(() => exStore().history.length);
const chegaram = async (b, prazo = 60000) => { for (let t = Date.now(); Date.now() - t < prazo && !await b.professor.treinosRecebidos();) await espera(400); };
// A cota do banco acaba com o app aberto. Trocar de rede (Wi-Fi para 4G) faz o app perguntar tudo de novo na hora.
const COM_PRESSA = () => site(PACOTE, p => trocar(p, 'index.html', t => t.replace('DE_NOVO = 60000', 'DE_NOVO = 3000')));
async function acabaACota(b, cel) { b.e.firebase = 'cota'; b.cortar(); await cel.ctx.setOffline(true); await espera(300); await cel.ctx.setOffline(false); }

const situacoes = [
  async function aviao() {
    const {b, cel} = await pronto(); ver('avião: a página fica guardada', await cel.copia());
    ver('avião: guardar a página não baixa de novo os 4 MB', b.e.pedidos.filter(x => x === 'baixou /index.html').length === 1, b.e.pedidos.filter(x => /^baixou/.test(x)));
    await cel.semRede(); const r = await cel.abrir(); await espera(300); const v = await cel.olhar(); await foto(cel, 'aviao');
    ver('avião: abre com o treino, em menos de 5 s', naTela(v) && r.ms < 5000, {...v, ms: r.ms, erro: r.erro}); ver('avião: avisa que é o treino salvo', v.aviso === AVISO, v.aviso);
    await espera(12500); const d = await cel.olhar(); ver('avião: depois de 12 s continua, e o treino salvo não é apagado', naTela(d) && d.salvo, d);
    await b.professor.fichaNova('Ficha nova'); await cel.comRede();
    await cel.p.waitForFunction(() => window.__AP_STUDENT_CONTEXT?.area?.plans?.[0]?.name === 'Ficha nova', null, {timeout: 60000}).catch(() => {}); await espera(300); const n = await cel.olhar();
    ver('avião: a internet volta, a ficha nova chega sozinha e o aviso some', n.ficha === 'Ficha nova' && !n.aviso, n); ver('avião: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function outroDia() {
    const {b, cel} = await pronto(); await cel.copia();
    // O acesso do Firebase vale 1 hora: quem abre no dia seguinte sempre chega com ele vencido.
    await cel.p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('firebase:authUser')), u = JSON.parse(localStorage[k]); u.stsTokenManager.expirationTime = Date.now() - 864e5; localStorage[k] = JSON.stringify(u); });
    await cel.semRede(); const r = await cel.abrir(); ver('no dia seguinte, com o acesso vencido: abre com o treino', naTela(r), r); await b.fim();
  },
  async function sinalFraco() {
    const {b, cel} = await pronto(); await cel.copia(); await cel.semRede('pendurado'); const r = await cel.abrir(); await espera(300); const v = await cel.olhar();
    ver('sinal que conecta e não responde: abre com o treino em até 12 s', naTela(v) && r.ms < 12000, {...v, ms: r.ms}); if (SO) console.log('       tempo: ' + r.ms + ' ms'); await b.fim();
  },
  async function bancoForaDoAr() {
    const {b, cel} = await pronto(); b.e.firebase = 'caido'; b.cortar(); const r = await cel.abrir();
    ver('só o banco fora do ar: abre com o treino', naTela(r), r); await b.fim();
  },
  async function siteForaDoAr() {
    const {b, cel} = await pronto(); await cel.copia(); b.e.site = 'erro'; const r = await cel.abrir();
    ver('site respondendo erro: abre com o treino pela cópia', naTela(r), r); b.e.site = 'ok'; await cel.abrir(); ver('a página de erro não entra no lugar da cópia', await cel.copia('ap-site-aluno-atualiza')); await b.fim();
  },
  async function treinoInteiro() {
    const {b, cel} = await pronto(); await cel.copia(); await cel.semRede(); await cel.abrir(); await treinar(cel); await foto(cel, 'treino-finalizado');
    ver('treino feito sem internet: fica no histórico e nada chega ao professor ainda', await historico(cel) === 1 && await b.professor.treinosRecebidos() === 0);
    await cel.abrir(); ver('treino feito sem internet: fechou, abriu, continua lá', await historico(cel) === 1);
    await cel.comRede(); await chegaram(b); await espera(1500); await cel.abrir(); await espera(1500);
    ver('treino feito sem internet: chega ao professor quando a rede volta, uma vez só', await b.professor.treinosRecebidos() === 1, await b.professor.treinosRecebidos());
    ver('treino feito sem internet: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function cotaAcabou() {
    const {b, cel} = await pronto(COM_PRESSA()); await acabaACota(b, cel);
    await cel.p.waitForFunction(t => document.body.textContent.includes(t), AVISO, {timeout: 20000}).catch(() => {}); await espera(4000); const v = await cel.olhar();
    ver('cota do banco acaba com o app aberto: o aluno continua, com o treino e o aviso', naTela(v) && v.salvo && v.aviso === AVISO && !v.recado, v);
    const r = await cel.abrir(); await espera(300); const w = await cel.olhar(); ver('cota esgotada: abre com o treino, em menos de 5 s', naTela(w) && w.aviso === AVISO && r.ms < 5000, {...w, ms: r.ms});
    await treinar(cel); ver('cota esgotada: treina até o fim, e o treino fica guardado', await historico(cel) === 1 && await b.professor.treinosRecebidos() === 0);
    await b.professor.fichaNova('Ficha nova'); await cel.comRede(); const nova = await cel.p.waitForFunction(() => window.__AP_STUDENT_CONTEXT?.area?.plans?.[0]?.name === 'Ficha nova', null, {timeout: 40000}).then(() => true, () => false);
    await chegaram(b); await espera(1500); ver('a cota volta: a ficha nova chega sozinha, e o treino vai para o professor uma vez só', nova && !(await cel.olhar()).aviso && await b.professor.treinosRecebidos() === 1, {nova, ...await cel.olhar(), treinos: await b.professor.treinosRecebidos()});
    ver('cota esgotada: sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function cotaDesligado() {
    const {b, cel} = await pronto(COM_PRESSA()); await acabaACota(b, cel); await espera(6000); const antes = naTela(await cel.olhar()); await b.professor.cadastro({ativo: false}); await cel.comRede();
    await cel.p.waitForFunction(() => document.body.dataset.view === 'login', null, {timeout: 40000}).catch(() => {}); const v = await cel.olhar();
    ver('aluno desligado com a cota esgotada: sai quando ela volta', antes && v.tela === 'login' && !v.ficha && /liberado pelo professor/.test(v.recado), {antes, ...v}); await b.fim();
  },
  async function quedaNaAbertura() {
    const {b, cel} = await pronto(); // A rede morre entre a leitura do cadastro e a chegada do treino.
    await cel.ctx.route('**/__corta', r => { b.e.firebase = 'caido'; b.cortar(); return r.fulfill({body: ''}); });
    await cel.ctx.addInitScript(() => window.addEventListener('ap-student-ready', () => { const x = new XMLHttpRequest(); x.open('GET', '/__corta', false); try { x.send(); } catch (_) {} }, {once: true}));
    await cel.abrir(); await espera(24000); const v = await cel.olhar(); ver('rede cai na abertura: não expulsa o aluno nem apaga o treino', naTela(v) && v.salvo && !v.recado, v); await b.fim();
  },
  async function versaoNova() {
    const {b, cel} = await pronto(); await cel.copia(); const titulo = () => cel.p.title(); b.e.pasta = SEGUINTE; await cel.abrir();
    ver('versão nova publicada: com internet, abre a nova na primeira vez', / seguinte$/.test(await titulo()), await titulo()); ver('versão nova publicada: a cópia é trocada', await cel.copia(' seguinte</title>'));
    await cel.semRede(); const r = await cel.abrir(); ver('versão nova publicada: sem internet, abre a nova', naTela(r) && / seguinte$/.test(await titulo()), r); await b.fim();
  },
  async function paginaCortada() {
    const {b, cel} = await pronto(); await cel.copia(); b.e.pasta = SEGUINTE; b.e.site = 'cortado'; await cel.abrir(6000).catch(() => {}); await espera(800); await cel.semRede(); const r = await cel.abrir();
    ver('download cortado no meio: a cópia boa continua valendo', naTela(r) && !/ seguinte$/.test(await cel.p.title()), r); await b.fim();
  },
  async function alunoDesligado() {
    const {b, cel} = await pronto(); await cel.copia(); await b.professor.cadastro({ativo: false}); await espera(1500); await cel.semRede(); const r = await cel.abrir();
    ver('aluno desligado: sem internet não entra pela cópia', r.tela === 'login' && !r.ficha, r); await b.fim();
  },
  async function desligadoLonge() {
    const {b, cel} = await pronto(); await cel.copia(); await cel.semRede(); await cel.abrir(); await b.professor.cadastro({ativo: false}); await cel.comRede();
    await cel.p.waitForFunction(() => document.body.dataset.view === 'login', null, {timeout: 60000}).catch(() => {}); const v = await cel.olhar();
    ver('aluno desligado enquanto estava sem internet: sai quando ela volta', v.tela === 'login' && !v.ficha && /liberado pelo professor/.test(v.recado), v); await b.fim();
  },
  async function saiuDaConta() {
    const {b, cel} = await pronto(); await cel.copia(); ver('sair da conta: antes, o cadastro está guardado', (await cel.olhar()).cadastro); await cel.p.evaluate(() => APaccounts.logout()); await espera(700);
    ver('sair da conta: o cadastro guardado é apagado', !(await cel.olhar()).cadastro); await cel.semRede(); const r = await cel.abrir(7000); ver('sair da conta: sem internet, ninguém entra', !r.ficha, r); await b.fim();
  },
  async function navegadorComum() {
    const b = await bancada(NOVO), cel = await b.celular({instalado: false}); await cel.abrir(1500); await espera(3000);
    const v = await cel.p.evaluate(async () => ({instalar: !!document.getElementById('apSiteInstalar'), sw: !!await navigator.serviceWorker.getRegistration(), caixas: (await caches.keys()).length}));
    ver('no navegador comum só existe a tela de instalar: nada é guardado', v.instalar && !v.sw && !v.caixas, v); await b.fim();
  },
  async function celularAntigo() {
    // Sem DecompressionStream (iPhone até o iOS 16.3) o app busca o SDK no gstatic.com: o que ele baixar uma vez também tem de abrir sem rede.
    const pasta = fs.mkdtempSync(path.join(TMP, 'sdk-')), nomes = ['app', 'auth', 'firestore'].map(n => 'firebase-' + n + '.js'); for (const n of nomes) fs.writeFileSync(path.join(pasta, n), 'export const nome=' + JSON.stringify(n) + ';');
    const {b, cel} = await pronto(); await cel.copia(); b.e.sdkReserva = pasta; await cel.abrir(); const ler = () => cel.p.evaluate(l => Promise.all(l.map(n => import('https://www.gstatic.com/firebasejs/10.12.5/' + n).then(m => m.nome, () => 'falhou'))), nomes);
    const antes = await ler(); await espera(500); await cel.semRede(); await cel.abrir(); const depois = await ler(); ver('celular antigo: o SDK de reserva também fica guardado', antes.join() === nomes.join() && depois.join() === nomes.join(), {antes, depois}); await b.fim();
  },
  async function desligar() {
    const {b, cel} = await pronto(); await cel.copia(); // LIGADO = false em sem-internet.cjs
    b.e.pasta = site(PACOTE, p => { trocar(p, 'index.html', semBloco); fs.writeFileSync(path.join(p, 'sw.js'), '(' + servicoDesligado + ')(self);'); });
    await cel.abrir(); const v = await cel.p.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration()) && !(await caches.keys()).length, null, {timeout: 20000, polling: 300}).then(() => true, () => false);
    ver('desligar o recurso: some dos celulares na abertura seguinte', v); const r = await cel.abrir(); ver('desligar o recurso: o app continua abrindo com internet', naTela(r), r); await b.fim();
  },
  async function controles() {
    // As provas acima têm de reprovar o site sem a correção.
    const {b, cel} = await pronto(site(PACOTE, p => { trocar(p, 'index.html', semBloco); fs.rmSync(path.join(p, 'sw.js')); })); await espera(2500); b.e.firebase = 'caido'; b.cortar(); const r = await cel.abrir();
    ver('controle: sem a correção, banco fora do ar joga o aluno no login', r.tela === 'login' && !r.ficha, r); await cel.semRede(); const s = await cel.abrir(); ver('controle: sem a correção, o app não abre em modo avião', !!s.erro, s); await b.fim();
  },
  async function controleCota() {
    const {b, cel} = await pronto(site(PACOTE, p => { trocar(p, 'index.html', semBloco); fs.rmSync(path.join(p, 'sw.js')); })); await acabaACota(b, cel);
    await cel.p.waitForFunction(() => document.body.dataset.view === 'login', null, {timeout: 20000}).catch(() => {}); const v = await cel.olhar(); ver('controle: sem a correção, a cota esgotada tira do app quem está dentro', v.tela === 'login' && !v.ficha, v); await b.fim();
  },
  async function controleTreino() {
    const {b, cel} = await pronto(site(PACOTE, p => trocar(p, 'index.html', t => t.replace('if (!alvo || i < 1) return', 'if (!alvo || !alvo.cadastro || i < 1) return')))); await cel.copia(); await cel.semRede(); await cel.abrir(); await espera(1500); const v = await cel.olhar();
    ver('controle: sem proteger o treino, ele seria apagado do celular', !v.salvo, v); await b.fim();
  }
];
rodar(SO ? situacoes.filter(f => f.name === SO) : situacoes);
