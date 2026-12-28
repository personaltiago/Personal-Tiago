# Leva os ambientes prontos para o jogo: python entrega.py <pasta com praia-pronta.png, neve-pronta.png e outono-pronta.png>
# Grava dados/ambientes/<id>.webp (960 × 640), <id>-baixo.webp (as 192 linhas de chão a mais, que perdem o foco para perto) e <id>-espera.webp (72 × 48, o que o cartão
# mostra enquanto a ilustração não abre, como nos outros seis). Sem a pasta, refaz só as de espera, a partir das ilustrações já entregues. Depois: node demo/miniaturas.cjs
# Compressão: cwebp (pacote webp, 1.3.2), com o ajuste de cada imagem. Regra: na nota SSIMULACRA2, contra a imagem sem compressão, nenhuma fica abaixo de 70,9, a da primeira Praia que foi para a demonstração.
#   O ajuste (-sns, -f) foi escolhido pelo pedaço que mais perde: as folhas do coqueiro e os pinheiros. O que dá o menor arquivo na nota geral borra a cor justo ali.
#   Na mesma nota, suavizar ou reduzir antes de comprimir saiu pior. No celular o grão da areia e da neve é desenhado pelo motor, por cima, então não se perde.
import cv2, os, subprocess, sys, tempfile, numpy as np
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(A, '..', '..'); os.makedirs(os.path.join(R, 'dados/ambientes'), exist_ok=True)
def grava(f, im, ajuste):
    with tempfile.TemporaryDirectory() as d: p = os.path.join(d, 'a.png'); cv2.imwrite(p, im); subprocess.run(['cwebp', '-quiet', '-m', '6', '-pass', '10', '-sharp_yuv', *ajuste.split(), p, '-o', os.path.join(R, f)], check=True)
    print(f, os.path.getsize(os.path.join(R, f)), 'bytes')
for n, i, ajuste in (('praia', 'beach', '-q 78.5 -sns 50 -f 10'), ('neve', 'snow', '-q 76 -sns 80 -af'), ('outono', 'autumn', '-q 72.6 -sns 40 -f 12')):
    espera = lambda: grava(f'dados/ambientes/{i}-espera.webp', cv2.resize(cv2.imread(os.path.join(R, f'dados/ambientes/{i}.webp')), (72, 48), interpolation=cv2.INTER_AREA), '-q 55')
    if len(sys.argv) < 2: espera(); continue
    im = cv2.imread(os.path.join(sys.argv[1], n + '-pronta.png'))
    if im is None: print('falta', n); continue
    im = cv2.resize(im, (960, 832), interpolation=cv2.INTER_AREA if im.shape[1] >= 960 else cv2.INTER_CUBIC); t = np.clip((np.arange(832) - 640) / 192, 0, 1)[:, None, None]; f = im.astype(np.float32); a, b = (cv2.GaussianBlur(f, (0, 0), s) for s in (1.6, 4.2)); p = lambda x, y: np.clip((t - x) / (y - x), 0, 1); f = f * (1 - p(0, .4)) + a * p(0, .4); f = f * (1 - p(.4, 1)) + b * p(.4, 1); f *= 1 - .10 * t; im = np.clip(f, 0, 255).astype(np.uint8)
    if n == 'outono': f = im.astype(np.float32); c = f @ np.float32([.114, .587, .299]); im = np.clip(c[..., None] + (f - c[..., None]) * .90, 0, 255).astype(np.uint8)   # o vermelho, no tom dos ambientes antigos
    grava(f'dados/ambientes/{i}.webp', im[:640], ajuste); grava(f'dados/ambientes/{i}-baixo.webp', im[640:], ajuste); espera()
