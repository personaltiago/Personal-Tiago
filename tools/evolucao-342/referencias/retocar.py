"""Retoque final das imagens de referência já preparadas (1.12.342). Determinístico.
Corrige: (1) riscado branco e traço sobrando no rótulo "% Gordura" do resumo; (2) traço sobrando depois de "Soma das" na composição;
(3) buraco entre "As" e "dobras" no título do relatório feminino. Uso: python3 retocar.py <pasta com os PNG> <pasta de saída>
Saída: WebP (qualidade 92) no lugar de PNG, para o pacote não crescer 9 MB."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np, sys
from pathlib import Path
src, dst = map(Path, sys.argv[1:3]); dst.mkdir(parents=True, exist_ok=True)
def load(n): return np.array(Image.open(src / (n + '.png')).convert('RGB'))
def erase(im, x0, y0, x1, y1):  # interpolação linear por linha entre as bordas laterais
    l = np.median(im[y0:y1, x0 - 7:x0], axis=1); r = np.median(im[y0:y1, x1:x1 + 7], axis=1)
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    im[y0:y1, x0:x1] = np.rint(l[:, None, :] * (1 - t) + r[:, None, :] * t).astype('uint8')
def save(im, n): Image.fromarray(im).save(dst / (n + '.webp'), 'WEBP', quality=92, method=6)
# 1) resumo: apaga rótulo riscado e traço, redesenha "% Gordura" na mesma posição e peso dos vizinhos ("Massa magra")
r = load('resumo')
erase(r, 498, 448, 712, 488); erase(r, 508, 489, 575, 502)
img = Image.fromarray(r); d = ImageDraw.Draw(img)
fonte = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 23)
d.text((516, 472), '% Gordura', font=fonte, fill=(244, 246, 248), anchor='ls')
save(np.array(img), 'resumo')
# 2) composição: traço depois de "Soma das"
c = load('composicao')
# traço sobrando: preenche por interpolação vertical (à esquerda está a letra "s" de "das")
topo = np.median(c[929:934, 683:722], axis=0); base = np.median(c[950:955, 683:722], axis=0)
for k, yy in enumerate(range(934, 950)):
    t = k / 15; c[yy, 683:722] = np.rint(topo * (1 - t) + base * t).astype('uint8')
save(c, 'composicao')
for n in ['medidas', 'medidas-jp3', 'peso']: save(load(n), n)
# 3) relatório feminino: fecha o buraco entre "As" e "dobras" (desloca a palavra 30 px para a esquerda)
f = load("relatorio-feminino"); y0, y1 = 490, 527
palavra = f[y0:y1, 272:402].copy()
for i in range(229, 272): f[y0:y1, i] = f[y0:y1, 176]
f[y0:y1, 242:372] = palavra
for i in range(372, 402): f[y0:y1, i] = f[y0:y1, 405]
save(f, 'relatorio-feminino')
save(load('botao-feminino'), 'botao-feminino')
