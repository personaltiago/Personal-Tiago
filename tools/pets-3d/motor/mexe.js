// Movimento do bichinho em 3D. Só gira juntas: nenhum osso muda de comprimento, então cabeça, pernas e tronco nunca deformam.
// Espaço do bicho: x lado esquerdo dele, y para cima, z para a frente; 1 unidade = 100 px da ilustração do adolescente. Origem no chão, sob o meio do corpo.
const AP_PET_MEXE = (() => {
  'use strict';
  const TAU = Math.PI * 2, {sin, cos, sqrt, abs, min, max, atan2, exp, PI} = Math;
  const lim = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, per = (v, alvo, k, dt) => v + (alvo - v) * (1 - exp(-k * dt)), frac = v => v - Math.floor(v), volta = a => a - TAU * Math.round(a / TAU);
  const som = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], comp = a => sqrt(pt(a, a)), nrm = a => esc(a, 1 / (comp(a) || 1)), cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // giro: x abaixa o focinho, y vira para a esquerda dele, z inclina · ordem: vira, abaixa, inclina
  const eul = (x, y, z) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [c * e + d * b * f, -c * f + d * b * e, d * a, a * f, a * e, -b, -d * e + c * b * f, d * f + c * b * e, c * a]; };
  const m3 = (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; }, mv = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]], tv = (a, v) => [a[0] * v[0] + a[3] * v[1] + a[6] * v[2], a[1] * v[0] + a[4] * v[1] + a[7] * v[2], a[2] * v[0] + a[5] * v[1] + a[8] * v[2]];
  function arco(a, b) { const v = cruz(a, b), c = pt(a, b); if (c < -.9995) return [1, 0, 0, 0, -1, 0, 0, 0, -1]; const k = 1 / (1 + c); return [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[1] * v[0] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0], v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], v[2] * v[2] * k + c]; }
  function dobra(S, W, la, lb, polo) { let d = sub(W, S), n = comp(d) || 1e-6; const u = esc(d, 1 / n); n = lim(n, abs(la - lb) + .05, (la + lb) * .996); const c = lim((la * la + n * n - lb * lb) / (2 * la * n), -1, 1), s = sqrt(1 - c * c), q = nrm(sub(polo, esc(u, pt(polo, u)))); return [som(S, som(esc(u, la * c), esc(q, la * s))), som(S, esc(u, n))]; }

  // jeito de cada espécie: passada em pernas, abertura do rabo, balanço
  // ergue: altura da pata no passo · rola/gira/cabeceia: quanto o corpo e a cabeça acompanham o peso trocando de lado (medidos na referência de caminhada: 12 quadros, 1,2 s por ciclo)
  const JEITO = {
    wolf: {passo: 1.06, cad: .84, corre: 1.62, cadC: 2.05, molejo: 1, rabo: 1, abana: 1, vabana: 15, salta: 1, arfa: 1, ergue: .21, rola: .034, gira: .045, cabeceia: .022, pende: 1.10},
    kitten: {passo: .92, cad: .95, corre: 1.70, cadC: 2.10, molejo: 1.05, rabo: .85, abana: .55, vabana: 6, salta: 1.12, arfa: 0, ergue: .19, rola: .030, gira: .060, cabeceia: .012, pende: 1.0},
    capybara: {passo: .80, cad: .78, corre: 1.30, cadC: 2.15, molejo: .75, rabo: 0, abana: 0, vabana: 0, salta: .62, arfa: .4, ergue: .150, rola: .052, gira: .036, cabeceia: .030, pende: .70}
  };
  const NOMES = ['TE', 'TD', 'FE', 'FD'];
  // parado como na ilustração: patas desencontradas (lado, frente; em alturas de perna) e a cauda em S, junta por junta
  const PISA = {TE: [.02, -.11], TD: [.02, .09], FE: [.015, .10], FD: [.015, -.07]}, CAUDA = {'kitten/baby': [-.04, 0, .18, -.95], 'kitten/teen': [-.04, 0, .20, -1.05], 'kitten/adult': [-.02, 0, .20, -1.0], 'wolf/baby': [0, 0, .04, -.75], 'wolf/teen': [0, 0, .04, -.80], 'wolf/adult': [0, .04, .08, .70]};

  function criar(m) {
    const ix = {}, P = m.ossos.map(o => o.p); m.ossos.forEach((o, i) => { ix[o.nome] = i; }); const J = JEITO[m.especie], n = m.ossos.length, G = new Array(n), T = new Array(n), sai = new Float32Array(26 * 12), O = m.olhos, s = m.s;
    // pernas: frente (ombro, cotovelo, pulso) e trás (anca, joelho, jarrete, dedos); chão sob a pata
    const pernas = NOMES.map((k, i) => { const l = k[1], tras = i < 2, b = tras ? ['coxa', 'canela', 'pe', 'dedos'].map(q => ix[q + l]) : ['braco', 'antebraco', 'mao'].map(q => ix[q + l]), R = b.map(q => P[q]), chao = tras ? m.pes.tras : m.pes.frente, sg = l === 'E' ? 1 : -1, pe = [chao[0] * sg, 0, chao[2]], v = R.slice(1).map((q, j) => sub(q, R[j])); return {nome: k, i, tras, sg, b, R, pe, v, L: v.map(comp), u: v.map(nrm), alto: R[0][1], of: [PISA[k][0] * sg, PISA[k][1]], p: pe.slice(), yaw: 0, ar: 0, p0: pe.slice(), y0: 0, rola: 0, lev: 0, chao: 1}; });
    const ALTO = (pernas[0].alto + pernas[2].alto) / 2, frenteZ = P[ix.peito][2], CD = CAUDA[m.nome] || [0, 0, 0, 0], CALADO = !!(m.pose && m.pose.mandibula), FECHA = 0; // o corpo foi esculpido de boca fechada
     for (const p of pernas) { p.of = p.of.map(v => v * ALTO); p.p = [p.pe[0] + p.of[0], 0, p.pe[2] + p.of[1]]; }
    const e = {v: 0, w: 0, fase: .05, gal: 0, molaY: 0, molaV: 0, deita: 0, senta: 0, baixa: 0, cab: [0, 0, 0], abana: 0, faseR: 0, rabo: [0, 0], raboV: 0, mexendo: 0, tempo: 0, desce: 0, estica: 0, riso: CALADO ? 0 : 1, labio: 0, pernas, J, ALTO};
    // poses de parado calculadas no próprio corpo: quadril no chão ao sentar, barriga no chão ao deitar, ombro baixo ao comer
    const iL = ix.lombo, iQ = ix.quadril, iP = ix.peito, L0 = P[iL], rx = (v, a) => [v[0], v[1] * cos(a) - v[2] * sin(a), v[1] * sin(a) + v[2] * cos(a)], capi = m.especie === 'capybara', omb = pernas[2].R[0], alcF = (pernas[2].L[0] + pernas[2].L[1]) * .985 + pernas[2].R[2][1];
    const POSE = {senta: {fq: capi ? -.10 : -.22, fp: capi ? .10 : .26, z: 0}, deita: {pit: capi ? -.03 : -.06, fq: 0, fp: 0, z: 0}, estica: capi ? {pit: .16, fq: -.05, fp: .02, z: -.02, omb: .72, mao: .22} : {pit: .40, fq: -.12, fp: .06, z: -.12, omb: .46, mao: .44}, come: {wolf: {pit: .42, fq: -.06, fp: .10, z: .17, omb: .42}, kitten: {pit: .30, fq: -.04, fp: .20, z: .22, omb: .34, nuca: 1.5}, capybara: {pit: .36, fq: -.04, fp: .08, z: .15, omb: .38}}[m.especie]};
    { const F = m.fundos, q = sub(F[2], L0), A = POSE.senta; let best = -.2; for (let a = -1.02; a < -.2; a += .02) { const L = F[2][3] * .93 + .03 - rx(q, a + A.fq)[1], om = L + rx(sub(omb, L0), a + A.fp)[1]; if (om <= alcF * .97) { best = a; break; } } A.pit = best; A.y = F[2][3] * .93 + .03 - rx(q, best + A.fq)[1] - L0[1]; const om = rx(sub(omb, L0), best + A.fp)[2], hz = rx(q, best + A.fq)[2]; A.z = omb[2] - om - L0[2] - .03 * ALTO; A.mao = -.16 * ALTO; A.pe = L0[2] + A.z + hz + (capi ? .52 : .40) * (pernas[0].L[2] + .55) - pernas[0].pe[2];
      const D = POSE.deita; D.y = .07 - min(...F.map(f => L0[1] + rx(sub(f, L0), D.pit)[1] - f[3] * .96)); const C = POSE.come; C.z *= ALTO; const E_ = POSE.estica; E_.z *= ALTO; E_.mao *= ALTO; E_.y = omb[1] * E_.omb - rx(sub(omb, L0), E_.pit + E_.fp)[1] - L0[1]; C.y = omb[1] * C.omb - rx(sub(omb, L0), C.pit + C.fp)[1] - L0[1]; } // comendo: o gato agacha inteiro; lobo e capivara abaixam o peito; todos inclinam o corpo para a frente e as patas ficam onde estão
    const poeOsso = (i, g, t) => { G[i] = g; T[i] = t; const r = mv(g, P[i]), o = i * 12; for (let k = 0; k < 3; k++) { sai[o + k * 4] = g[k * 3]; sai[o + k * 4 + 1] = g[k * 3 + 1]; sai[o + k * 4 + 2] = g[k * 3 + 2]; sai[o + k * 4 + 3] = t[k] - r[k]; } };
    const filho = (i, pai, g) => poeOsso(i, g, som(T[pai], mv(G[pai], sub(P[i], P[pai]))));
    const ponto = (i, p) => som(T[i], mv(G[i], sub(p, P[i]))); // ponto do bicho parado levado pelo osso i

    // c: {v (unid/s), w (rad/s), corre 0..1, alt (unid), noAr, deita, senta, baixa, olha:[x,y,z] alvo local ou null, boca 0..1, abana 0..1, alvoBoca:[x,y,z]|null, extra:{cab:[x,y,z],orelha,y}}
    function passa(dt, c) {
      e.tempo += dt; const t = e.tempo; e.v = c.v; e.w = c.w; e.gal = per(e.gal, c.corre, 6, dt); const g = suave(.05, .95, e.gal), anda = lim(abs(e.v) / (J.passo * ALTO * J.cad), 0, 1.15);
      const passada = mix(J.passo, J.corre, g) * ALTO, apoio = mix(.64, m.especie === 'capybara' ? .46 : .36, g), des = g < .5 || m.especie === 'capybara' ? [0, .5, mix(.25, .48, suave(.0, .5, g)), mix(.75, .98, suave(.0, .5, g))] : [0, mix(.5, .13, suave(.5, 1, g)), mix(.48, .47, suave(.5, 1, g)), mix(.98, .60, suave(.5, 1, g))];
      // relógio da passada: anda com a velocidade; parado, só roda se alguma pata está fora do lugar (vira no lugar com passinhos)
      let erro = 0, longe = 0; const solo_ = !c.noAr; for (const p of pernas) if (!p.ar) longe = max(longe, (p.pe[2] - p.p[2]) * Math.sign(e.v || 1) / ALTO); // ficou para trás demais na arrancada: apressa o passo
      for (const p of pernas) if (!p.ar) erro = max(erro, Math.hypot(p.p[0] - p.pe[0], p.p[2] - p.pe[2]) / (ALTO * .16), abs(volta(p.yaw)) / .30);
      const noAr = pernas.some(p => p.ar), cad = max(abs(e.v) / (passada * mix(.58, 1, min(1, anda))), abs(e.w) * .62, (erro > 1 || (noAr && erro > .0)) && !c.noAr ? 1.25 * (1 - min(1, anda * 2.5)) + .55 * min(1, anda * 2.5) : 0) + (g < .1 && solo_ ? max(0, longe - J.passo * .335) * 7 : 0); e.mexendo = cad; e.fase += cad * dt;
      const Tap = cad > .05 ? apoio / cad : .5, solo = !c.noAr;
      for (const p of pernas) { // pata apoiada fica cravada no chão: no espaço do bicho, ela recua enquanto o corpo avança
        const leva = q => { const x = q[0], z = q[2] - e.v * dt, a = -e.w * dt; return [x * cos(a) + z * sin(a), q[1], z * cos(a) - x * sin(a)]; };
        p.p = leva(p.p); p.p0 = leva(p.p0); p.yaw -= e.w * dt; p.y0 -= e.w * dt; const f = frac(e.fase + des[p.i]);
        if (!solo) { p.ar = 1; p.sobe = 1; p.p0 = p.p.slice(); continue; }
        if (p.sobe) { p.sobe = 0; p.ar = 0; } // acabou de pousar do pulo
        const quer = cad > .02 && f >= apoio;
        if (!p.ar && quer && f < apoio + (1 - apoio) * .6) { p.ar = 1; p.p0 = p.p.slice(); p.y0 = p.yaw; p.s0 = (f - apoio) / (1 - apoio); }
        if (p.ar) { let k = (f - apoio) / (1 - apoio); if (f < apoio) k = 1; k = lim((k - (p.s0 || 0)) / (1 - (p.s0 || 0)), 0, 1);
          const resta = (1 - k) * (1 - apoio) / max(cad, .05), q = resta + Tap * mix(.5, .56, g), al = lim(e.w * q, -1.1, 1.1), an = e.v * q, pa0 = 1 - min(1, anda * 1.6), x0 = p.pe[0] + p.of[0] * pa0, z0 = p.pe[2] + p.of[1] * pa0, alvo = [x0 * cos(al) + z0 * sin(al) + an * sin(al / 2), 0, z0 * cos(al) - x0 * sin(al) + an * cos(al / 2)];
          const h = k * k * (3 - 2 * k), H = ALTO * mix(J.ergue * (p.tras ? .62 : 1), p.tras ? .20 : .26, g) * lim(anda * .8 + abs(e.w) * .3 + .35, 0, 1); p.p = [mix(p.p0[0], alvo[0], h), H * Math.pow(sin(PI * Math.pow(k, .85)), 1.1), mix(p.p0[2], alvo[2], h)]; p.yaw = mix(p.y0, al, h); p.k = k; if (k >= 1) { p.ar = 0; p.p[1] = 0; } }
      }
      // ------------ corpo
      const F = e.fase * TAU, lento = anda * (1 - g), rapido = g, resp = sin(t * (c.dorme ? 1.4 : 2.2)); e.deita = per(e.deita, c.deita || 0, 4.2, dt); e.senta = per(e.senta, c.senta || 0, 4.2, dt); e.estica = per(e.estica, c.estica || 0, 3.2, dt); e.baixa = per(e.baixa, c.baixa || 0, c.baixa > e.baixa ? 6.5 : 5, dt); const dt_ = e.deita, sn = e.senta * (1 - dt_), q = e.baixa, es = e.estica * (1 - dt_) * (1 - sn);
      // mola do corpo: agacha antes do pulo e amortece a queda
      { const k = 190, a = 19, f = -k * (e.molaY - (c.agacha || 0) * ALTO * -.30) - a * e.molaV; e.molaV += f * dt; e.molaY += e.molaV * dt; e.molaY = max(e.molaY, -ALTO * .42); }
      const bal = J.molejo * ALTO; let y = -.045 * ALTO * min(1, anda + abs(e.w) * .4) + bal * (lento * .016 * cos(2 * F + 2.4) + rapido * (.075 * cos(F - TAU * .93) + .030 * cos(2 * F - TAU * .86) + .015)) + e.molaY + (c.alt || 0) + resp * .008 * ALTO * (1 - anda);
      let pit = lento * .012 * sin(2 * F + 1) + rapido * J.molejo * -.13 * cos(F - TAU * .34) + (c.noAr ? lim(-c.vAlt * .035, -.20, .16) : 0), rol = lento * J.rola * sin(F + .6), flex = rapido * J.molejo * cos(F - TAU * .93) * .20 + (c.noAr ? .12 : 0) - (c.agacha || 0) * .10, gir = lento * J.gira * sin(F + 2.0);
      const curva = lim(e.w * .16, -.26, .26); // a coluna entra na curva antes do quadril
      // deitar, sentar, comer
      const qs = q * (1 - dt_) * (1 - sn), PS = POSE.senta, PD = POSE.deita, PC = POSE.come, PE = POSE.estica; pit += PE.pit * es; y += PE.y * es; pit += PS.pit * sn + PD.pit * dt_ + PC.pit * qs; y += PS.y * sn + PD.y * dt_ + PC.y * qs; flex += PS.fq * sn + PC.fq * qs + PE.fq * es; const flexP = PS.fp * sn + PC.fp * qs + PE.fp * es, zc = PS.z * sn + PC.z * qs + PE.z * es;
      const base = eul(pit, 0, rol); poeOsso(iL, base, [0, P[iL][1] + y, P[iL][2] + zc]);
      { const g2 = m3(base, eul(flex, -curva * .7 - gir, 0)); poeOsso(iQ, g2, som(T[iL], mv(g2, sub(P[iQ], P[iL])))); } filho(iP, iL, m3(base, eul(-(flex - PS.fq * sn - PC.fq * qs - PE.fq * es) * .55 + flexP, curva * .7 + gir * .8, 0)));
      // ------------ pernas: junta por junta, a partir da pata
      let falta = 0, aperta = 0; const fecha = [], pede = (S, H, la, lb) => { const l = la + lb, d = Math.hypot(H[0] - S[0], H[2] - S[2]), h = min(d, l * .97), v = sqrt(l * l * .992 - h * h), mn = abs(la - lb) + .06; falta = max(falta, S[1] - H[1] - v); if (d < mn) aperta = max(aperta, sqrt(mn * mn - d * d) - (S[1] - H[1])); }; // longe demais: o corpo desce; perto demais para a perna dobrar: o corpo para de descer
      for (const p of pernas) {
        const tr = p.tras, dono = tr ? iQ : iP, Rb = G[dono]; let S = ponto(dono, p.R[0]); const rel = lim((p.p[2] - p.pe[2]) / p.alto, -.7, .7); if (!tr) S = som(S, mv(Rb, [0, -.02 * abs(rel) * p.alto, .16 * rel * p.alto])); p.S = S;
        let alvo = p.p.slice(), yaw = p.yaw, pa = 0;
        if (c.noAr || (p.sobe)) { const w = lim((c.alt || 0) / (.16 * ALTO), 0, 1), cai = suave(.5, -4, c.vAlt || 0), enc = (c.noAr ? 1 : 0) * w; alvo = [p.pe[0], (c.alt || 0) + ALTO * (tr ? mix(.02, .20, cai) : mix(.24, .10, cai)) * enc, p.pe[2] + (tr ? mix(-.20, .16, cai) : mix(.14, .12, cai)) * ALTO * enc]; if (!enc) alvo[1] = 0; pa = enc * mix(.8, .15, cai); p.p = [alvo[0], 0, alvo[2]]; p.yaw = yaw = 0; }
        else if (p.ar) pa = mix((tr ? .9 : 1.05) * J.pende, .0, suave(.35, .95, p.k)) * suave(0, .22, p.k) * lim(anda + .35, 0, 1); // no ar a pata pende
        // deitado: braços para a frente e pernas dobradas ao lado; sentado: patas de trás vêm para a frente; comendo: braços avançam. A pata levanta um pouco enquanto muda de lugar
        const muda = (k, x, z) => { const l = k * (1 - k) * 4; alvo = [mix(alvo[0], x, k), alvo[1] + l * .07 * ALTO, mix(alvo[2], z, k)]; };
        if (dt_ > .001) { if (tr) muda(dt_, p.pe[0] * 1.30 + p.sg * .12, p.pe[2] + .17 * ALTO); else muda(dt_, p.pe[0] * .92, p.pe[2] + .42 * ALTO); }
        if (sn > .001) { if (tr) { muda(sn, p.pe[0] * 1.22 + p.sg * .08, p.pe[2] + PS.pe); yaw += p.sg * .26 * sn; } else muda(sn, p.pe[0] * .92, p.pe[2] + PS.mao); }
        if (es > .001 && !tr) muda(es, p.pe[0] * 1.04, p.pe[2] + PE.mao);
        if (qs > .001 && !tr) alvo = [mix(alvo[0], p.pe[0] * 1.14, qs), alvo[1], alvo[2]];
        const chao = alvo[1] < .02; if (tr) {
          const [iC, iN, iF, iD] = p.b, ab = suave(.0, -.42, rel) * (chao ? 1 : .4) * lim(anda, 0, 1); let beta = (p.ar && !c.noAr ? mix(.55, -.15, p.k) * lim(anda, 0, 1) : -rel * (rel < 0 ? 1.25 : .6)) + e.molaY / ALTO * 1.1 - 1.05 * dt_ - 1.08 * sn - .25 * qs + (c.noAr ? mix(.55, -.1, suave(.5, -4, c.vAlt || 0)) : 0); const dedo = chao ? ab * .55 : pa;
          const Rd = eul(dedo, yaw, 0), D = som(alvo, mv(Rd, sub(p.R[3], [p.pe[0], 0, p.pe[2]]))); if (dedo && chao) D[1] += sin(dedo) * m.pes.dedo * .5; const Rf = eul(beta, yaw, 0), H = sub(D, mv(Rf, p.v[2])), polo = mv(Rb, [p.sg * (.22 + .5 * dt_ + .30 * sn), 0, 1]);
          pede(S, H, p.L[0], p.L[1]); fecha.push(() => { const [Jo, W] = dobra(S, H, p.L[0], p.L[1], polo), d1 = nrm(sub(D, W)), D2 = som(W, esc(d1, p.L[2])); poeOsso(iC, m3(arco(mv(Rb, p.u[0]), nrm(sub(Jo, S))), Rb), S); poeOsso(iN, m3(arco(mv(Rb, p.u[1]), nrm(sub(W, Jo))), Rb), Jo); const Ry = eul(0, yaw, 0); poeOsso(iF, m3(arco(mv(Ry, p.u[2]), d1), Ry), W); poeOsso(iD, Rd, D2); p.falta = comp(sub(D, D2)); p.onde = som(D2, mv(Rd, sub([p.pe[0], 0, p.pe[2]], p.R[3]))); });
        } else {
          const [iB, iA, iM] = p.b, rola = chao ? suave(-.10, -.46, rel) * .62 * lim(anda, 0, 1) : pa, ponta = m.pes.mao * .62, Rm = eul(rola, yaw, 0), piv = [p.pe[0], 0, p.pe[2] + ponta], base2 = [alvo[0] + sin(yaw) * ponta, alvo[1], alvo[2] + cos(yaw) * ponta], W0 = som(base2, mv(Rm, sub(p.R[2], piv))), polo = mv(Rb, [p.sg * (.12 + .35 * dt_), 0, -1]);
          pede(S, W0, p.L[0], p.L[1]); fecha.push(() => { const [Co, W] = dobra(S, W0, p.L[0], p.L[1], polo); poeOsso(iB, m3(arco(mv(Rb, p.u[0]), nrm(sub(Co, S))), Rb), S); poeOsso(iA, m3(arco(mv(Rb, p.u[1]), nrm(sub(W, Co))), Rb), Co); poeOsso(iM, Rm, W); p.falta = comp(sub(W0, W)); p.onde = som(W, mv(Rm, sub([p.pe[0], 0, p.pe[2]], p.R[2]))); });
        }
        p.lev = max(0, alvo[1]);
      }
      if (c.noAr) falta = aperta = 0; e.desce = falta > e.desce ? falta : per(e.desce, falta, 14, dt); { const v = e.desce - max(0, aperta); for (const i of [iL, iQ, iP]) { T[i][1] -= v; sai[i * 12 + 7] -= v; } for (const p of pernas) p.S[1] -= v; } for (const f of fecha) f();
      // ------------ pescoço e cabeça: a cabeça fica nivelada enquanto o corpo balança
      const iN = ix.pescoco, iC = ix.cabeca; let hy = 0, hx = 0; if (c.olha) { const h = som(ponto(iP, P[iC]), [0, .55 * s, .1]), d = sub(c.olha, h); hy = lim(atan2(d[0], d[2]), -1.15, 1.15) * (c.quantoOlha ?? 1) * .76; hx = lim(-atan2(d[1], Math.hypot(d[0], d[2])), -.50, .75) * (c.quantoOlha ?? 1) * .84; } // a cabeça vai até quase lá; os olhos fazem o resto
      const X = c.extra || {}, H = e.cab, ex = X.cab || [0, 0, 0]; H[0] = per(H[0], hx + lento * J.cabeceia * sin(2 * F) + ex[0], 6, dt); H[1] = per(H[1], hy + curva * .9 + ex[1] - gir * .5, 5.5, dt); H[2] = per(H[2], ex[2] - curva * .25 + hy * .05, 6, dt);
      const nx = H[0] * .45 + rapido * -.06 * cos(F - TAU * .34) + resp * .010, dorme = per(e.dormeV || 0, c.dorme ? 1 : 0, 2.2, dt) , cx = H[0] * (1 - .75 * q) + q * mix(1.12, .95, dt_) + dorme * dt_ * .16; e.dormeV = dorme;
      filho(iN, iP, eul(pit * (.45 - .20 * sn) - (PE.pit + PE.fp) * 1.15 * es + nx + q * (PC.nuca || 1.36) + rapido * .10 + dorme * dt_ * 1.12, H[1] * .42, H[2] * .4)); filho(iC, iN, eul(cx, H[1], H[2]));
      e.riso = per(e.riso, c.riso ?? (CALADO ? 0 : 1), 9, dt); { const a = (c.boca || 0) + FECHA * (1 - e.riso); e.labio = 1 - lim(a / 5, 0, 1); filho(ix.mandibula, iC, m3(G[iC], eul(a * PI / 180, 0, 0))); }
      const oe = X.orelha || [0, 0], atrasO = rapido * .30 + q * .06; for (const [k, sg] of [['orelhaE', 1], ['orelhaD', -1]]) { const a = oe[sg > 0 ? 0 : 1], vib = rapido * .07 * sin(F + 1 + sg * .4) + lento * .02 * sin(2 * F + sg); filho(ix[k], iC, m3(G[iC], eul(-(atrasO + vib + a * .8), a * .35 * sg, -(atrasO * .35 + a * .25) * sg))); }
      // ------------ rabo: abana com atraso de junta em junta e sente a virada do corpo
      if (J.rabo) { e.abana = per(e.abana, c.abana || 0, 4, dt); e.faseR += dt * mix(1.7, J.vabana, e.abana); e.raboV = per(e.raboV, -e.w * .22, 5, dt); const am = (.10 + e.abana * .30 * J.abana + (1 - J.abana) * .06) * (c.dorme ? .15 : 1), so = (X.rabo || 0) + PE.pit * 1.2 * es + rapido * .32 - (PS.pit + PS.fq) * sn - (m.especie === 'kitten' ? 1.25 : .55) * dt_ - PC.pit * .6 * qs, enrola = (c.dorme ? .55 : .22) * dt_ + .30 * sn; for (let i = 0; i < 4; i++) { const a = am * (.55 + .30 * i) * sin(e.faseR - i * .75) + e.raboV * (.4 + .25 * i) + enrola * (i ? 1 : .5), b = so * (i ? (sn + qs > .3 ? 0 : .20) : 1) + CD[i] * (1 - dt_) * (1 - .55 * rapido) + .05 * sin(t * 1.3 - i * .8) + rapido * .10 * sin(F - i * .8), pai = i ? ix['rabo' + i] : iQ, eu = ix['rabo' + (i + 1)]; const cai = [.04, .10, .18, .46][i] * (CAUDA[m.nome] ? 1 : 0) * sin(t * .42 + 1.1) * (1 - .8 * rapido) * (1 - dt_); let g3 = m3(G[pai], eul(b, a, cai)); // a ponta cai ora para um lado, ora para o outro; nunca entra no chão
        const A0 = som(T[pai], mv(G[pai], sub(P[eu], P[pai]))), d0 = sub(i < 3 ? P[ix['rabo' + (i + 2)]] : som(P[eu], sub(P[eu], P[ix.rabo3])), P[eu]), d1 = mv(g3, d0), l1 = comp(d1), piso = .20 + .10 * (i < 2 ? 1 : .4); if (A0[1] + d1[1] < piso) { const hz = Math.hypot(d1[0], d1[2]) || 1e-3, vy = lim((piso - A0[1]) / l1, -.98, .98), k = sqrt(1 - vy * vy) / hz; g3 = m3(arco(nrm(d1), [d1[0] * k, vy, d1[2] * k]), g3); } filho(eu, pai, g3); } }
      else for (let i = 1; i <= 4; i++) filho(ix['rabo' + i], iQ, G[iQ]);
      return sai;
    }
    const cabeca = p => ponto(ix.cabeca, p);
    // ponta do focinho com a cabeça baixa: o ponto do meio do rosto que chega primeiro à comida
    const ponta = m.bocaP.slice(); { const q = m.campos && m.campos.pos, E = m.esc; let k = -1e9; if (q) for (let i = 0; i < q.length; i += 3) { const y = q[i + 1] / E, z = q[i + 2] / E, d = z * .90 - y * .436; if (q[i] / E < .10 * s && y > O[1] - 1.2 * s && y < O[1] && z > O[2] && d > k) { k = d; ponta[1] = y; ponta[2] = z; } } }
    // tabela: abaixar 0..1 -> altura e avanço da boca e da ponta do focinho com o bicho parado
    const TAB = []; { const x = criar.medindo ? null : (criar.medindo = 1, criar(m)); criar.medindo = 0; if (x) for (let i = 0; i <= 10; i++) { x.e.baixa = i / 10; for (let j = 0; j < 40; j++) x.passa(.05, {v: 0, w: 0, corre: 0, baixa: i / 10}); const b = x.cabeca(m.bocaP), f = x.cabeca(ponta); TAB.push([i / 10, b[1], b[2], f[1], f[2]]); } }
    const abaixa = (h, fuca) => { const j = fuca ? 3 : 1; for (let i = 1; i < TAB.length; i++) if (TAB[i][j] <= h) { const a = TAB[i - 1], b = TAB[i], k = lim((a[j] - h) / (a[j] - b[j] || 1), 0, 1); return [mix(a[0], b[0], k), mix(a[j + 1], b[j + 1], k)]; } const u = TAB[TAB.length - 1]; return [1, u[j + 1]]; };
    return {e, m, passa, abaixa, ponta, TAB, POSE, ossos: sai, ponto: (nome, p) => ponto(ix[nome], p), cabeca, pernas, G, T, ix, pouso(v) { e.molaV = min(e.molaV, -v); }, zera() { for (const p of pernas) { p.p = [p.pe[0] + p.of[0], 0, p.pe[2] + p.of[1]]; p.yaw = 0; p.ar = 0; } }};
  }
  return {criar, JEITO, eul, m3, mv, tv, som, sub, esc, nrm, pt, comp, lim, mix, suave, per, frac, volta, TAU};
})();
if (typeof module === 'object' && module.exports) module.exports = AP_PET_MEXE;
