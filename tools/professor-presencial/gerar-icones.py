"""Ícone roxo do app presencial, a partir do ícone oficial (icon-512.png da raiz).
Troca só o verde pela cor pedida com a conta do aplicativo (bloco ap-app-symbol-enforce); prata, preto e brilhos ficam. No verde, o
volume vem do amarelado (vermelho/verde), que a conta do aplicativo perde: aqui ele vira claro/escuro da própria cor.
Uso (da raiz): python3 -I tools/professor-presencial/gerar-icones.py [#a12cff]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = Path(__file__).resolve().parent / 'icones'
COR = sys.argv[1] if len(sys.argv) > 1 else '#a12cff'  # "Roxo + Preto", o roxo padrão do painel de cores


def recolorir(img, cor):
    a = np.array([int(cor[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    M = a.max(); N = a / M
    p = np.asarray(img.convert('RGB')).astype(float) / 255
    r, g, b = p[..., 0], p[..., 1], p[..., 2]
    mx, mn = p.max(-1), p.min(-1); ch = mx - mn
    sat = np.divide(ch, mx, out=np.zeros_like(ch), where=mx > 0)
    verde = ((g >= r) & (g > b) & (ch > .03)) | ((r > g) & (g > b) & ((r - g) < .25 * ch + .02) & (sat > .25))
    s = np.minimum(1, sat / .8)[..., None]
    v = np.minimum(1, mx / .93); hi = np.clip((mx - .93) / .07, 0, 1)
    f = (v * (M * (1 - hi) + hi))[..., None]
    nova = (1 - s + s * N) * f
    tom = np.divide(r, g, out=np.zeros_like(r), where=g > .02)  # 0,45 = verde fundo … 0,95 = verde-limão iluminado
    luz = (np.clip((tom - .62) / .33, -.55, 1) * np.clip((mx - .25) / .5, 0, 1))[..., None] * s
    nova = np.where(luz > 0, nova + (f - nova) * .42 * luz, nova * (1 + .62 * luz))
    out = np.clip(np.where(verde[..., None], nova, p), 0, 1)
    return Image.fromarray(np.round(out * 255).astype('uint8'))


SAIDA.mkdir(exist_ok=True)
roxo = recolorir(Image.open(RAIZ / 'icon-512.png'), COR)
# Adaptável: o emblema inteiro dentro da zona segura (círculo de 80%), centrado pela moldura e com a borda esvaecendo no preto.
L = 372
yy, xx = np.mgrid[0:512, 0:512]
d = np.minimum.reduce([xx, yy, 511 - xx, 511 - yy])
mascara = Image.fromarray((np.clip(d / 14, 0, 1) * 255).astype('uint8')).resize((L, L), Image.LANCZOS)
fundo = Image.new('RGB', (512, 512), (0, 0, 0))
fundo.paste(roxo.resize((L, L), Image.LANCZOS), (round(256 - 265 * L / 512), round(256 - 252 * L / 512)), mascara)
for n in (192, 512):
    roxo.resize((n, n), Image.LANCZOS).save(SAIDA / f'icon-{n}.png', optimize=True)
    fundo.resize((n, n), Image.LANCZOS).save(SAIDA / f'icon-maskable-{n}.png', optimize=True)
