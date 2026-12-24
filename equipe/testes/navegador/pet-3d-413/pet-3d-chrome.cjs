'use strict';
// Pet em 3D (1.12.413) no Chromium: as páginas REAIS do pacote, área do aluno e painel do professor, com dados FICTÍCIOS e sem rede.
// Aqui está só o que é do 3D. Compra, comida, bola, carinho, botão voltar, troca de conta e volta à versão anterior continuam cobertos por
// ../pet-jogavel-412/pet-jogavel-chrome.cjs, que roda igual com este pacote. O pacote de referência (1.12.412) é o CONTROLE.
// Uso (da raiz): node equipe/testes/navegador/pet-3d-413/pet-3d-chrome.cjs [pacote.agenda.json] [--cena=<nome>[,<nome>]] [--telas=<pasta>]
// Bancada: Chromium com placa de vídeo simulada. Não vale como teste no Xiaomi nem no iPhone.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const RAIZ = path.resolve(__dirname, '../../../..'), PET = path.join(RAIZ, 'tools/pet-jogavel'), P = require(path.join(PET, 'prova/abrir.cjs')), A = require(path.join(PET, 'prova/artes.cjs')), {QUADRO, MEDE} = require(path.join(PET, 'prova/passeio.cjs')), L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const args = process.argv.slice(2), arq = args.find(a => a.endsWith('.agenda.json')), opcao = n => args.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3), TELAS = opcao('telas'), SO = opcao('cena')?.split(',');
if (arq) P.usa(L.lerJson(path.resolve(arq)).files); if (TELAS) fs.mkdirSync(TELAS, {recursive: true});
const espera = ms => new Promise(r => setTimeout(r, ms)), foto = async (p, n) => { if (TELAS) await p.screenshot({path: path.join(TELAS, n + '.png')}); }, texto = (p, s) => p.evaluate(s => document.querySelector(s)?.textContent || '', s);
const fecha = async p => { await p.tap('.apj-fecha'); await p.waitForFunction(() => !document.getElementById('apPetJogo'), null, {timeout: 20000}); };
const bloco = (paginas, n, id) => { const b = L.blocos(paginas[n]).get(id); return b && paginas[n].slice(b.inicio, b.fim); };
const FASES = ['baby', 'teen', 'adult'], PELOS = e => ['original', ...A.ORDEM[e].filter(Boolean)];

// os nove corpos: cada bicho abre com o corpo da fase em que está, e a fase nova entra na próxima vez que ele brinca, sem reabrir o aplicativo
const corpos = especie => async (nav, ver) => {
  const pelo = {kitten: 'calico', wolf: 'brown', capybara: 'chocolate'}[especie], r = await P.aluno({nav, tela: {width: 360, height: 740}, pet: {especie, fase: 'baby', cor: pelo, tem: ['color-' + especie + '-' + pelo]}}), {p} = r;
  await p.evaluate(() => { window.__abertos = []; const d = APMascotAssetCodec.decode; window.APMascotAssetCodec = {...APMascotAssetCodec, decode(t) { window.__abertos.push(t.length); return d(t); }}; });
  for (const fase of FASES) {
    if (fase !== 'baby') { await p.evaluate(xp => { APStudentPet.save({...APmascot.state(), xp}); APmascot.refreshHome?.(); }, {teen: 900, adult: 2000}[fase]); await espera(300); }
    await P.jogar(r); const q = await p.evaluate(() => { const C = AP_PET_BRINCAR.jogo.aberto().cena(), a = window.__abertos.splice(0); return {especie: C.pet.m.especie, chave: C.pet.chave, nome: C.pet.m.nome, abertos: a.length, vertices: C.pet.m.n}; });
    ver(`${especie} ${fase}: corpo próprio e a pelagem escolhida`, q.chave === `${especie}/${fase}/${pelo}` && q.especie === especie && q.nome === `${especie}/${fase}`, q); ver(`${especie} ${fase}: abriu só o corpo que ia usar`, q.abertos === (fase === 'baby' ? 2 : 1), q); await espera(500); await foto(p, `corpo-${especie}-${fase}`); await fecha(p);
  }
  ver(especie + ': sem erro de JavaScript', !r.erros.length, r.erros); await r.fecha();
};
// andar, correr, virar e pular, com o tempo simulado quadro a quadro: aponta para onde anda; cabeça e pernas não mudam de medida
const passeio = especie => async (nav, ver) => {
  for (const fase of FASES) {
    const r = await P.aluno({nav, pet: {especie, fase, casa: 'home-lake'}}), {p} = r; await P.jogar(r);
    const m = await p.evaluate(([Q, M]) => {
      const C = AP_PET_BRINCAR.jogo.aberto().cena(), b = C.b, S = {}, quadro = new Function('C', 'b', 'S', 'dt', 't', Q), dt = 1 / 60; let n = 41; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; C.desliga(); let maior = 0;
      for (let k = 0; k < 60 * 100; k++) { const t = k * dt, s = k % 660; if (s === 300) C.pula(1); if (s === 480) C.vai(b.u < .6 ? 1 : .2, .62 + Math.random() * .24, true); if (s === 600) b.ativo = C.tempo(); C.passa(dt); quadro(C, b, S, dt, t); maior = Math.max(maior, b.y); }
      return {...new Function('C', 'b', 'S', M)(C, b, S), pulo: +maior.toFixed(3)};
    }, [QUADRO, MEDE]);
    ver(`${especie} ${fase}: aponta para onde anda (média ${m.desvio}°, máximo ${m.desvioMax}°)`, m.desvio < 3 && m.desvioMax < 12 && m.andou > 20, m); ver(`${especie} ${fase}: pulou, e cabeça e pernas têm a mesma medida do começo ao fim`, m.pulo > .02 && m.cabeca < .01 && m.pernas < .01 && !m.nan, m); ver(`${especie} ${fase}: não sai do gramado`, m.fora < .05, m.fora); ver(`${especie} ${fase}: sem erro`, !r.erros.length, r.erros); await r.fecha();
  }
};
const CENAS = {
  corposGato: corpos('kitten'), corposLobo: corpos('wolf'), corposCapivara: corpos('capybara'), passeioGato: passeio('kitten'), passeioLobo: passeio('wolf'), passeioCapivara: passeio('capybara'),
  // a pose escolhida é do cartão: na hora de brincar entra o corpo 3D, e ao sair o cartão está como antes
  async pose(nav, ver) {
    for (const [especie, pose] of [['wolf', 'sit'], ['kitten', 'sit']]) {
      const r = await P.aluno({nav, pet: {especie, fase: 'teen', pose}}), {p} = r, le = () => p.evaluate(() => ({pose: APMascotModel.pose(APmascot.state()).id, desenho: document.querySelector('#apMascotHome image[data-mascot-photo]').getAttribute('href'), original: APMascotArt.portrait({...APmascot.state(), poses: {}}), moedas: APmascot.state().coins})), antes = await le();
      ver(especie + ': o cartão mostra a pose, que é outro desenho', antes.pose === pose && antes.desenho !== antes.original, antes.pose); await P.jogar(r); ver(especie + ': brincando, é o corpo 3D', await p.evaluate(() => AP_PET_BRINCAR.jogo.aberto().cena().pet.m.n > 3000)); await foto(p, 'pose-' + especie); await fecha(p);
      const depois = await le(); ver(especie + ': ao sair, a mesma pose no cartão', depois.pose === pose && depois.desenho === antes.desenho && depois.moedas === antes.moedas, depois.pose); ver(especie + ': sem erro', !r.erros.length, r.erros); await r.fecha();
    }
  },
  // guarda-roupa: o dedo gira o bicho até as costas e sobe a câmera; fora dele, o dedo não gira
  async girar(nav, ver) {
    const r = await P.aluno({nav, pet: {especie: 'capybara', fase: 'teen', usa: {body: 'hoodie', head: 'cap'}}}), {p} = r, le = () => p.evaluate(() => { const C = AP_PET_BRINCAR.jogo.aberto().cena(); return [C.b.psi, C.pet.V.phi]; }), passa = async (dx, dy) => { const s = await p.context().newCDPSession(p), e = (type, x, y) => s.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]}); await e('touchStart', 195, 300); for (let i = 1; i <= 12; i++) { await e('touchMove', 195 + dx * i / 12, 300 + dy * i / 12); await espera(25); } await e('touchEnd'); await s.detach(); await espera(900); };
    await P.jogar(r); await p.tap('[data-gaveta=roupas]'); await espera(900); const a = await le(); await foto(p, 'girar-frente'); await passa(150, 0); const b = await le(); await foto(p, 'girar-lado'); await passa(100, 0); const c = await le(); await foto(p, 'girar-costas'); await passa(0, 110); const d = await le(); await foto(p, 'girar-cima');
    const volta = x => Math.abs(x - 2 * Math.PI * Math.round(x / (2 * Math.PI))); ver('arrastar para o lado gira o pet', volta(b[0] - a[0]) > 1, [a, b]); ver('mais um pouco, e ele fica de costas', volta(c[0]) > 2.3, c); ver('arrastar para baixo mostra por cima', d[1] > c[1] + .3, [c, d]); ver('sem erro', !r.erros.length, r.erros); await r.fecha();
  },
  // corpo que não veio inteiro: avisa, deixa tentar de novo e deixa sair; o resto do aplicativo segue
  async corpoRuim(nav, ver) {
    const guarda = P.html(), c = guarda['cadastro.html'], i = c.indexOf('\nkitten/teen '), ruim = {...guarda, 'cadastro.html': c.slice(0, i + 40) + c.slice(i + 60)}; ver('controle: achou o corpo no pacote', i > 0); P.usa(ruim); const r = await P.aluno({nav, pet: {especie: 'kitten', fase: 'teen'}}); P.usa(guarda); const {p} = r;
    await p.tap('#apMascotHome .ap-habitat-play'); await p.waitForFunction(() => /Não carregou/.test(document.querySelector('.apj-espera')?.textContent || ''), null, {timeout: 30000}); ver('avisa e oferece tentar de novo', /Tentar de novo/.test(await texto(p, '.apj-espera'))); await p.tap('[data-tenta]'); await espera(1500); ver('tentar de novo não trava', /Não carregou/.test(await texto(p, '.apj-espera'))); await fecha(p);
    ver('dá para sair, e a tela inicial continua', await p.evaluate(() => document.body.dataset.view === 'home' && !!document.querySelector('#apMascotHome image[data-mascot-photo]'))); ver('sem erro solto', !r.erros.length, r.erros); await r.fecha();
  },
  // o aparelho derruba o gráfico (aplicativo em segundo plano): a cena volta com o mesmo corpo e a mesma roupa
  async queda(nav, ver) {
    const r = await P.aluno({nav, pet: {especie: 'wolf', fase: 'adult', usa: {head: 'beanie'}}}), {p} = r; await P.jogar(r); for (const volta of [true, false]) {
      await p.evaluate(volta => { const x = document.querySelector('.apj-cena').getContext('webgl').getExtension('WEBGL_lose_context'); x.loseContext(); if (volta) setTimeout(() => x.restoreContext(), 300); }, volta); await p.waitForFunction(() => !document.querySelector('#apPetJogo.pronto'), null, {timeout: 8000}); await p.waitForSelector('#apPetJogo.pronto', {timeout: 60000});
      ver(volta ? 'o gráfico volta e a cena continua' : 'o gráfico não volta: a cena recomeça sozinha', await p.evaluate(() => { const C = AP_PET_BRINCAR.jogo.aberto().cena(); return C.pet.chave === 'wolf/adult/original' && !C.G.perdido(); })); } await foto(p, 'queda'); await fecha(p); ver('sem erro', !r.erros.length, r.erros); await r.fecha();
  },
  // roupa do cartão: a camada gerada pelo motor novo é a mesma que a do 1.12.412, em todas as pelagens e com todas as peças
  async camada(nav, ver) {
    const antes = Object.fromEntries(L.PAGINAS.map(n => [n, A.pagina(n)])), abre = paginas => zlib.gunzipSync(Buffer.from(A.decodifica(bloco(paginas, 'cadastro.html', 'ap-pet-jogo-runtime').trim()))).toString('utf8'), CONJ = [{head: 'cap', face: 'shades', neck: 'medal', body: 'shirt'}, {head: 'crown', neck: 'bandana', body: 'hoodie'}], MAIS = [{head: 'band', neck: 'bowtie'}, {head: 'beanie'}, {head: 'bow', neck: 'bandana', body: 'shirt'}];
    const pedidos = Object.keys(A.ORDEM).flatMap(e => FASES.flatMap(f => PELOS(e).flatMap(c => [...CONJ, ...(c === 'original' ? MAIS : [])].map(usa => ({chave: `${e}/${f}/${c}`, usa}))))), gera = async motor => { const p = await nav.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({content: motor}); const R = []; for (let i = 0; i < pedidos.length; i += 12) R.push(...await p.evaluate(async l => { const J = AP_PET_BRINCAR, o = []; for (const q of l) o.push(JSON.stringify(await J.camada.gera({img: await J.carrega(q.uri), rig: J.rigs[q.chave], chave: q.chave, usa: q.usa, cor: '#138cff', figuras: J.figuras}))); return o; }, pedidos.slice(i, i + 12).map(q => ({...q, uri: A.retrato(q.chave)})))); await p.close(); return R; };
    const [x, y] = await Promise.all([gera(abre(antes)), gera(abre(P.html()))]), dif = pedidos.filter((q, i) => x[i] !== y[i]).map(q => q.chave + JSON.stringify(q.usa)); ver(`${pedidos.length} camadas de roupa idênticas às da 1.12.412`, !dif.length && x.length === pedidos.length && x.every(s => s.length > 200), dif.slice(0, 6)); const itens = new Function(A.loja() + ';return globalThis.APMascotModel || APMascotModel')().catalog.filter(i => /^(head|face|neck|body)$/.test(i.slot || i.kind || i.type || '')).map(i => i.id); ver('controle: todas as peças da loja entraram na comparação', itens.length > 8 && itens.every(i => pedidos.some(q => Object.values(q.usa).includes(i))) && pedidos.every(q => Object.values(q.usa).every(i => itens.includes(i))), itens.filter(i => !pedidos.some(q => Object.values(q.usa).includes(i)))); ver('controle: as camadas são diferentes entre si', new Set(x).size > pedidos.length * .95, new Set(x).size);
  }
};
(async () => {
  const nav = await P.navegador(), fila = Object.keys(CENAS).filter(n => !SO || SO.includes(n)); let total = 0, falhas = 0; const t0 = Date.now();
  await Promise.all([1, 2, 3].map(async () => { while (fila.length) { const n = fila.shift(), linhas = [], ver = (nome, v, d = '') => { total++; if (!v) falhas++; linhas.push((v ? '  OK     ' : '  FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 700))); }, t = Date.now(); try { await CENAS[n](nav, ver); } catch (e) { ver('a cena terminou', false, String(e.stack).slice(0, 900)); } console.log(n + ' (' + Math.round((Date.now() - t) / 1000) + ' s)\n' + linhas.join('\n')); } }));
  await nav.close(); console.log(`${total - falhas}/${total} em ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(falhas ? 1 : 0);
})();
