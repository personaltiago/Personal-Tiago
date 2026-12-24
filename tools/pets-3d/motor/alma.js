// Vontade própria do bichinho: decide, anda, para, descansa e reage. Não desenha nada: recebe o tempo e devolve o que o corpo faz.
// Mundo: x e z no chão, giro 0 olha para +z. A área é um círculo; o corpo inteiro fica dentro dela.
const AP_PET_ALMA = (() => {
  'use strict';
  const {sin, cos, min, max, abs, hypot, atan2, PI} = Math, lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, per = (v, a, k, dt) => v + (a - v) * (1 - Math.exp(-k * dt)), volta = a => a - 2 * PI * Math.round(a / (2 * PI)), degrau = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ESTADOS = ['Idle', 'Walk', 'Run', 'Turn', 'Sit', 'LieDown', 'Sleep', 'WakeUp', 'Stretch', 'LookAround', 'Curious', 'Happy', 'Angry', 'Petting', 'Play', 'Follow'];
  // temperamento: peso de cada vontade, duração (s), quanto acelera e quanto vira
  const TEMPER = {
    capybara: {quer: {Walk: 26, Sit: 17, LieDown: 20, LookAround: 18, Stretch: 5, Run: 1.5, Curious: 9}, anda: [.72, .95], acel: 1.1, freia: 1.7, vira: 1.15, para: [2.2, 5.5], senta: [6, 13], deita: [9, 18], cansa: .9, pisca: [3.2, 7], raiva: 1.5, corpo: 1.75},
    wolf: {quer: {Walk: 32, Sit: 17, LieDown: 9, LookAround: 20, Stretch: 7, Run: 6, Curious: 10}, anda: [.86, 1.08], acel: 2.1, freia: 2.8, vira: 1.5, para: [1.6, 4], senta: [5, 11], deita: [8, 15], cansa: .7, pisca: [2.4, 6], raiva: 1.2, corpo: 1.75},
    kitten: {quer: {Walk: 26, Sit: 17, LieDown: 11, LookAround: 12, Stretch: 10, Run: 7, Curious: 20}, anda: [.78, 1.12], acel: 2.6, freia: 3.4, vira: 2.1, para: [1.2, 3.6], senta: [4, 10], deita: [8, 16], cansa: 1.0, pisca: [2.0, 5.5], raiva: 1.0, corpo: 1.45}
  };

  // bi: corpo em movimento (AP_PET_MEXE.criar) · op: {especie, raio, sorte: () => 0..1}
  function criar(bi, op) {
    const T = TEMPER[op.especie], X = AP_PET_MEXE, J = X.JEITO[op.especie], R = op.raio, ALTO = bi.e.ALTO, sorte = op.sorte || Math.random, entre = (a, b) => a + (b - a) * sorte(), VA = J.passo * J.cad * ALTO, VC = J.corre * J.cadC * ALTO * .62;
    const S = {x: 0, z: 0, psi: 0, v: 0, w: 0, estado: 'Idle', desde: 0, t: 0, livre: true, energia: .9, visto: [], toques: 0, bateu: 0, percorrido: 0, historico: {}};
    let chutou = 0, ate = 3.4, alvo = null, chegou = null, olhar = null, olharAte = 0, mao = null, gesto = {orelha: [0, 0], cab: [0, 0, 0]}, pisca = {em: 1.5, f: 0, dupla: 0}, raiva = 0, feliz = 0, abana = 0, boca = 0, riso = 1, cora = 0, seguir = null, bola = null, etapa = 0, fecha = 0, sorri = 0, lado = 1;
    const eventos = [], diz = (n, d) => eventos.push({nome: n, ...(d || {})});
    const muda = (e, seg) => { if (S.estado !== e) { S.estado = e; S.desde = S.t; S.historico[e] = (S.historico[e] || 0) + 1; diz('estado', {estado: e}); } ate = S.t + (seg ?? 1e9); };
    const dentro = (x, z, m = T.corpo) => { const d = hypot(x, z), r = R - m; return d > r ? [x / d * r, z / d * r] : [x, z]; };
    const noMundo = l => [S.x + l[0] * cos(S.psi) + l[2] * sin(S.psi), l[1], S.z + l[2] * cos(S.psi) - l[0] * sin(S.psi)], noBicho = p => { const a = p[0] - S.x, b = p[2] - S.z; return [a * cos(S.psi) - b * sin(S.psi), p[1], b * cos(S.psi) + a * sin(S.psi)]; };

    // ---------------- vontades
    const parado = (seg) => { alvo = null; chegou = null; muda('Idle', seg ?? entre(...T.para)); };
    const vai = (x, z, o = {}) => { [x, z] = dentro(x, z); alvo = {x, z, corre: !!o.corre, k: entre(...T.anda), folga: o.folga ?? .30}; chegou = o.fim || null; if (!['Follow', 'Play'].includes(S.estado)) muda(o.corre ? 'Run' : 'Walk', 20); };
    function passeio(corre) { // um a três destinos, com curva; nunca volta para o mesmo lugar
      let n = corre ? 1 + (sorte() < .4) : 1 + (sorte() * 2.6 | 0); const prox = () => { if (n-- <= 0) return parado(); let m = null; for (let i = 0; i < 14; i++) { const a = S.psi + entre(-1.9, 1.9) * (i < 7 ? 1 : 1.6), d = entre(corre ? .9 : .45, 1.5) * (R - T.corpo), p = dentro(S.x + sin(a) * d, S.z + cos(a) * d), q = hypot(p[0] - S.x, p[1] - S.z) - S.visto.reduce((s, v) => s + max(0, 1.6 - hypot(v[0] - p[0], v[1] - p[1])), 0) * .8; if (!m || q > m[2]) m = [...p, q]; } S.visto.push([m[0], m[1]]); if (S.visto.length > 4) S.visto.shift(); vai(m[0], m[1], {corre, folga: n > 0 ? .9 : .3, fim: prox}); }; prox(); }
    const FAZ = {
      Walk: () => passeio(false), Run: () => passeio(true),
      Sit: () => { alvo = null; muda('Sit', entre(...T.senta)); }, LieDown: () => { alvo = null; muda('LieDown', entre(...T.deita)); },
      LookAround: () => { alvo = null; lado = sorte() < .5 ? -1 : 1; muda('LookAround', entre(3, 5.4)); }, Stretch: () => { alvo = null; muda('Stretch', 3.5); },
      Curious: () => { const a = entre(-PI, PI), d = entre(.35, .95) * R, p = [sin(a) * d, cos(a) * d], ang = atan2(p[0] - S.x, p[1] - S.z), k = max(0, hypot(p[0] - S.x, p[1] - S.z) - 2.0); muda('Curious', 14); const [x, z] = dentro(S.x + sin(ang) * k, S.z + cos(ang) * k); alvo = {x, z, corre: false, k: T.anda[0] * .85, folga: .35}; olhar = [p[0], .1, p[1]]; olharAte = S.t + 14; chegou = () => { alvo = null; ate = S.t + entre(1.8, 3.4); etapa = 1; }; etapa = 0; }
    };
    const sorteia = () => { const L = Object.entries(T.quer).map(([k, p]) => [k, p * (k === S.ultima ? .12 : 1) * (k === S.penultima ? .55 : 1) * (['Walk', 'Run'].includes(k) ? mix(.35, 1.25, S.energia) : ['LieDown', 'Sit'].includes(k) ? mix(1.9, .6, S.energia) : 1)]); let r = sorte() * L.reduce((s, l) => s + l[1], 0); for (const [k, p] of L) if ((r -= p) <= 0) return k; return 'Walk'; };
    function decide() { if (seguir) { alvo = null; return muda('Follow'); } if (bola) { etapa = 0; return muda('Play', 30); } if (!S.livre) { return parado(3); } const k = S.anda ? 'Walk' : sorteia(); S.anda = 0; S.penultima = S.ultima; S.ultima = k; FAZ[k](); }

    // ---------------- quem mexe com ele
    const deitado = () => ['LieDown', 'Sleep'].includes(S.estado), dormindo = () => S.estado === 'Sleep';
    const acorda = depois => { alvo = null; muda('WakeUp', 1.7); chegou = depois || null; };
    function toque() { S.toques++; diz('toque'); if (dormindo()) return acorda(); raiva = 1; fecha = 0; sorri = 0; lado = sorte() < .5 ? -1 : 1; S.antes = ['Sit', 'LieDown'].includes(S.estado) ? S.estado : null; if (seguir || (bola && S.estado === 'Play')) S.volta = S.estado; alvo = null; muda('Angry', T.raiva + entre(0, .5)); }
    function carinho(ponto) { mao = ponto ? {p: ponto, t: S.t} : mao; if (S.estado === 'Petting') { if (mao) mao.t = S.t; return; } S.antes = ['Sit', 'LieDown', 'Sleep'].includes(S.estado) ? (dormindo() ? 'LieDown' : S.estado) : null; raiva = 0; alvo = null; muda('Petting'); cora = .35; }
    function largou() { if (mao) mao.t = min(mao.t, S.t - .25); }
    function olha(p, seg = .8) { olhar = p; olharAte = S.t + seg; }
    function segue(p) { if (!p) { seguir = null; if (S.estado === 'Follow') parado(1.5); return; } seguir = p; if (S.estado === 'WakeUp') return; if (dormindo()) return acorda(() => { if (seguir) muda('Follow'); else parado(1); }); if (!['Follow', 'Petting', 'Angry'].includes(S.estado)) { alvo = null; muda('Follow'); } }
    function brinca(b) { bola = b; if (!b) { if (S.estado === 'Play') parado(1); return; } if (dormindo()) return acorda(() => brinca(b)); if (!['Petting', 'Angry'].includes(S.estado)) { etapa = 0; alvo = null; muda('Play', 30); } }
    function pede(e) { if (e === S.estado) return; if (dormindo() && e !== 'Sleep') return acorda(() => FAZ[e] && FAZ[e]()); if (e === 'Sleep') { alvo = null; return muda('Sleep', entre(14, 26)); } if (e === 'Happy') { feliz = 1; return muda('Happy', 1.8); } if (FAZ[e]) FAZ[e](); }
    function livre(l) { S.livre = l; if (!l && ['Walk', 'Run', 'Curious', 'Turn'].includes(S.estado)) parado(2); if (l) { S.anda = 1; if (S.estado === 'Idle') ate = min(ate, S.t + .5); } }

    // ---------------- um passo de tempo
    function passa(dt) {
      S.t += dt; const e = S.estado, dt_ = S.t - S.desde; let senta = 0, deita = 0, estica = 0, baixa = 0, dorme = 0, extra = {cab: [0, 0, 0], orelha: [0, 0], rabo: 0}, alvoPisca = 0, alvoFeliz = 0, alvoAbana = 0, alvoBoca = 0, alvoRiso = 1, bravo = 0, vq = 0, wq = 0, forca = 1;
      const olhando = olhar && S.t < olharAte; S.energia = lim(S.energia + dt * (e === 'Sleep' ? .05 : deitado() ? .03 : e === 'Sit' ? .012 : e === 'Run' ? -.035 * T.cansa : e === 'Walk' ? -.012 * T.cansa : .002), .05, 1);
      if (S.t > ate) { // terminou o que estava fazendo
        if (e === 'LieDown' && S.livre && (S.energia < .62 || sorte() < .45)) muda('Sleep', entre(12, 24)); else if (e === 'Sleep') acorda(sorte() < .6 ? () => FAZ.Stretch() : null); else if (e === 'WakeUp') { const f = chegou; chegou = null; if (f) f(); else parado(1.2); } else if (e === 'Angry') { raiva = 0; if (S.volta) { const v = S.volta; S.volta = null; if (v === 'Follow' && seguir) muda('Follow'); else if (bola) muda('Play', 30); else parado(1); } else if (S.antes) muda(S.antes, entre(4, 8)); else parado(entre(1.2, 2.4)); } else if (e === 'Happy' && S.antes) muda(S.antes, entre(4, 8)); else if (e === 'Play') { bola = null; diz('cansou'); parado(1.5); } else if (e === 'Idle') decide(); else parado(); }
      if (S.estado === 'Petting' && mao && S.t - mao.t > .55) { feliz = .8; mao = null; muda('Happy', 1.5); }
      const E = S.estado, D = S.t - S.desde;
      if (E === 'Sit') senta = 1; else if (E === 'LieDown') deita = 1; else if (E === 'Sleep') { deita = 1; dorme = degrau(.6, 2.4, D); alvoPisca = degrau(0, 1.8, D); alvoRiso = .6; }
      else if (E === 'WakeUp') { deita = D < 1.25 ? 1 : 0; alvoPisca = D < .35 ? .8 : D < .6 ? .25 : D < .8 ? .85 : .1; extra.cab[0] = -.06; }
      else if (E === 'Stretch') { const k = D < 2.7 ? 1 : 0; estica = k; const b = degrau(.7, 1.3, D) * (1 - degrau(1.9, 2.4, D)); alvoBoca = b * (op.especie === 'capybara' ? 13 : 17); alvoPisca = b * .95; alvoFeliz = b * .5; extra.rabo = .25 * k; }
      else if (E === 'LookAround') { const f = D * .95, a = sin(f * 1.35) * lado, para = Math.sign(a) * Math.pow(abs(a), .45); extra.cab = [-.05 + .05 * sin(f * 2.1), para * .72, para * -.06]; extra.orelha = [max(0, -para) * .22, max(0, para) * .22]; }
      else if (E === 'Curious') { const k = etapa ? degrau(0, .6, S.t - (ate - 2.6)) : 0; extra.cab = [.10 * (etapa ? 1 : .4), 0, (etapa ? sin(D * 1.1) * .24 : 0)]; extra.orelha = [-.22, -.22]; alvoPisca = -.10; baixa = etapa ? .15 * k : 0; alvoAbana = .15; }
      else if (E === 'Happy') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; alvoFeliz = 1; alvoPisca = D < .95 ? 1 : 0; alvoAbana = 1; alvoRiso = 1.3; }
      else if (E === 'Petting') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; const k = degrau(0, .45, D); alvoPisca = k; alvoFeliz = 1; alvoRiso = 1.35; alvoAbana = op.especie === 'kitten' ? .25 : .8; const m = mao && mao.p ? noBicho(mao.p) : null, l = m ? lim(m[0] * .5, -.34, .34) : 0; extra.cab = [-.13 * k + sin(S.t * 2.6) * .03, l * .8, -l * .7 + sin(S.t * 1.9) * .05]; extra.orelha = [.30 * k, .30 * k]; forca = .15; cora -= dt; if (cora <= 0) { cora = entre(.55, .85); diz('coracao', {n: 1}); } }
      else if (E === 'Angry') { senta = S.antes === 'Sit' ? 1 : 0; deita = S.antes === 'LieDown' ? 1 : 0; const k = degrau(0, .09, D) * (1 - degrau(T.raiva * .72, T.raiva * 1.05, D)), treme = sin(D * 34) * Math.exp(-D * 5) * .05; alvoPisca = .58 * k; bravo = k; extra.cab = [.12 * k, (.34 * k + treme) * lado, .10 * k * lado]; extra.orelha = [.95 * k, .95 * k]; alvoRiso = 1 - k; extra.rabo = -.18 * k; alvoAbana = op.especie === 'kitten' ? .9 * k : 0; forca = 1 - .8 * k; }
      else if (E === 'Follow' && seguir) { const d = hypot(seguir[0] - S.x, seguir[2] - S.z); olhar = [seguir[0], .5, seguir[2]]; olharAte = S.t + .3; if (d > T.corpo + .9) { const a = atan2(seguir[0] - S.x, seguir[2] - S.z), k = d - T.corpo - .3, [x, z] = dentro(S.x + sin(a) * k, S.z + cos(a) * k); alvo = {x, z, corre: d > 4.6 || (alvo && alvo.corre && d > 3.0), k: 1, folga: .35}; } else if (S.v < .1) { alvo = null; const er = volta(atan2(seguir[0] - S.x, seguir[2] - S.z) - S.psi); if (abs(er) > .5 && d > .8) wq = lim(er * 2.2, -T.vira, T.vira); else if (D > 2 && !wq) senta = 1; } alvoAbana = .5; }
      else if (E === 'Play' && bola) { const dx = bola.x - S.x, dz = bola.z - S.z, d = hypot(dx, dz), a = atan2(dx, dz), er = volta(a - S.psi), toca = bi.POSE_BOLA ?? (T.corpo + .55), rapida = hypot(bola.vx, bola.vz) > 1.2; olhar = [bola.x, bola.y, bola.z]; olharAte = S.t + .3; alvoAbana = .8; extra.orelha = [-.2, -.2];
        if ((rapida && d > 1.6 && etapa === 0 && D < 1.1) || S.t < chutou) { wq = lim(er * 2.6, -T.vira * 1.4, T.vira * 1.4); baixa = .12; } // olha a bola sair antes de correr atrás
        else if (d > toca + .30) { const k = d - toca, [x, z] = dentro(S.x + sin(a) * k, S.z + cos(a) * k, T.corpo - .35); alvo = {x, z, corre: d > 3.4, k: 1.05, folga: .12}; if (hypot(x - S.x, z - S.z) < .2) { etapa = 9; } baixa = .42 * degrau(toca + 1.3, toca + .4, d); if (etapa === 9) { etapa = 1; bola.vx -= bola.x * .9; bola.vz -= bola.z * .9; bola.vy += 1.2; } }
        else { alvo = null; wq = lim(er * 3, -T.vira * 1.3, T.vira * 1.3); baixa = .55; if (abs(er) < .30) { const f = entre(3.2, 5.0), g = a + entre(-.35, .35); const c = hypot(bola.x + sin(g) * 3, bola.z + cos(g) * 3) > R - .5 ? atan2(-bola.x, -bola.z) + entre(-.5, .5) : g; bola.vx = sin(c) * f; bola.vz = cos(c) * f; bola.vy = entre(1.4, 2.6); etapa++; chutou = S.t + entre(.55, .95); S.chutes = (S.chutes || 0) + 1; diz('chute'); if (etapa >= 6) { feliz = 1; S.antes = null; bola = null; diz('cansou'); muda('Happy', 1.8); diz('coracao', {n: 2}); } } }
      }
      // ---------------- andar: vira primeiro, anda depois; acelera e freia; a curva abre com a velocidade
      if (alvo) { const dx = alvo.x - S.x, dz = alvo.z - S.z, d = hypot(dx, dz), er = volta(atan2(dx, dz) - S.psi), topo = alvo.corre ? VC : VA * alvo.k;
        if (d < alvo.folga) { const f = chegou; alvo = null; chegou = null; if (f) f(); else if (['Walk', 'Run'].includes(S.estado)) parado(); }
        else { const reto = degrau(1.25, .35, abs(er)); vq = topo * reto * lim(d / (topo * topo / (2 * T.freia) + .15) , .16, 1); if (alvo.folga > .8) vq = topo * max(.55, reto); if (abs(er) > 1.25 && S.v < .35) vq = 0; wq = lim(er * 2.4, -T.vira, T.vira) * (S.v > VA * 1.3 ? 1.25 : 1); if (d < .8) wq *= degrau(.05, .8, d);
          if (['Walk', 'Run', 'Turn'].includes(S.estado)) { const vira = abs(er) > 1.25 && S.v < .35, novo = vira ? 'Turn' : alvo.corre ? 'Run' : 'Walk'; if (novo !== S.estado) { const a = ate; muda(novo); ate = a; } } } }
      const levanta = max(bi.e.senta, bi.e.deita, bi.e.estica); if (levanta > .12 && !senta && !deita && !estica) { vq = 0; wq = 0; } // primeiro fica de pé
      S.v += lim(vq - S.v, -T.freia * dt, T.acel * dt); S.w = per(S.w, wq, 7, dt); if (abs(S.v) < .004 && !vq) S.v = 0; if (abs(S.w) < .003 && !wq) S.w = 0;
      // beira da área: freia antes de chegar, sem empurrar o corpo de lado (empurrar faria a pata escorregar)
      { const lm = R - T.corpo * .72, dx = sin(S.psi), dz = cos(S.psi), b = S.x * dx + S.z * dz, q = b * b - (S.x * S.x + S.z * S.z - lm * lm), falta = q > 0 ? max(0, Math.sqrt(q) - b) : 0, teto = Math.sqrt(2 * T.freia * 1.4 * falta); if (S.v > teto) { S.v = teto; if (S.v < .3) { S.bateu++; if (alvo) [alvo.x, alvo.z] = dentro(alvo.x * .6, alvo.z * .6, T.corpo + .3); } } }
      S.x += sin(S.psi) * S.v * dt; S.z += cos(S.psi) * S.v * dt; S.psi = volta(S.psi + S.w * dt); S.percorrido += S.v * dt;
      // ---------------- pequenos gestos: piscar, mexer a orelha
      pisca.em -= dt; if (pisca.em <= 0) { pisca.f = .19; pisca.dupla = sorte() < .16 ? 1 : 0; pisca.em = entre(...T.pisca); } let pk = 0; if (pisca.f > 0) { pisca.f -= dt; pk = sin(PI * lim(1 - pisca.f / .19, 0, 1)); if (pisca.f <= 0 && pisca.dupla) { pisca.dupla = 0; pisca.f = .17; } }
      if (!gesto.t || S.t > gesto.t) { gesto.t = S.t + entre(2.5, 7); gesto.ini = S.t; gesto.q = sorte() < .5 ? 0 : 1; gesto.f = entre(.25, .6); } const g = S.t - gesto.ini; if (g < .5 && !['Angry', 'Petting'].includes(E)) extra.orelha[gesto.q] += sin(g * 25) * Math.exp(-g * 7) * gesto.f;
      fecha = per(fecha, alvoPisca, E === 'Angry' ? 22 : 7, dt); sorri = per(sorri, alvoFeliz, 7, dt); boca = per(boca, alvoBoca, 9, dt); riso = per(riso, alvoRiso, 10, dt); abana = per(abana, alvoAbana, 4, dt);
      const lo = olhando || (olhar && S.t < olharAte) ? noBicho(olhar) : null, frente = lo && (lo[2] > -.6 || abs(lo[0]) > .8);
      const c = {v: S.v, w: S.w, corre: lim((S.v - VA * 1.12) / (VC - VA * 1.12), 0, 1), senta, deita, estica, baixa, dorme, boca, abana, riso, extra, olha: frente && !dorme ? lo : null, quantoOlha: forca * (E === 'Petting' ? .2 : 1)};
      bi.passa(dt, c); S.c = c; S.cara = {bravo, riso, pisca: lim(max(fecha, pk), -.12, 1), feliz: sorri, mira: lo && !dorme ? lo : null, forca}; return S;
    }
    function vaiPara(x, z) { if (!S.livre) return olha([x, .2, z], 2.2); const f = () => { const d = hypot(x - S.x, z - S.z); muda('Walk'); vai(x, z, {corre: d > 5.5, fim: () => parado(2.5)}); }; if (dormindo()) return acorda(f); if (!['Petting', 'Angry'].includes(S.estado)) f(); }
    return {S, passa, vaiPara, toque, carinho, largou, olha, segue, brinca, pede, livre, acorda, noMundo, noBicho, eventos: () => eventos.splice(0), bola: () => bola, dentro, T, VA, VC};
  }
  return {criar, ESTADOS, TEMPER};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_ALMA;
