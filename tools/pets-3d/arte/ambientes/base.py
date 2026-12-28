# Base dos ambientes feitos aqui (praia, neve e outono): câmera, luz, materiais e formas. Tudo é modelado por conta, sem imagem de fora.
# A câmera é igual para todos: 1,10 m do chão, linha do horizonte em HZ, lente F (em alturas da ilustração). A imagem sai com 960 × 832: as 640 linhas da ilustração e mais 192 de chão, que os outros ambientes ganham de arte/cenarios.py.
import bpy, math, os, sys, numpy as np
HZ, F, ALTO, LARG, LIN, MAIS = .375, 1.38, 1.10, 1.5, 640, 192
rng = np.random.default_rng(5)
def semente(n): global rng; rng = np.random.default_rng(n); return rng
def R(): return rng
def chao(u, v): d = F * ALTO / (np.asarray(v) - HZ); return (np.asarray(u) - .75) * d / F, d   # ponto da ilustração → chão (x, y), em metros
def lin(h): h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c)

# ---------------------------------------------------------------- ruído
def _h(ix, iy, iz, s): n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
def ruido(x, y, z=0., s=0):
    x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)); i = [np.floor(a).astype(np.int64) for a in (x, y, z)]; f = [a - b for a, b in zip((x, y, z), i)]; f = [a * a * a * (a * (a * 6 - 15) + 10) for a in f]; r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + _h(i[0] + a, i[1] + b, i[2] + c, s) * (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
    return r * 2 - 1
def fbm(x, y, z=0., o=5, s=0, g=.5):
    r, a, t = 0, 1., 0.; x, y, z = (np.asarray(q, float) for q in (x, y, z))
    for k in range(o): r = r + ruido(x, y, z, s + k) * a; t += a; a *= g; x, y, z = x * 2.03 + 17.1, y * 2.03 + 9.2, z * 2.03 + 3.3
    return r / t

# ---------------------------------------------------------------- malhas
def malha(nome, P, T, mat, cor=None, liso=True, uv=None):
    P = np.asarray(P, np.float32); T = np.asarray(T, np.int32); me = bpy.data.meshes.new(nome); k = T.shape[1]; me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, T.size, k, dtype=np.int32))
    if cor is not None: c = me.attributes.new('cor', 'FLOAT_COLOR', 'POINT'); a = np.ones((len(P), 4), np.float32); a[:, :3] = cor; c.data.foreach_set('color', a.ravel())
    if uv is not None: c = me.attributes.new('uvw', 'FLOAT_VECTOR', 'POINT'); a = np.zeros((len(P), 3), np.float32); a[:, :uv.shape[1]] = uv; c.data.foreach_set('vector', a.ravel())
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(T), liso)); me.materials.append(mat); o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o
def copia(o, loc, giro=0., tam=1., tomba=(0, 0)): q = bpy.data.objects.new(o.name, o.data); q.location = loc; q.rotation_euler = (tomba[0], tomba[1], giro); q.scale = (tam,) * 3 if np.isscalar(tam) else tam; bpy.context.scene.collection.objects.link(q); return q
def rot(ax, ay, az): # matrizes Rz·Ry·Rx
    ca, sa, cb, sb, cc, sc = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az); return np.stack([np.stack([cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa], -1), np.stack([sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa], -1), np.stack([-sb, cb * sa, cb * ca], -1)], -2)
def semeia(formas, pos, M, tam, cor, qual=None): # muitas cópias numa malha só. formas: [(pontos, triângulos, tom por ponto)]
    n = len(pos); qual = rng.integers(0, len(formas), n) if qual is None else qual; Ps, Ts, Cs, b = [], [], [], 0; tam = np.broadcast_to(np.asarray(tam, float).reshape(-1, 1) if np.ndim(tam) < 2 else tam, (n, 3)) 
    for k, (p, t, tom) in enumerate(formas):
        q = np.where(qual == k)[0]
        if not len(q): continue
        P = np.einsum('nij,npj->npi', M[q], p[None] * tam[q][:, None]) + pos[q][:, None]; Ps.append(P.reshape(-1, 3)); Ts.append((t[None] + (np.arange(len(q)) * len(p))[:, None, None]).reshape(-1, t.shape[1]) + b); Cs.append((cor[q][:, None] * tom[None, :, None]).reshape(-1, 3)); b += len(q) * len(p)
    return np.concatenate(Ps), np.concatenate(Ts), np.concatenate(Cs)
def grade(nx, ny): i = np.arange(nx * ny).reshape(ny, nx); return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
def terreno(altura, mat, cor, nome='chao', dmin=1.1, dmax=70, nu=900, nv=900, borda=.35): # malha fina perto, larga longe: segue a ilustração
    v = HZ + F * ALTO / np.geomspace(dmin, dmax, nv); u = np.linspace(-borda, 1.5 + borda, nu); U, V = np.meshgrid(u, v); x, y = chao(U, V); z = altura(x, y); return malha(nome, np.stack([x, y, z], -1).reshape(-1, 3), grade(nu, nv), mat, cor(x, y, z).reshape(-1, 3))
def tubo(C, r, n=8): # cano por uma linha de pontos
    C = np.asarray(C, float); r = np.broadcast_to(r, len(C)); t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; a = np.cross(t, [0.13, 1, .07]); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9; b = np.cross(t, a); w = np.linspace(0, 2 * np.pi, n, endpoint=False); P = C[:, None] + (a[:, None] * np.cos(w)[None, :, None] + b[:, None] * np.sin(w)[None, :, None]) * r[:, None, None]
    i = np.arange(len(C) * n).reshape(len(C), n); j = np.roll(i, -1, 1); return P.reshape(-1, 3), np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4)
def junta(L): Ps, Ts, b = [], [], 0; [(Ps.append(p), Ts.append(t + s)) for (p, t), s in zip(L, np.cumsum([0] + [len(p) for p, _ in L[:-1]]))]; return np.concatenate(Ps), np.concatenate(Ts)
def bola(sub=5):
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); P = np.array([v.co[:] for v in b.verts]); T = np.array([[v.index for v in f.verts] for f in b.faces]); b.free(); return P, T
_B = {}
def pedra(s, sub=5, achata=.62, quinas=.35):
    if sub not in _B: _B[sub] = bola(sub)
    P, T = _B[sub]; P = P.copy(); r = np.random.default_rng(s); D = r.normal(size=(9, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; L = r.uniform(.70, .98, 9)
    for d, l in zip(D, L): k = P @ d; P = P - np.maximum(k - l, 0)[:, None] * d * quinas * 2.4  # faces batidas
    n = P / np.linalg.norm(P, axis=1)[:, None]; P = P + n * (fbm(*(P * 1.6 + s).T, o=6, s=s) * .20 + (1 - np.abs(fbm(*(P * 3.1 + s).T, o=4, s=s + 9))) * .07)[:, None]; P *= [1.15, .95, achata]; return P, T

# ---------------------------------------------------------------- materiais
NEVOA = {'cor': (1, .85, .7), 'de': 14, 'ate': 160, 'max': .9}
def material(nome, cor=None, attr=True, aspero=.8, varia=(), relevo=(), brilho=.3, atraves=0., subs=0., extra=None, nevoa=True):
    # varia: [(escala, força)] mancha clara e escura · relevo: [(escala, altura)] · atraves: quanto da luz passa pela folha
    m = bpy.data.materials.new(nome); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); sai = N.new('ShaderNodeOutputMaterial'); p = N.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = aspero; p.inputs['Specular IOR Level'].default_value = brilho
    if attr: a = N.new('ShaderNodeAttribute'); a.attribute_name = 'cor'; c = a.outputs['Color']
    else: a = N.new('ShaderNodeRGB'); a.outputs[0].default_value = (*cor, 1); c = a.outputs[0]
    geo = N.new('ShaderNodeNewGeometry'); pos = geo.outputs['Position']
    for esc, f in varia:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = esc; n.inputs['Detail'].default_value = 6; L.new(pos, n.inputs['Vector']); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - f; r.inputs['To Max'].default_value = 1 + f; L.new(n.outputs[0], r.inputs['Value']); x = N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L.new(c, x.inputs[0]); L.new(r.outputs['Result'], x.inputs['Scale']); c = x.outputs[0]
    L.new(c, p.inputs['Base Color']); nor = None
    for esc, h in relevo:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = esc; n.inputs['Detail'].default_value = 8; L.new(pos, n.inputs['Vector']); b = N.new('ShaderNodeBump'); b.inputs['Distance'].default_value = h; b.inputs['Strength'].default_value = 1; L.new(n.outputs[0], b.inputs['Height'])
        if nor: L.new(nor, b.inputs['Normal'])
        nor = b.outputs[0]
    if nor: L.new(nor, p.inputs['Normal'])
    if subs: p.inputs['Subsurface Weight'].default_value = subs; p.inputs['Subsurface Radius'].default_value = (.35, .5, .8); p.inputs['Subsurface Scale'].default_value = .06
    s = p.outputs[0]
    if atraves: t = N.new('ShaderNodeBsdfTranslucent'); g = N.new('ShaderNodeVectorMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = (1.35, 1.25, .75); L.new(c, g.inputs[0]); L.new(g.outputs[0], t.inputs['Color']); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = atraves; L.new(s, x.inputs[1]); L.new(t.outputs[0], x.inputs[2]); s = x.outputs[0]
    if extra: s = extra(N, L, p, s, pos, c) or s
    if nevoa: s = _nevoa(N, L, s)
    L.new(s, sai.inputs['Surface']); return m
def _nevoa(N, L, s): # a distância clareia e pega a cor do horizonte
    c = N.new('ShaderNodeCameraData'); r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'; r.inputs['From Min'].default_value = NEVOA['de'] * -.35; r.inputs['From Max'].default_value = NEVOA['ate']; r.inputs['To Max'].default_value = NEVOA['max']; L.new(c.outputs['View Distance'], r.inputs['Value']); lp = N.new('ShaderNodeLightPath'); k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; L.new(r.outputs['Result'], k.inputs[0]); L.new(lp.outputs['Is Camera Ray'], k.inputs[1])
    e = N.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*NEVOA['cor'], 1); x = N.new('ShaderNodeMixShader'); L.new(k.outputs[0], x.inputs[0]); L.new(s, x.inputs[1]); L.new(e.outputs[0], x.inputs[2]); return x.outputs[0]

# ---------------------------------------------------------------- cena, luz e revelação
def comeca(sol, forca, cor_sol, macio, alto, meio, baixo, ceu=1.): # sol: de onde vem (x, y, z) · alto, meio, baixo: cores do céu que ilumina
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; o.location = (0, 0, ALTO); o.rotation_euler = (math.pi / 2, 0, 0)
    H = (LIN + MAIS) / LIN; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * F / LARG; c.shift_y = -(H / 2 - HZ) / LARG; c.clip_end = 5000; c.dof.use_dof = True; c.dof.focus_distance = 5.4; c.dof.aperture_fstop = 5.6 * .45
    l = bpy.data.lights.new('sol', 'SUN'); l.energy = forca; l.color = cor_sol; l.angle = math.radians(macio); q = bpy.data.objects.new('sol', l); s.collection.objects.link(q); from mathutils import Vector; q.rotation_euler = Vector(sol).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; N.clear(); g = N.new('ShaderNodeNewGeometry'); x = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Incoming'], x.inputs[0]); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .35; r.inputs['From Max'].default_value = -1; L.new(x.outputs['Z'], r.inputs['Value']); k = N.new('ShaderNodeValToRGB'); e = k.color_ramp.elements; e[0].position = 0; e[0].color = (*baixo, 1); e[1].position = 1; e[1].color = (*alto, 1); a = e.new(.27); a.color = (*meio, 1); b = e.new(.50); b.color = (*[(p + q) / 2 for p, q in zip(alto, meio)], 1); L.new(r.outputs['Result'], k.inputs[0]); f = N.new('ShaderNodeBackground'); f.inputs['Strength'].default_value = ceu; L.new(k.outputs[0], f.inputs['Color']); z = N.new('ShaderNodeOutputWorld'); L.new(f.outputs[0], z.inputs['Surface']); return s
def revela(saida, amostras=64, escala=1., exposicao=0., ver='AgX', look='AgX - Medium High Contrast'):
    s = bpy.context.scene; r = s.render; r.resolution_x = int(960 * escala); r.resolution_y = int((LIN + MAIS) * escala); r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'; r.filepath = saida; c = s.cycles; c.samples = amostras; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 6; r.threads_mode = 'AUTO'; s.view_settings.view_transform = ver; s.view_settings.exposure = exposicao
    try: s.view_settings.look = look
    except Exception as e: print('look', e)
    import time; t = time.time(); bpy.ops.render.render(write_still=True); print('render', round(time.time() - t, 1), 's')

# ---------------------------------------------------------------- céu e acabamento (fora do Blender)
def ceu(alto, meio, baixo, sol, cor_sol, nuvem=None, s=3, esc=2): # sol: (u, v), ou None · nuvem: dict(cobre, claro, escuro, base, tam)
    w, h = 960 * esc, int(640 * (HZ + .06)) * esc; u, v = np.meshgrid(np.linspace(0, 1.5, w), np.linspace(0, HZ + .06, h)); e = np.clip((HZ - v) / HZ, 0, 1)[..., None]; a, m, b = (np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) for c in (alto, meio, baixo)); im = np.where(e > .42, m + (a - m) * ((e - .42) / .58) ** .8, b + (m - b) * (np.clip(e, 0, .42) / .42) ** .75)
    if sol: r = np.hypot(u - sol[0], v - sol[1])[..., None]; c = np.array(cor_sol); im = im + c * (np.exp(-r * r * 9) * .30 + np.exp(-r * 3.2) * .20)
    if nuvem:
        d = 1 / (np.clip(HZ - v, 0, 1) + .085); X, Y = (u - .75) * d * nuvem.get('tam', 1.), d * 1.25 * nuvem.get('tam', 1.); fofo = lambda x, y: fbm(x + fbm(x * 1.3, y * 1.3, o=3, s=s + 5) * .35, y, o=7, s=s, g=.53)
        n = fofo(X, Y); k = np.clip((n - nuvem['cobre']) / .20, 0, 1); k = k * k * (3 - 2 * k); lx = -.13 if (sol or (0, 0))[0] < .75 else .13; n2 = fofo(X + lx, Y - .10); luz = np.clip(.62 + (n - n2) * 2.6 - (n - nuvem['cobre']) * .55, 0, 1)[..., None]; cl, es = (np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) for c in (nuvem['claro'], nuvem['escuro'])); k = (k * np.clip((HZ - v) / .05, 0, 1) * nuvem.get('forca', .95))[..., None]; im = im * (1 - k) + (es + (cl - es) * luz) * k
    return np.clip(im, 0, 1)
def acaba(render, ceu_, saida, satura=1.08, contraste=1.06, brilho=.10, quente=(1, 1, 1)):
    import cv2; q = cv2.imread(render, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; q = q[..., [2, 1, 0, 3]]; H, W = q.shape[:2]; f = np.zeros((H, W, 3), np.float32); c = cv2.resize(ceu_.astype(np.float32), (W, int(round(ceu_.shape[0] * W / ceu_.shape[1]))), interpolation=cv2.INTER_AREA); f[:len(c)] = c; f[len(c):] = c[-1]; im = q[..., :3] * q[..., 3:] + f * (1 - q[..., 3:])
    im = im + (im - cv2.GaussianBlur(im, (0, 0), 1.1 * W / 960)) * .45
    g = cv2.GaussianBlur(np.clip(im - .72, 0, 1), (0, 0), W / 60); im = im + g * brilho * 3; Y = (im * [.3, .59, .11]).sum(-1, keepdims=True); im = Y + (im - Y) * satura; im = .5 + (im - .5) * contraste; im = np.clip(im * quente, 0, 1); cv2.imwrite(saida, (im[..., ::-1] * 255 + .5).astype(np.uint8)); return im

# ---------------------------------------------------------------- plantas
def folheto(comp, larg, dobra=.25, cai=.3, n=4): # folha comprida que nasce na origem e vai para +y
    t = np.linspace(0, 1, n + 1); w = larg * np.sin(np.pi * np.clip(t * .92 + .08, 0, 1)) ** .7; w[-1] = 0; y = comp * t; z = -cai * comp * t * t; P = np.concatenate([np.stack([-w, y, z + dobra * w], -1), np.stack([0 * w, y, z], -1), np.stack([w, y, z + dobra * w], -1)]); i = np.arange(n); m = n + 1; T = np.concatenate([np.stack([i, i + m, i + m + 1], -1), np.stack([i, i + m + 1, i + 1], -1), np.stack([i + m, i + 2 * m, i + 2 * m + 1], -1), np.stack([i + m, i + 2 * m + 1, i + m + 1], -1)]); tom = np.tile(.86 + .28 * t, 3); return P, T, tom
def fronde(comp=1.7, pares=44, arco=1.0, s=0, larg=.02): # folha de palmeira: nervura que cai em arco e folíolos dos dois lados
    r = np.random.default_rng(s); t = np.linspace(0, 1, 40); ang = .55 - arco * 1.75 * t ** 1.15; dy, dz = np.cos(ang), np.sin(ang); C = np.stack([.05 * np.sin(t * 2.2 + s), np.cumsum(dy), np.cumsum(dz)], -1); C[:, 1:] *= comp / 40; nerv = tubo(C, np.linspace(.017, .003, 40), 5); nt = np.concatenate([nerv[1][:, [0, 1, 2]], nerv[1][:, [0, 2, 3]]]); L = [(nerv[0], nt)]; tons = [np.full(len(nerv[0]), 1.25)]
    for k in range(pares):
        q = .13 + .87 * (k + r.random() * .5) / pares; j = min(38, int(q * 39)); o = C[j]; f = C[j + 1] - C[j]; f /= np.linalg.norm(f); cima = np.cross([1., 0, 0], f); c = comp * .34 * np.sin(np.pi * (.12 + .86 * q)) ** .6 * r.uniform(.85, 1.1)
        for l in (-1, 1):
            P, T, tom = folheto(c, larg * r.uniform(.8, 1.15), .35, r.uniform(.25, .55), 5); a = r.uniform(.55, .85) + .45 * q; d = np.array([l * math.cos(a * .9), 0, 0]) + f * math.sin(a * .9) + cima * r.uniform(.05, .30); d /= np.linalg.norm(d); z = cima - d * (cima @ d); z /= np.linalg.norm(z); x = np.cross(d, z); L.append((P @ np.stack([x, d, z]) + o, T)); tons.append(tom * r.uniform(.8, 1.15))
    P, T = junta(L); return P, T, np.concatenate(tons)
def lamina(comp=1., larg=.035, curva=.35, n=4): t = np.linspace(0, 1, n + 1); w = larg * (1 - t) ** .8; x = curva * t ** 2; P = np.concatenate([np.stack([x, -w, t * comp], -1), np.stack([x, w, t * comp], -1)]); i = np.arange(n); m = n + 1; return P, np.concatenate([np.stack([i, i + m, i + m + 1], -1), np.stack([i, i + m + 1, i + 1], -1)]), np.tile(.45 + .75 * t, 2)
def moita(x, y, raio, n, alt, cores, mat, s=0, larg=.03, z=0.): # touceira de capim
    r = np.random.default_rng(s); a = r.uniform(0, 6.28, n); d = np.sqrt(r.random(n)) * raio; pos = np.stack([x + np.cos(a) * d, y + np.sin(a) * d, np.full(n, z)], -1); M = rot(np.zeros(n), r.uniform(.0, .30, n) + d / raio * .35, a + r.uniform(-.5, .5, n)); c = np.array(cores)[r.integers(0, len(cores), n)] * r.uniform(.75, 1.2, (n, 1)); P, T, C = semeia([lamina(1, larg, k) for k in (.2, .45, .7)], pos, M, np.stack([r.uniform(.7, 1.2, n) * alt] * 3, -1), c); return malha('moita', P, T, mat, C)
def arbusto(x, y, z, raio, n, folha, cores, mat, s=0, achata=.8, montes=7, flor=None): # folhas de verdade na casca de alguns montes redondos; as de dentro mais escuras
    r = np.random.default_rng(s); L = []
    for k in range(montes): a = r.uniform(0, 6.28); d = raio * r.uniform(0, .62) if k else 0; L.append((d * math.cos(a), d * math.sin(a), raio * r.uniform(.25, .62), raio * r.uniform(.38, .62)))
    L = np.array(L); q = r.integers(0, montes, n); D = r.normal(size=(n, 3)); D[:, 2] = np.abs(D[:, 2]) * 1.0 - .25; D /= np.linalg.norm(D, axis=1)[:, None]; prof = r.random(n) ** .45; P0 = L[q, :3] + D * L[q, 3:4] * (.50 + .55 * prof)[:, None]; P0[:, 2] *= achata; P0[:, 2] = np.maximum(P0[:, 2], .01); az = np.arctan2(D[:, 0], D[:, 1]) * -1 + r.normal(0, .5, n); incl = np.arcsin(np.clip(D[:, 2], -1, 1)) * .75 + r.normal(0, .35, n); M = rot(incl, r.normal(0, .5, n), az); c = np.array(cores)[r.integers(0, len(cores), n)] * (.38 + .75 * prof * np.clip(.55 + P0[:, 2] / raio, .4, 1.15))[:, None] * r.uniform(.82, 1.18, (n, 1)); A, B, C = semeia([folheto(1, w, .22, k, 3) for w, k in ((.30, .15), (.34, .35), (.26, .5))], P0 + [x, y, z], M, folha * r.uniform(.65, 1.2, n), c); malha('arbusto', A, B, mat, C)
    if flor: # (cor, quantas, tamanho, material)
        cor, m, tam, fm = flor; k = r.choice(np.where((prof > .8) & (D[:, 2] > -.1))[0], m); inflor(P0[k] + [x, y, z] + D[k] * folha * .5, D[k], cor, tam, fm, s)
def inflor(pos, D, cor, tam, fm, s=0): # flor de cinco pétalas virada para fora
    r = np.random.default_rng(s + 77); pet = folheto(1, .42, .22, .30, 4); L = []
    for k in range(5): a = k * 1.2566; c, d = math.cos(a), math.sin(a); L.append(((pet[0] + [0, .10, .10]) @ np.array([[c, d, 0], [-d, c, 0], [0, 0, 1]]), pet[1]))
    P, T = junta(L); n = len(pos); az = np.arctan2(D[:, 0], -D[:, 1]); inc = np.arccos(np.clip(D[:, 2], -1, 1)) * .8; tons = np.tile(pet[2], 5); A, B, C = semeia([(P, T, tons)], pos, rot(inc, np.zeros(n), az), tam * r.uniform(.75, 1.2, n), np.array([lin(cor)] * n) * r.uniform(.85, 1.1, (n, 1))); malha('flor', A, B, fm, C)
def folhona(x, y, z, n, comp, larg, cores, mat, s=0, de=.25, ate=1.15, volta=(0, 6.283)): # touceira de folhas largas que abrem do centro
    r = np.random.default_rng(s); L, C = [], []
    for k in range(n):
        q = (k + .5) / n; P, T, t = folheto(comp * r.uniform(.75, 1.1), larg * r.uniform(.8, 1.15), .22, .45 + .35 * q, 12); g = volta[0] + (volta[1] - volta[0]) * ((k * .618) % 1) + r.uniform(-.15, .15); inc = 1.45 - (de + (ate - de) * q); m = len(P) // 3; nerv = np.ones(len(P)); nerv[m:2 * m] = 1.45; M = rot(np.array([inc]), np.array([r.normal(0, .15)]), np.array([g]))[0]; L.append((P @ M.T + [x, y, z], T)); C.append(np.array(cores[r.integers(0, len(cores))]) * (t * nerv)[:, None] * r.uniform(.8, 1.15))
    P, T = junta(L); return malha('folhona', P, T, mat, np.concatenate(C))
