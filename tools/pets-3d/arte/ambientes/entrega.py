# Leva os ambientes prontos para o jogo: python entrega.py <pasta com praia-pronta.png, neve-pronta.png e outono-pronta.png>
# Grava dados/ambientes/<id>.webp (960 × 640), <id>-baixo.webp (as 192 linhas de chão a mais, que perdem o foco para perto) e a miniatura do botão da demonstração.
import cv2, os, sys, numpy as np
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(A, '..', '..'); os.makedirs(os.path.join(R, 'dados/ambientes'), exist_ok=True)
def grava(f, im, q): ok, b = cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); open(os.path.join(R, f), 'wb').write(b.tobytes()); print(f, len(b) // 1024, 'KB')
for n, i, C in (('praia', 'beach', 0), ('neve', 'snow', 380), ('outono', 'autumn', 390)): # C: onde começa o recorte da miniatura
    im = cv2.imread(os.path.join(sys.argv[1], n + '-pronta.png'))
    if im is None: print('falta', n); continue
    im = cv2.resize(im, (960, 832), interpolation=cv2.INTER_AREA if im.shape[1] >= 960 else cv2.INTER_CUBIC); t = np.clip((np.arange(832) - 640) / 192, 0, 1)[:, None, None]; f = im.astype(np.float32); a, b = (cv2.GaussianBlur(f, (0, 0), s) for s in (1.6, 4.2)); p = lambda x, y: np.clip((t - x) / (y - x), 0, 1); f = f * (1 - p(0, .4)) + a * p(0, .4); f = f * (1 - p(.4, 1)) + b * p(.4, 1); f *= 1 - .10 * t; im = np.clip(f, 0, 255).astype(np.uint8)
    if n == 'outono': f = im.astype(np.float32); c = f @ np.float32([.114, .587, .299]); im = np.clip(c[..., None] + (f - c[..., None]) * .90, 0, 255).astype(np.uint8)   # o vermelho, no tom dos ambientes antigos
    grava(f'dados/ambientes/{i}.webp', im[:640], 86); grava(f'dados/ambientes/{i}-baixo.webp', im[640:], 80); grava(f'demo/miniaturas/{i}.webp', cv2.resize(im[20:520, C:C + 560], (112, 100), interpolation=cv2.INTER_AREA), 82)
