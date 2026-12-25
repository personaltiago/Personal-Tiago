// Página de prévia: cartão do aluno + escolhas de teste. As regras (moedas, compras, roupas) são as mesmas que vão para o aplicativo.
{
  const M = APMascotModel, $ = id => document.getElementById(id), CHAVE = 'previa-pet-v1';
  const FASES = [['baby', 'Filhote', 0], ['teen', 'Adolescente', 700], ['adult', 'Adulto', 1900]];
  const CORES = ['#f52283', '#f0444a', '#ff942e', '#ffd43d', '#00d98d', '#06d0d2', '#138cff', '#8f35df'];
  const LUGARES = M.catalog.filter(i => i.kind === 'home');
  const FALAS = {capybara: 'Vamos brincar um pouco antes do treino?', kitten: 'Achei um lugar ótimo para correr. Vem?', wolf: 'Joga a bola que eu busco!'};
  const hoje = () => M.dateKey(Date.now());
  const pecas = {}; // arquivos de arte, carregados só quando precisa
  const arquivo = n => pecas[n] || (pecas[n] = new Promise((ok, ruim) => { const s = document.createElement('script'); s.src = n + '.js'; s.onload = ok; s.onerror = () => { delete pecas[n]; ruim(Error(n)); }; document.head.append(s); }));
  const inicio = () => ({fase: 'teen', cor: CORES[0], pet: {...M.fresh(3), name: 'Nino', species: 'kitten', coins: 600, owned: ['ball', ...LUGARES.map(l => l.id)]}, cuidado: null, feito: ''});
  let v; try { v = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {} v = window.claude?.hot?.data?.pet ? window.claude.hot.data : v; if (!v || !v.pet) v = inicio(); v.pet = M.read({...v.pet, xp: FASES.find(f => f[0] === v.fase)[2]});
  const grava = () => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) {} };
  window.claude?.hot?.snapshot?.(() => v);
  const pelo = () => M.color(v.pet).id, especie = () => v.pet.species;
  const claro = () => { const t = document.documentElement.dataset.theme; return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches; };
  // o filhote de capivara do aplicativo está sentado; para andar ele usa o corpo do adolescente, menor e com a cabeça maior
  const corpo = () => { const capi = especie() === 'capybara' && v.fase === 'baby'; return {chave: especie() + '/' + (capi ? 'teen' : v.fase) + '/' + pelo(), tamanho: capi ? .72 : undefined, cabeca: capi ? 1.18 : undefined}; };
  const parado = () => especie() + '/' + v.fase + '/' + pelo(); // ilustração do cartão
  const arte = async chave => { await arquivo('arte-' + especie()); const k = chave.split('/'); return ARTE[k[0]][k[1] + '/' + k[2]]; }, foto = () => arte(corpo().chave);

  async function pinta() {
    const cor = v.cor, n = parseInt(cor.slice(1), 16), luz = ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255;
    document.documentElement.style.setProperty('--cor', cor); document.documentElement.style.setProperty('--sobre', luz > .5 ? '#161d10' : '#fff');
    const botoes = (id, l, qual) => { $(id).innerHTML = l.map(([k, t, estilo]) => `<button type="button" data-k="${k}" aria-pressed="${k === qual}" ${estilo ? `style="${estilo}" aria-label="${t}" title="${t}"` : ''}>${estilo ? '' : t}</button>`).join(''); };
    botoes('especies', M.choices.map(c => [c.id, c.name]), especie()); botoes('fases', FASES.map(f => f.slice(0, 2)), v.fase);
    botoes('pelos', M.colorsFor(especie()).map(c => [c.id, c.name, '--c:' + c.swatch]), pelo()); botoes('cores', CORES.map((c, i) => [c, 'Cor ' + (i + 1), '--c:' + c]), cor);
    $('moedas').textContent = v.pet.coins + ' moedas'; $('linha').textContent = FASES.find(f => f[0] === v.fase)[1] + ' · ' + v.pet.coins + ' moedas'; $('fala').textContent = FALAS[especie()];
    $('cartao').style.setProperty('--t', {baby: 96, teen: 118, adult: 164}[v.fase] + 'px'); $('cartao').style.setProperty('--fx', {baby: 74, teen: 84, adult: 112}[v.fase] + 'px');
    await arquivo('lugares'); $('cartao').style.backgroundImage = `linear-gradient(180deg,rgba(9,19,19,.23),rgba(9,19,19,.02) 52%,rgba(9,19,19,.2)),url("${LUGAR_FOTO[v.pet.equipped.home]}")`;
    if (!$('lugares').firstChild) $('lugares').innerHTML = LUGARES.map(l => `<button type="button" data-k="${l.id}" style="background-image:url('${LUGAR_FOTO[l.id]}')"><span>${l.name}</span></button>`).join('');
    for (const b of $('lugares').children) b.setAttribute('aria-pressed', String(b.dataset.k === v.pet.equipped.home));
    $('foto').src = await arte(parado()); $('foto').alt = M.choices.find(c => c.id === especie()).name; await veste();
  }
  // a roupa também aparece no cartão: camada pronta por cima da ilustração, que continua a mesma
  let feita = '';
  async function veste() {
    const u = v.pet.equipped, usa = {head: u.head, face: u.face, neck: u.neck, body: u.body}, k = parado(), marca = JSON.stringify([k, usa, v.cor]); if (feita === marca) return; feita = marca; let l = [];
    if (Object.values(usa).some(Boolean)) { await Promise.all([arquivo('esqueletos'), arquivo('figuras')]); const img = new Image(); img.src = await arte(k); await img.decode(); l = await AP_PET_CAMADA.gera({img, rig: ESQUELETOS[k], chave: k, usa, cor: v.cor, figuras: FIGURAS}); }
    if (feita !== marca) return; const pc = n => n * 100 + '%';
    $('foto').parentNode.querySelectorAll('[data-roupa]').forEach(n => n.remove()); for (const p of l) { const n = new Image(); n.src = p.uri; n.alt = ''; n.dataset.roupa = p.parte; Object.assign(n.style, {left: pc(p.x), top: pc(p.y), width: pc(p.w), height: pc(p.h)}); $('foto').after(n); }
  }
  const escolha = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; f(b.dataset.k); grava(); pinta(); });
  escolha('especies', k => { v.pet = {...v.pet, species: k}; });
  escolha('fases', k => { v.fase = k; v.pet = M.read({...v.pet, xp: FASES.find(f => f[0] === k)[2]}); });
  escolha('pelos', k => { const e = especie(), id = M.colorItemId(e, k); v.pet = M.read({...v.pet, owned: k === 'original' ? v.pet.owned : [...v.pet.owned, id], colors: {...v.pet.colors, [e]: k === 'original' ? undefined : k}}); });
  escolha('lugares', k => { v.pet = M.read({...v.pet, equipped: {...v.pet.equipped, home: k}}); });
  escolha('cores', k => { v.cor = k; });
  $('treino').onclick = () => { v.pet = {...v.pet, coins: v.pet.coins + 100, rewards: [{key: 'teste', day: hoje(), week: M.weekKey(Date.now()), xp: 0, coins: 100}]}; grava(); pinta(); };
  $('zera').onclick = () => { v = inicio(); grava(); pinta(); };

  let abrindo = false;
  $('brincar').onclick = async () => {
    if (abrindo) return; abrindo = true; $('brincar').setAttribute('aria-busy', 'true');
    try {
      await Promise.all([arquivo('esqueletos'), arquivo('figuras'), arquivo('lugares'), foto()]); const c = corpo();
      AP_PET_JOGO.abrir({
        ...c, rig: ESQUELETOS[c.chave], figuras: FIGURAS, catalogo: M.catalog, cor: v.cor, claro: claro(), hoje, imagem: foto, fundo: {id: v.pet.equipped.home, uri: LUGAR_FOTO[v.pet.equipped.home]},
        estado: () => v.pet, cuidado: () => v.cuidado, guardar(c) { v.cuidado = c; grava(); },
        aplicar(l) { let s = v.pet, r; const t = Date.now(); for (const [a, i] of l) { r = M.change(s, a, i, t); if (!r.ok) return r; s = r.state; } v.pet = s; grava(); return r; },
        vestiu: () => veste().catch(() => {}), fechou: pinta
      });
    } catch (e) { $('linha').textContent = 'Não carregou. Toque em Brincar de novo.'; }
    abrindo = false; $('brincar').removeAttribute('aria-busy');
  };
  pinta().catch(() => { $('linha').textContent = 'Não carregou. Recarregue a página.'; });
}
