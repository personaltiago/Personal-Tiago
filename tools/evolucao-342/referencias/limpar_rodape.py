"""Limpa o rodapé das imagens do relatório compartilhado (1.12.342): o botão "Compartilhar" desenhado na referência não vai na
imagem enviada. O que sobrava era um retângulo escuro com brilho nas laterais. Preenche cada coluna por interpolação vertical entre a
linha logo acima e a linha logo abaixo do retângulo. Rodar depois do retocar.py (masculino: tools/evolucao-342/relatorio-masculino.webp; feminino: referencias/relatorio-feminino.webp). Determinístico. Uso: python3 limpar_rodape.py <pasta dos relatorio-*.webp de entrada> <saída>"""
from PIL import Image, ImageFilter
import numpy as np, sys
from pathlib import Path
src, dst = map(Path, sys.argv[1:3]); dst.mkdir(parents=True, exist_ok=True)
JANELAS = {'masculino': (1302, 1448), 'feminino': (1318, 1468)}
rng = np.random.default_rng(342)
for nome, (ya, yb) in JANELAS.items():
    im = np.array(Image.open(src / ('relatorio-' + nome + '.webp')).convert('RGB')).astype(float)
    topo = im[ya - 3:ya].mean(axis=0); base = im[yb:yb + 3].mean(axis=0)
    t = np.linspace(0, 1, yb - ya)[:, None, None]
    # curva suave (smoothstep) para não marcar linha reta
    t = t * t * (3 - 2 * t)
    novo = topo[None] * (1 - t) + base[None] * t + rng.normal(0, 0.7, (yb - ya, im.shape[1], 1))
    im[ya:yb] = np.clip(np.rint(novo), 0, 255)
    # as laterais do brilho do botão tinham borda vertical dura: desfoca só na horizontal, com transição suave nas bordas da janela
    faixa = Image.fromarray(im[ya - 12:yb + 12].astype('uint8'))
    larg = faixa.width; pad = 120
    esp = Image.fromarray(np.pad(np.array(faixa), ((0, 0), (pad, pad), (0, 0)), mode='edge')).filter(ImageFilter.GaussianBlur(28))
    borrada = np.array(esp)[:, pad:pad + larg].astype(float)
    h = yb - ya + 24; w = np.ones(h)
    w[:12] = np.linspace(0, 1, 12); w[-12:] = np.linspace(1, 0, 12)
    orig = im[ya - 12:yb + 12].copy()
    im[ya - 12:yb + 12] = np.clip(np.rint(orig * (1 - w[:, None, None]) + borrada * w[:, None, None]), 0, 255)
    Image.fromarray(im.astype('uint8')).save(dst / ('relatorio-' + nome + '.webp'), 'WEBP', quality=92, method=6)
