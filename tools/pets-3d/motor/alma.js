// Vontade própria do bichinho: decide, anda, para, descansa e reage. Não desenha nada: recebe o tempo e devolve o que o corpo faz.
// Mundo: x e z no chão, giro 0 olha para +z. A área é a do lugar (AP_PET_LUGAR: estúdio ou ambiente do aplicativo); o pet nunca sai dela.
const AP_PET_ALMA = (() => {
  'use strict';
  const {sin, cos, min, max, abs, hypot, atan2, PI} = Math, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, per = (v, a, k, dt) => v + (a - v) * (1 - Math.exp(-k * dt)), volta = a => a - 2 * PI * Math.round(a / (2 * PI)), degrau = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ESTADOS = ['Idle', 'Walk', 'Run', 'Turn', 'Sit', 'LieDown', 'Sleep', 'WakeUp', 'Stretch', 'LookAround', 'Curious', 'Happy', 'Angry', 'Petting', 'Play', 'Follow'];
  // temperamento: peso de cada vontade, duração (s), quanto acelera e quanto vira
  const TEMPER = {
    capybara: {quer: {Walk: 26, Sit: 17, LieDown: 20, LookAround: 18, Stretch: 5, Run: 1.5, Curious: 9}, anda: [.72, .95], acel: 1.1, freia: 1.7, vira: 1.15, para: [2.2, 5.5], senta: [6, 13], deita: [9, 18], cansa: .9, pisca: [3.2, 7], raiva: 1.5, corpo: 1.75, brinca: .07},
    wolf: {quer: {Walk: 32, Sit: 17, LieDown: 9, LookAround: 20, Stretch: 7, Run: 6, Curious: 10}, anda: [.86, 1.08], acel: 2.1, freia: 2.8, vira: 1.5, para: [1.6, 4], senta: [5, 11], deita: [8, 15], cansa: .7, pisca: [2.4, 6], raiva: 1.2, corpo: 1.75, brinca: .15},
    kitten: {quer: {Walk: 26, Sit: 17, LieDown: 11, LookAround: 12, Stretch: 10, Run: 7, Curious: 20}, anda: [.78, 1.12], acel: 2.6, freia: 3.4, vira: 2.1, para: [1.2, 3.6], senta: [4, 10], deita: [8, 16], cansa: 1.0, pisca: [2.0, 5.5], raiva: 1.0, corpo: 1.45, brinca: .15}
  };

  // bi: corpo em movimento (AP_PET_MEXE.criar) · op: {especie, lugar, sorte: () => 0..1, visor: () => ({x, z, psi, olho})} · visor: onde entregar a bola e de onde a pessoa olha
  function criar(bi, op) {
    const T = TEMPER[op.especie], X = AP_PET_MEXE, J = X.JEITO[op.especie], L = op.lugar, visor = op.visor || (() => L.entrega()), dentro = L.dentro, ALTO = bi.e.ALTO, sorte = op.sorte || Math.random, entre = (a, b) => a + (b - a) * sorte(), VA = J.passo * J.cad * ALTO, VC = J.corre * J.cadC * ALTO * .62, VB = VC * 1.25;
    const S = {x: 0, z: 0, psi: 0, v: 0, w: 0, estado: 'Idle', desde: 0, t: 0, livre: true, energia: .9, visto: [], toques: 0, bateu: 0, percorrido: 0, trouxe: 0, historico: {}};
    let ate = 3.4, alvo = null, chegou = null, rumo = null, olhar = null, olharAte = 0, mao = null, gesto = {orelha: [0, 0], cab: [0, 0, 0]}, pisca = {em: 1.5, f: 0, dupla: 0}, raiva = 0, feliz = 0, abana = 0, boca = 0, riso = 1, cora = 0, seguir = null, bola = null, etapa = 0, fecha = 0, sorri = 0, lado = 1, meigo = 0;
    const eventos = [], diz = (n, d) => eventos.push({nome: n, ...(d || {})});
    const muda = (e, seg) => { if (e !== 'Turn') rumo = null; if (e !== 'Play' && bola && bola.boca) cai(); if (S.estado !== e) { S.estado = e; S.desde = S.t; S.historico[e] = (S.historico[e] || 0) + 1; diz('estado', {estado: e}); } ate = S.t + (seg ?? 1e9); };
    const noMundo = l => [S.x + l[0] * cos(S.psi) + l[2] * sin(S.psi), l[1], S.z + l[2] * cos(S.psi) - l[0] * sin(S.psi)], noBicho = p => { const a = p[0] - S.x, b = p[2] - S.z; return [a * cos(S.psi) - b * sin(S.psi), p[1], b * cos(S.psi) + a * sin(S.psi)]; };

    // ---------------- vontades
    const parado = (seg) => { alvo = null; chegou = null; muda('Idle', seg ?? entre(...T.para)); };
    const vai = (x, z, o = {}) => { [x, z] = dentro(x, z); alvo = {x, z, corre: !!o.corre, k: entre(...T.anda), folga: o.folga ?? .30}; chegou = o.fim || null; if (!['Follow', 'Play'].includes(S.estado)) muda(o.corre ? 'Run' : 'Walk', 20); };
    function passeio(corre) { // um a três destinos, com curva; nunca volta para o mesmo lugar
      let n = corre ? 1 + (sorte() < .4) : 1 + (sorte() * 2.6 | 0); const prox = () => { if (n-- <= 0) return parado(); let m = null; for (let i = 0; i < 14; i++) { const a = S.psi + entre(-1.9, 1.9) * (i < 7 ? 1 : 1.6), d = entre(corre ? .9 : .45, 1.5) * L.alcance, p = dentro(S.x + sin(a) * d, S.z + cos(a) * d), q = hypot(p[0] - S.x, p[1] - S.z) - S.visto.reduce((s, v) => s + max(0, 1.6 - hypot(v[0] - p[0], v[1] - p[1])), 0) * .8; if (!m || q > m[2]) m = [...p, q]; } S.visto.push([m[0], m[1]]); if (S.visto.length > 4) S.visto.shift(); vai(m[0], m[1], {corre, folga: n > 0 ? .9 : .3, fim: prox}); }; prox(); }
    // no ambiente a câmera não dá a volta: quem se vira é o pet, para descansar com o rosto à vista (até `max` de lado)
    const praVoce = () => { const v = visor(); return v.olho ? atan2(v.olho[0] - S.x, v.olho[2] - S.z) : v.psi; }, vira = (psi, fim) => { alvo = null; chegou = null; muda('Turn', 8); rumo = {psi, fim}; };
    const fica = r => S.livre ? entre(...r) : 1e9; // com “anda sozinho” desligado, a pose pedida dura até o próximo pedido ou toque
    const mostra = (max, f) => { if (!L.mostra) return f(); const v = praVoce(), d = volta(S.psi - v); if (abs(d) < max + .12) return f(); vira(v + Math.sign(d) * max * entre(.45, .9), f); };
    const FAZ = {
      Walk: () => passeio(false), Run: () => passeio(true),
      Sit: () => mostra(1.05, () => { alvo = null; muda('Sit', fica(T.senta)); }), LieDown: () => mostra(1.25, () => { alvo = null; muda('LieDown', fica(T.deita)); }),
      LookAround: () => { alvo = null; lado = sorte() < .5 ? -1 : 1; muda('LookAround', entre(3, 5.4)); }, Stretch: () => { alvo = null; muda('Stretch', 3.5); },
      Curious: () => { const p = L.ponto(entre), ang = atan2(p[0] - S.x, p[1] - S.z), k = max(0, hypot(p[0] - S.x, p[1] - S.z) - 2.0); muda('Curious', 14); const [x, z] = dentro(S.x + sin(ang) * k, S.z + cos(ang) * k); alvo = {x, z, corre: false, k: T.anda[0] * .85, folga: .35}; olhar = [p[0], .1, p[1]]; olharAte = S.t + 14; chegou = () => { alvo = null; ate = S.t + entre(1.8, 3.4); etapa = 1; }; etapa = 0; }
    };
    const sorteia = () => { const L = Object.entries(T.quer).map(([k, p]) => [k, p * (k === S.ultima ? .12 : 1) * (k === S.penultima ? .55 : 1) * (['Walk', 'Run'].includes(k) ? mix(.35, 1.25, S.energia) : ['LieDown', 'Sit'].includes(k) ? mix(1.9, .6, S.energia) : 1)]); let r = sorte() * L.reduce((s, l) => s + l[1], 0); for (const [k, p] of L) if ((r -= p) <= 0) return k; return 'Walk'; };
    function decide() { if (seguir) { alvo = null; return muda('Follow'); } if (bola && bola.mao) return joga('vigia'); if (bola && jogo.quer) return joga('busca'); if (!S.livre) { return parado(3); } if (bola && S.t - jogo.foi > 14 && sorte() < T.brinca) { jogo.quer = true; return joga('busca'); } const k = S.anda ? 'Walk' : sorteia(); S.anda = 0; S.penultima = S.ultima; S.ultima = k; FAZ[k](); }

    // ---------------- quem mexe com ele
    const deitado = () => ['LieDown', 'Sleep'].includes(S.estado), dormindo = () => S.estado === 'Sleep';
    const acorda = depois => { alvo = null; muda('WakeUp', 1.7); chegou = depois || null; };
    function toque() { S.toques++; diz('toque'); if (dormindo()) return acorda(); if (bola && bola.boca) return joga('solta', .30); raiva = 1; fecha = 0; sorri = 0; lado = sorte() < .5 ? -1 : 1; S.antes = ['Sit', 'LieDown'].includes(S.estado) ? S.estado : null; if (seguir || (bola && S.estado === 'Play')) S.volta = S.estado; alvo = null; muda('Angry', T.raiva + entre(0, .5)); }
    function carinho(ponto) { mao = ponto ? {p: ponto, t: S.t} : mao; if (S.estado === 'Petting') { if (mao) mao.t = S.t; return; } if (bola && bola.boca) { if (jogo.em !== 'solta') joga('solta', .30); return; } S.antes = ['Sit', 'LieDown', 'Sleep'].includes(S.estado) ? (dormindo() ? 'LieDown' : S.estado) : null; raiva = 0; alvo = null; muda('Petting'); cora = .35; }
    function largou() { if (mao) mao.t = min(mao.t, S.t - .25); }
    function olha(p, seg = .8) { olhar = p; olharAte = S.t + seg; }
    function segue(p) { if (!p) { seguir = null; if (S.estado === 'Follow') parado(1.5); return; } seguir = p; if (S.estado === 'WakeUp' || (S.estado === 'Play' && jogo.quer)) return; if (dormindo()) return acorda(() => { if (seguir) muda('Follow'); else parado(1); }); if (!['Follow', 'Petting', 'Angry'].includes(S.estado)) { alvo = null; muda('Follow'); } }
    // ---------------- bola: olha sair, corre, abaixa, morde, traz para quem brinca, entrega e espera
    const jogo = {em: '', ini: 0, ate: 0, quer: false, vezes: 0, vira: 0, lado: 0, posto: null, foi: -99, onde: null}, ocupado = () => ['Petting', 'Angry'].includes(S.estado);
    const vez = (em, seg) => { jogo.em = em; jogo.ini = S.t; jogo.ate = S.t + (seg ?? 1e9); jogo.vira = 0; jogo.lado = 0; jogo.posto = null; alvo = null; diz('jogo', {em}); }, joga = (em, seg) => { chegou = null; muda('Play'); vez(em, seg); }, desiste = () => { jogo.quer = false; jogo.foi = S.t; parado(1.2); };
    function brinca(b) { bola = b; jogo.quer = !!b; jogo.vezes = 0; jogo.onde = null; if (!b) { if (S.estado === 'Play') parado(1); return; } if (dormindo()) return acorda(() => bola && joga('mira', .3)); if (S.estado !== 'WakeUp' && !ocupado()) joga('mira', entre(.18, .34)); } // jogaram: vai buscar
    function vigia(b) { bola = b; if (S.estado !== 'WakeUp' && !dormindo() && !ocupado()) joga('vigia'); } // está na mão de quem brinca: não tira o olho
    function recebe(b) { bola = b; jogo.quer = false; if (dormindo()) return acorda(() => bola && joga('espera', 12)); if (S.estado !== 'WakeUp' && !ocupado()) joga('espera', 12); } // puseram a bola no chão: chama para jogar
    function cai() { const b = bola, k = S.v * .5 + .9; b.solta(sin(S.psi) * k, 0, cos(S.psi) * k); }
    function morde() { const b = bola, W = giroCabeca(); b.boca = true; b.parada = true; b.pego = S.t; b.de = [b.x, b.y, b.z]; b.W0 = [W[0], W[3], W[6], W[1], W[4], W[7], W[2], W[5], W[8]]; b.G0 = b.G.slice(); diz('pegou'); vez('morde', .26); }
    const giroCabeca = () => { const c = cos(S.psi), s = sin(S.psi); return X.m3([c, 0, s, 0, 1, 0, -s, 0, c], bi.G[bi.ix.cabeca]); }, naBoca = () => noMundo(bi.cabeca(bi.presa));
    // onde ficar para a boca alcançar a bola sem sair do lugar: o caminho com menos volta
    function mirada(b) { const [, D] = bi.abaixa(b.r, 2), f = b.parada ? 0 : .24, bx = b.x + b.vx * f, bz = b.z + b.vz * f, q = atan2(bx - S.x, bz - S.z); let m = null; for (let i = -11; i <= 11; i++) { const a = q + i * .28, x = bx - sin(a) * D, z = bz - cos(a) * D, [X_, Z_] = dentro(x, z), d = hypot(X_ - S.x, Z_ - S.z), t = atan2(X_ - S.x, Z_ - S.z), w = lim(d / .7, 0, 1), c = hypot(X_ - x, Z_ - z) * 9 + d * .12 + .35 * (w * (abs(volta(t - S.psi)) + abs(volta(a - t))) + (1 - w) * abs(volta(a - S.psi))); if (!m || c < m.c) m = {x: X_, z: Z_, a, D, d, c}; } return m; }
    // a bola não atravessa o pet: bate nas patas e no tronco. Quando ele já está se ajeitando para pegar, as patas passam sem chutar
    const leve = b => S.estado === 'Play' && (['pega', 'morde'].includes(jogo.em) || (jogo.em === 'busca' && (S.t - jogo.ini > 4 || (hypot(b.vx, b.vz) < .9 && hypot(b.x - S.x, b.z - S.z) < 2.6))));
    const F = bi.m.fundos; function corpo(b) {
      if (hypot(b.x - S.x, b.z - S.z) > 3.4) return false; const c = cos(S.psi), s = sin(S.psi); let bateu = false;
      const sai = (n, fundo) => { const w = [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s], k = (b.vx - s * S.v) * w[0] + b.vy * w[1] + (b.vz - c * S.v) * w[2]; b.x += w[0] * fundo; b.y = max(b.r, b.y + w[1] * fundo); b.z += w[2] * fundo; bateu = true; if (k < 0) { b.vx -= 1.35 * k * w[0]; b.vy -= 1.35 * k * w[1]; b.vz -= 1.35 * k * w[2]; } };
      let q = noBicho([b.x, b.y, b.z]); if (!leve(b)) for (const p of bi.pernas) { const o = p.onde || p.p, dx = q[0] - o[0], dz = q[2] - o[2], d = hypot(dx, dz) || 1e-3, m = b.r + .26; if (d < m && q[1] < 1.2) { sai([dx / d, 0, dz / d], m - d); q = noBicho([b.x, b.y, b.z]); } }
      const A = bi.ponto('peito', F[0].slice(0, 3)), B = bi.ponto('quadril', F[2].slice(0, 3)), AB = X.sub(B, A), t = lim(X.pt(X.sub(q, A), AB) / (X.pt(AB, AB) || 1), 0, 1), n = X.sub(q, X.som(A, X.esc(AB, t))), d = X.comp(n) || 1e-3, m = b.r + mix(F[0][3], F[2][3], t) * .9; if (d < m) sai(X.esc(n, 1 / d), m - d); return bateu;
    }
    const DESCANSO = {Sit: T.senta, LieDown: T.deita, Sleep: [14, 26]};
    function pede(e) { if (e === S.estado) { if (DESCANSO[e]) ate = S.t + fica(DESCANSO[e]); return; } if (dormindo() && e !== 'Sleep') return acorda(() => FAZ[e] && FAZ[e]()); if (e === 'Sleep') { alvo = null; return muda('Sleep', fica(DESCANSO.Sleep)); } if (e === 'Happy') { feliz = 1; return muda('Happy', 1.8); } if (FAZ[e]) FAZ[e](); }
    function livre(l) { S.livre = l; if (!l && DESCANSO[S.estado]) ate = 1e9; else if (!l && ['Walk', 'Run', 'Curious', 'Turn'].includes(S.estado)) parado(2); if (l) { S.anda = 1; if (S.estado === 'Idle') ate = min(ate, S.t + .5); else if (DESCANSO[S.estado]) ate = min(ate, S.t + entre(1.5, 3)); } }

    // ---------------- um passo de tempo
    function passa(dt) {
      S.t += dt; const e = S.estado, dt_ = S.t - S.desde; let senta = 0, deita = 0, estica = 0, baixa = 0, dorme = 0, extra = {cab: [0, 0, 0], orelha: [0, 0], rabo: 0}, alvoPisca = 0, alvoFeliz = 0, alvoAbana = 0, alvoBoca = 0, alvoRiso = 1, bravo = 0, vq = 0, wq = 0, forca = 1, pressa = 1, tetoCab = .34, atento = 0; // tetoCab: só olhando, a cabeça inclina até uns 24 graus e os olhos fazem o resto (mais que isso, visto de frente, parece bravo)
      S.energia = lim(S.energia + dt * (e === 'Sleep' ? .05 : deitado() ? .03 : e === 'Sit' ? .012 : e === 'Run' ? -.035 * T.cansa : e === 'Walk' ? -.012 * T.cansa : .002), .05, 1);
      if (S.t > ate) { // terminou o que estava fazendo
        if (e === 'LieDown' && S.livre && (S.energia < .62 || sorte() < .45)) muda('Sleep', entre(12, 24)); else if (e === 'Sleep') acorda(sorte() < .6 ? () => FAZ.Stretch() : null); else if (e === 'WakeUp') { const f = chegou; chegou = null; if (f) f(); else parado(1.2); } else if (e === 'Angry') { raiva = 0; if (S.volta) { const v = S.volta; S.volta = null; if (v === 'Follow' && seguir) muda('Follow'); else if (bola) { if (jogo.quer) joga('busca'); else joga('espera', 5); } else parado(1); } else if (S.antes) muda(S.antes, fica([4, 8])); else parado(entre(1.2, 2.4)); } else if (e === 'Happy' && S.antes) muda(S.antes, fica([4, 8])); else if (e === 'Idle') decide(); else parado(); }
      if (S.estado === 'Petting' && mao && S.t - mao.t > .55) { feliz = .8; mao = null; muda('Happy', 1.5); }
      const E = S.estado, D = S.t - S.desde;
      if (E === 'Turn' && rumo) { const er = volta(rumo.psi - S.psi); wq = lim(er * 2.8, -T.vira * 1.15, T.vira * 1.15); if (abs(er) < .08 && abs(S.w) < .3) { const f = rumo.fim; rumo = null; if (f) f(); else parado(); } }
      else if (E === 'Idle') { if (L.mostra && D > .7 && abs(volta(S.psi - praVoce())) > 1.4) { const t = ate - S.t; mostra(.95, () => parado(max(1.2, t))); } }
      else if (E === 'Sit') senta = 1; else if (E === 'LieDown') deita = 1; else if (E === 'Sleep') { deita = 1; dorme = degrau(.6, 2.4, D); alvoPisca = degrau(0, 1.8, D); alvoRiso = .6; }
      else if (E === 'WakeUp') { deita = D < 1.25 ? 1 : 0; alvoPisca = D < .35 ? .8 : D < .6 ? .25 : D < .8 ? .85 : .1; extra.cab[0] = -.06; }
      else if (E === 'Stretch') { const k = D < 2.7 ? 1 : 0; estica = k; const b = degrau(.7, 1.3, D) * (1 - degrau(1.9, 2.4, D)); alvoBoca = b * (op.especie === 'capybara' ? 13 : 17); alvoPisca = b * .95; alvoFeliz = b * .5; extra.rabo = .25 * k; }
      else if (E === 'LookAround') { const f = D * .95, a = sin(f * 1.35) * lado, para = Math.sign(a) * Math.pow(abs(a), .45); extra.cab = [-.05 + .05 * sin(f * 2.1), para * .72, para * -.06]; extra.orelha = [max(0, -para) * .22, max(0, para) * .22]; }
      else if (E === 'Curious') { const k = etapa ? degrau(0, .6, S.t - (ate - 2.6)) : 0; extra.cab = [.10 * (etapa ? 1 : .4), 0, (etapa ? sin(D * 1.1) * .24 : 0)]; extra.orelha = [-.22, -.22]; alvoPisca = -.10; baixa = etapa ? .15 * k : 0; alvoAbana = .15; }
      else if (E === 'Happy') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; alvoFeliz = 1; alvoPisca = D < .95 ? 1 : 0; alvoAbana = 1; alvoRiso = 1.3; }
      else if (E === 'Petting') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; const k = degrau(0, .45, D); alvoPisca = k; alvoFeliz = 1; alvoRiso = 1.35; alvoAbana = op.especie === 'kitten' ? .25 : .8; const m = mao && mao.p ? noBicho(mao.p) : null, l = m ? lim(m[0] * .5, -.34, .34) : 0; extra.cab = [-.13 * k + sin(S.t * 2.6) * .03, l * .8, -l * .7 + sin(S.t * 1.9) * .05]; extra.orelha = [.30 * k, .30 * k]; forca = .15; cora -= dt; if (cora <= 0) { cora = entre(.55, .85); diz('coracao', {n: 1}); } }
      else if (E === 'Angry') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; const k = degrau(0, .09, D) * (1 - degrau(T.raiva * .72, T.raiva * 1.05, D)), treme = sin(D * 34) * Math.exp(-D * 5) * .05; alvoPisca = .58 * k; bravo = k; extra.cab = [.12 * k, (.34 * k + treme) * lado, .10 * k * lado]; extra.orelha = [.95 * k, .95 * k]; alvoRiso = 1 - k; extra.rabo = -.18 * k; alvoAbana = op.especie === 'kitten' ? .9 * k : 0; forca = 1 - .8 * k; }
      else if (E === 'Follow' && seguir) { const d = hypot(seguir[0] - S.x, seguir[2] - S.z); olhar = [seguir[0], .5, seguir[2]]; olharAte = S.t + .3; if (d > T.corpo + .9) { const a = atan2(seguir[0] - S.x, seguir[2] - S.z), k = d - T.corpo - .3, [x, z] = dentro(S.x + sin(a) * k, S.z + cos(a) * k); alvo = {x, z, corre: d > 4.6 || (alvo && alvo.corre && d > 3.0), k: 1, folga: .35}; } else if (S.v < .1) { alvo = null; const er = volta(atan2(seguir[0] - S.x, seguir[2] - S.z) - S.psi); if (abs(er) > .5 && d > .8) wq = lim(er * 2.2, -T.vira, T.vira); else if (D > 2 && !wq) senta = 1; } alvoAbana = .5; }
      else if (E === 'Play' && bola) {
        const b = bola, q = noBicho([b.x, b.y, b.z]), d = hypot(q[0], q[2]), er = atan2(q[0], q[2]), vb = hypot(b.vx, b.vz), J_ = S.t - jogo.ini, fim = S.t > jogo.ate, gira = (a, k) => { wq = lim(a * 2.8, -T.vira * k, T.vira * k); }; pressa = 1.9; alvoAbana = .9; alvoRiso = 1.2; extra.orelha = [-.20, -.20]; olhar = [b.x, b.y, b.z]; olharAte = S.t + .3; if (['vigia', 'mira', 'espera'].includes(jogo.em)) { atento = 1; alvoPisca = -.12; tetoCab = .24; } else tetoCab = .75;
        if (b.mao && jogo.em !== 'vigia') vez('vigia');
        if (jogo.em === 'vigia') { if (!b.mao) vez('mira', .2); else { if (abs(er) > 1) jogo.vira = 1; else if (abs(er) < .3) jogo.vira = 0; if (jogo.vira) gira(er, 1.5); } }
        else if (jogo.em === 'mira') { if (abs(er) > .9) gira(er, 1.9); if (fim) vez('busca'); }
        else if (jogo.em === 'busca') { const m = mirada(b), vem = (b.vx * (b.x - S.x) + b.vz * (b.z - S.z)) / (d || 1) < -.6; // vem: rolando na direção dele
          if (J_ > 18) desiste();
          else if (jogo.posto) { const [x, z] = jogo.posto; if (hypot(x - S.x, z - S.z) < .40 || vb > 1.6) jogo.posto = null; else alvo = {x, z, corre: false, topo: VA, k: 1, folga: .30}; } // bola embaixo dele: sai de cima, depois se vira para ela
          else if (b.y < b.r + .3 && vb < .9 && d < m.D + .42) { alvo = null; baixa = d > 1.4 ? .2 : 0; const tras = L.sobra(S.x, S.z, -sin(S.psi), -cos(S.psi)) > m.D - d - .1; if (d < 1.1 || (abs(er) < .5 && !tras)) jogo.posto = [m.x, m.z]; else if (abs(er) < .5) vez('pega', 4.5); else gira(er, 1.6); }
          else if (vem && d < m.D + 2.2) { alvo = null; baixa = .25; if (abs(er) > .2) gira(er, 1.7); }
          else { baixa = .34 * degrau(m.D + 1.7, m.D + .5, d); alvo = {x: m.x, z: m.z, corre: true, topo: bi.m.fase ? lim(m.d * 1.7 + .5, VA, VB) : lim(m.d * 1.35 + .2, VA * .9, VB), k: 1, folga: .10}; } }
        else if (jogo.em === 'pega') { // abaixa e ajusta com passinhos até a boca encostar de verdade na bola
          const [bx, D_] = bi.abaixa(b.y, 2), h = bi.cabeca(bi.presa), falta = d - D_, g = hypot(h[0] - q[0], h[1] - q[1], h[2] - q[2]); baixa = bx * degrau(-.9, -.35, falta); olhar = noMundo([0, b.y, max(q[2], D_)]); jogo.lado = lim(jogo.lado + (q[0] - h[0]) * dt * 5, -.5, .5); extra.cab = [0, jogo.lado, 0]; // de perto, o pescoço leva a boca para o lado certo
          if (abs(falta) > .03 && abs(er) < .7) vq = lim(falta * 3.4, -VA * .5, VA * .7); if (abs(er) > .03) wq = lim(er * 4, -2.2, 2.2); alvoBoca = 20 * degrau(1.0, .35, g);
          if ((g < .12 && J_ > .20) || (g < .205 && J_ > 2.6)) morde(); else if (vb > 1.6 || falta > 1.4 || fim) { if (++jogo.vezes > 6) desiste(); else vez('busca'); } }
        else if (jogo.em === 'morde') { baixa = J_ < .10 ? bi.e.baixa : 0; alvoBoca = 9; if (fim) vez('traz'); }
        else if (jogo.em === 'traz') { const p = jogo.onde ? {x: jogo.onde[0], z: jogo.onde[1]} : visor(), f = hypot(p.x - S.x, p.z - S.z); olhar = null; alvoBoca = 9; if (f < .32) vez('entrega'); else alvo = {x: p.x, z: p.z, corre: true, topo: lim(f * 1.5 + .4, VA, VC), k: 1, folga: .25}; }
        else if (jogo.em === 'entrega') { const v = praVoce(), a = volta(S.psi - v), al = abs(a) < .55 ? 0 : volta(v + Math.sign(a) * .40 - S.psi); olhar = visor().olho || null; alvoBoca = 9; if (al) gira(al, 1.7); if (J_ > .15 && abs(al) < .12 && abs(S.v) < .1) vez('solta', .36); else if (J_ > 5) vez('solta', .36); }
        else if (jogo.em === 'solta') { baixa = .55; alvoBoca = J_ < .22 ? 9 : 16; if (fim) { cai(); feliz = 1; jogo.quer = false; jogo.onde = null; S.trouxe++; diz('trouxe'); vez('espera', 9); jogo.amor = S.t + .55; } }
        else { if (jogo.amor && S.t > jogo.amor) { jogo.amor = 0; diz('coracao', {n: 2}); } const o = visor().olho; if (o && J_ % 3.6 < 2) olhar = o; alvoFeliz = J_ > .3 && J_ < 1.5 ? 1 : 0; if (J_ > 2.8) senta = 1; if (senta) alvoAbana = .6; if (jogo.quer) vez('busca'); else if (fim) { jogo.foi = S.t; if (senta) muda('Sit', fica(T.senta)); else parado(); } }
      }
      if (olhar && S.t < olharAte && olhar[1] < 1 && E !== 'Play' && !bravo) atento = .7;
      // ---------------- andar: vira primeiro, anda depois; acelera e freia; a curva abre com a velocidade
      if (alvo) { const dx = alvo.x - S.x, dz = alvo.z - S.z, d = hypot(dx, dz), er = volta(atan2(dx, dz) - S.psi), topo = alvo.topo || (alvo.corre ? VC : VA * alvo.k), TV = T.vira * (pressa > 1 ? 1.6 : 1) * (bi.m.fase === 0 ? .86 : 1); // filhote tem perna curta: vira um pouco mais aberto
        if (d < alvo.folga) { const f = chegou; alvo = null; chegou = null; if (f) f(); else if (['Walk', 'Run'].includes(S.estado)) parado(); }
        else { const reto = degrau(1.25, .35, abs(er)); vq = topo * reto * lim(d / (topo * topo / (2 * T.freia) + .15) , .16, 1); if (alvo.folga > .8) vq = topo * max(.55, reto); if (abs(er) > 1.25 && S.v < .35) vq = 0; wq = lim(er * 2.4, -TV, TV) * (S.v > VA * 1.3 ? 1.25 : 1); if (d < .8) wq *= degrau(.05, .8, d);
          if (['Walk', 'Run', 'Turn'].includes(S.estado)) { const vira = abs(er) > 1.25 && S.v < .35, novo = vira ? 'Turn' : alvo.corre ? 'Run' : 'Walk'; if (novo !== S.estado) { const a = ate; muda(novo); ate = a; } } } }
      const levanta = max(bi.e.senta, bi.e.deita, bi.e.estica); if (levanta > .04 && !senta && !deita && !estica) { vq = 0; wq = 0; } // primeiro fica de pé
      if ((senta || deita || estica) && levanta < .04) { vq = 0; wq = 0; if (abs(S.v) > .05 || abs(S.w) > .08 || bi.pernas.some(p => p.ar)) senta = deita = estica = 0; } // primeiro para e põe as patas no chão, depois senta
      S.v += lim(vq - S.v, -T.freia * (pressa > 1 ? 1.5 : 1) * dt, T.acel * pressa * dt); S.w = per(S.w, wq, 7, dt); if (abs(S.v) < .004 && !vq) S.v = 0; if (abs(S.w) < .003 && !wq) S.w = 0;
      // beira da área: freia antes de chegar, sem empurrar o corpo de lado (empurrar faria a pata escorregar)
      { const dx = sin(S.psi), dz = cos(S.psi), falta = S.v > .05 ? L.sobra(S.x, S.z, dx, dz) : 9, teto = Math.sqrt(2 * T.freia * 1.4 * falta); if (S.v > teto) { S.v = teto; if (S.v < .3) { S.bateu++; if (alvo && E !== 'Play') { const [cx, cz] = L.centro; [alvo.x, alvo.z] = dentro(cx + (alvo.x - cx) * .6, cz + (alvo.z - cz) * .6, .3); } } } if (S.v < 0) { const x = S.x - dx * .3, z = S.z - dz * .3, p = dentro(x, z, -.3); if (p[0] !== x || p[1] !== z) S.v = 0; } }
      S.x += sin(S.psi) * S.v * dt; S.z += cos(S.psi) * S.v * dt; S.psi = volta(S.psi + S.w * dt); S.percorrido += S.v * dt;
      // ---------------- pequenos gestos: piscar, mexer a orelha
      pisca.em -= dt; if (pisca.em <= 0) { pisca.f = .19; pisca.dupla = sorte() < .16 ? 1 : 0; pisca.em = entre(...T.pisca); } let pk = 0; if (pisca.f > 0) { pisca.f -= dt; pk = sin(PI * lim(1 - pisca.f / .19, 0, 1)); if (pisca.f <= 0 && pisca.dupla) { pisca.dupla = 0; pisca.f = .17; } }
      if (!gesto.t || S.t > gesto.t) { gesto.t = S.t + entre(2.5, 7); gesto.ini = S.t; gesto.q = sorte() < .5 ? 0 : 1; gesto.f = entre(.25, .6); } const g = S.t - gesto.ini; if (g < .5 && !['Angry', 'Petting'].includes(E)) extra.orelha[gesto.q] += sin(g * 25) * Math.exp(-g * 7) * gesto.f; if (S.chapeu) for (const i of [0, 1]) extra.orelha[i] = max(0, extra.orelha[i] * .5); /* de boné ou gorro a orelha não vira para dentro */
      fecha = per(fecha, alvoPisca, E === 'Angry' ? 22 : 7, dt); sorri = per(sorri, alvoFeliz, 7, dt); boca = per(boca, alvoBoca, 9, dt); riso = per(riso, alvoRiso, 10, dt); abana = per(abana, alvoAbana, 4, dt); meigo = per(meigo, atento, 5, dt);
      const lo = olhar && S.t < olharAte ? noBicho(olhar) : null, frente = lo && (lo[2] > -.6 || abs(lo[0]) > .8);
      const c = {v: S.v, w: S.w, corre: lim((S.v - VA * 1.12) / (VC - VA * 1.12), 0, 1), senta, deita, estica, baixa, dorme, boca, abana, riso, extra, olha: frente && !dorme ? lo : null, quantoOlha: forca * (E === 'Petting' ? .2 : 1), tetoCab};
      bi.passa(dt, c); S.c = c;
      // na boca: presa entre os dentes, vira junto com a cabeça
      if (bola && bola.boca) { const b = bola, p = naBoca(), k = degrau(0, .16, S.t - b.pego), M = X.m3(giroCabeca(), b.W0); b.x = mix(b.de[0], p[0], k); b.y = mix(b.de[1], p[1], k); b.z = mix(b.de[2], p[2], k); b.G = [0, 1, 2].flatMap(i => X.mv(M, b.G0.slice(i * 3, i * 3 + 3))); }
      S.cara = {bravo, meigo, riso, pisca: lim(max(fecha, pk), -.12, 1), feliz: sorri, mira: lo && !dorme ? lo : null, forca}; return S;
    }
    function vaiPara(x, z) { if (S.estado === 'Play' && bola && bola.boca) { jogo.onde = dentro(x, z); return vez('traz'); } if (!S.livre) return olha([x, .2, z], 2.2); const f = () => { const d = hypot(x - S.x, z - S.z); muda('Walk'); vai(x, z, {corre: d > 5.5, fim: () => parado(2.5)}); }; if (dormindo()) return acorda(f); if (!ocupado()) { jogo.quer = false; f(); } }
    return {S, passa, vaiPara, toque, carinho, largou, olha, segue, brinca, vigia, recebe, corpo, jogo, pede, livre, acorda, noMundo, noBicho, eventos: () => eventos.splice(0), bola: () => bola, lugar: L, T, VA, VC, VB};
  }
  return {criar, ESTADOS, TEMPER};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_ALMA;
