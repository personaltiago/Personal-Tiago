'use strict';
// "Excluir conta" no Perfil do aluno: dois avisos e o pedido pronto no WhatsApp do professor; nada é apagado (site-aluno/excluir-conta.cjs).
// Uso: node equipe/testes/navegador/site-rede-e-hora/excluir-conta-chrome.cjs [pacote.agenda.json] [--telas=<pasta>]
const fs = require('node:fs'), path = require('node:path');
const {bancada, rodar, ver, espera, ate, site, pacoteAtual} = require('./bancada.cjs');
const args = process.argv.slice(2), PACOTE = args.find(a => a.endsWith('.json')) || pacoteAtual(), TELAS = args.find(a => a.startsWith('--telas='))?.slice(8);
if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const NOVO = site(PACOTE);
const foto = async (cel, nome) => { if (TELAS) { await espera(350); await cel.p.screenshot({path: path.join(TELAS, nome + '.png')}); } };
// O WhatsApp não abre aqui: anota o endereço que abriria.
const ABRIR = () => { window.__abertos = []; window.open = u => { window.__abertos.push(String(u)); return null; }; };
const numero = d => ({trainer: {name: 'Professor Fictício', ...(d ? {whatsapp: d} : {})}});
const novo = async extra => { const b = await bancada(NOVO); await b.professor.ficha(extra); const cel = await b.celular({inicio: ABRIR, escala: TELAS ? 2 : 1}); await cel.entrar(); await cel.p.evaluate(() => route('profile')); await espera(600); return {b, cel}; };
const janela = cel => cel.p.evaluate(() => { const d = document.getElementById('apExcluirJanela'); return {aberta: d.open, titulo: d.querySelector('h2').textContent, texto: d.querySelector('#apExcluirTexto').textContent, letra: parseFloat(getComputedStyle(d.querySelector('p') || d).fontSize), botoes: [...d.querySelectorAll('button')].map(x => x.textContent), cabe: d.scrollWidth <= d.clientWidth, abertos: window.__abertos}; });
const tocar = async (cel, nome) => { await cel.p.locator('#apExcluirJanela button', {hasText: nome}).tap(); await espera(200); };
const abrir = async cel => { await cel.p.locator('#apExcluirConta').tap(); await espera(200); };

rodar([
  async function pedido() {
    const {b, cel} = await novo(numero('5565999990001'));
    const lista = await cel.p.evaluate(() => [...document.querySelectorAll('#profileScreen .profile-options>.profile-option')].filter(x => x.checkVisibility()).map(x => x.querySelector('strong').textContent));
    ver('é a penúltima opção, antes de “Sair da conta”', lista.at(-2) === 'Excluir conta' && lista.at(-1) === 'Sair da conta', lista);
    await cel.p.locator('#apExcluirConta').scrollIntoViewIfNeeded(); await foto(cel, '1-perfil');
    await abrir(cel); const a = await janela(cel); await foto(cel, '2-aviso');
    ver('primeiro aviso: permanente, sem volta, em letra grande', a.aberta && /permanente/.test(a.texto) && /não tem como recuperar/.test(a.texto) && a.letra >= 18 && a.cabe && !a.abertos.length, a);
    await tocar(cel, 'Cancelar'); ver('cancelar fecha e não pede nada', await janela(cel).then(j => !j.aberta && !j.abertos.length));
    await abrir(cel); await tocar(cel, 'Confirmar'); const c = await janela(cel); await foto(cel, '3-certeza');
    ver('segundo aviso: “Você tem certeza?”, ainda sem pedir nada', c.aberta && c.titulo === 'Você tem certeza?' && !c.abertos.length, c);
    await tocar(cel, 'Não, quero manter'); ver('“Não, quero manter” fecha e não pede nada', await janela(cel).then(j => !j.aberta && !j.abertos.length));
    await abrir(cel); ver('ao abrir de novo, recomeça no primeiro aviso', (await janela(cel)).titulo === 'Excluir a sua conta?');
    await cel.p.keyboard.press('Escape'); await espera(200); ver('Esc fecha só o aviso e continua no Perfil', !(await janela(cel)).aberta && await cel.p.locator('#apExcluirConta').isVisible());
    await abrir(cel); await cel.p.evaluate(() => history.back()); await espera(500); ver('“voltar” do celular: o aviso não sobra na tela', !(await janela(cel)).aberta); await cel.p.evaluate(() => route('profile')); await espera(400);
    const antes = await cel.olhar();
    await abrir(cel); await tocar(cel, 'Confirmar'); await tocar(cel, 'Sim, pedir exclusão'); const f = await janela(cel); await foto(cel, '4-enviar');
    const u = new URL(f.abertos[0] || 'http://nada/');
    ver('abre o WhatsApp do professor, uma vez, com o pedido e o nome', f.abertos.length === 1 && u.origin + u.pathname === 'https://wa.me/5565999990001' && u.searchParams.get('text') === 'Olá! Quero excluir a minha conta do Agenda Personal e os meus dados. Meu nome: Aluno Fictício.', f.abertos);
    ver('na mensagem não vai e-mail, telefone nem identificador do aluno', !!f.abertos[0] && ![b.email, b.uid, '65999990000', 'aluno-ficticio'].some(x => decodeURIComponent(f.abertos[0]).includes(x)), f.abertos);
    ver('diz que falta enviar e que a conta continua ativa', f.titulo === 'Falta enviar a mensagem' && /continua ativa/.test(f.texto), f);
    await tocar(cel, 'Entendi'); const depois = await cel.olhar(); await cel.abrir(9000); const reaberto = await cel.olhar();
    ver('nada foi apagado: continua na conta, com o treino, também depois de fechar e abrir', antes.ficha === 'Ficha fictícia' && depois.ficha === antes.ficha && depois.salvo && reaberto.ficha === antes.ficha, {antes, depois, reaberto});
    ver('sem erro de JavaScript', !b.erros.length, b.erros); await b.fim();
  },
  async function numeroSemPais() {
    const {b, cel} = await novo(numero('65999990001')); await abrir(cel); await tocar(cel, 'Confirmar'); await tocar(cel, 'Sim, pedir exclusão');
    const f = await janela(cel); ver('número sem o 55: completa', !!f.abertos[0]?.startsWith('https://wa.me/5565999990001?'), f.abertos); await b.fim();
  },
  async function semNumero() {
    const {b, cel} = await novo(numero('')); await abrir(cel); await tocar(cel, 'Confirmar'); await tocar(cel, 'Sim, pedir exclusão');
    const f = await janela(cel); ver('professor sem WhatsApp cadastrado: orienta e não abre nada', !f.abertos.length && f.titulo === 'Fale com o seu professor' && /Nada foi excluído/.test(f.texto), f); await b.fim();
  },
  async function saiu() {
    const {b, cel} = await novo(numero('5565999990001')); await abrir(cel); await cel.p.evaluate(() => APaccounts.logout());
    ver('saiu da conta com o aviso aberto: ele fecha', await ate(cel.p, () => !document.getElementById('apExcluirJanela').open, null, 8000)); await b.fim();
  },
  async function telaPequena() {
    const {b, cel} = await novo(numero('5565999990001')); await cel.p.setViewportSize({width: 320, height: 480}); await abrir(cel);
    const v = await cel.p.evaluate(() => { const d = document.getElementById('apExcluirJanela'), r = d.getBoundingClientRect(), b = [...d.querySelectorAll('button')].at(-1); b.scrollIntoView(); const q = b.getBoundingClientRect(); return {dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, botao: q.bottom <= innerHeight && q.height >= 44, cabe: d.scrollWidth <= d.clientWidth}; });
    ver('tela de 320 × 480: cabe e o último botão é alcançável', v.dentro && v.botao && v.cabe, v); await b.fim();
  }
]);
