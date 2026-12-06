"""Prepara os fundos do relatório compartilhado (1.12.342, modelo 4:5 enviado pelo Tiago em 06/12/2026 17:50).
Apaga da imagem só o que muda de aluno para aluno (valores, número do protocolo, anel de gordura) e mantém todo o desenho.
Uso: python3 modelo45.py <feminino.png> <masculino.png> <pasta de saída>   (saída: relatorio45-feminino.webp, relatorio45-masculino.webp)"""
import sys, numpy as np, cv2
from pathlib import Path
CFG = {
 'feminino': dict(
  ring=(565, 398.5), r_in=74, r_out=118,
  texto=[(208,385,396,442,'faixa'),(509,358,629,397,'disco'),(840,333,975,380,'faixa'),(846,431,1021,480,'faixa'),(271,547,306,577,'inpaint')],
  folds=[(677,713),(724,759),(769,803),(814,849),(859,893),(902,937),(947,982)], fold_x=(382,507,366,376,509,515),
  girths=[(651,679),(684,711),(716,743),(748,774),(779,805),(810,837),(841,867),(872,898),(902,928),(932,958),(963,989),(994,1020)], gird_x=(922,1030,892,914,1031,1035),
  soma=(1007,1037), soma_x=(394,519,384,392,522,526)),
 'masculino': dict(
  ring=(562, 376.5), r_in=74, r_out=118,
  texto=[(200,362,392,420,'faixa'),(509,338,628,375,'disco'),(856,309,992,358,'faixa'),(860,414,1024,462,'faixa'),(280,527,312,559,'inpaint')],
  folds=[(662,697),(708,743),(753,787),(797,831),(841,874),(884,917),(927,961)], fold_x=(384,505,368,378,507,513),
  girths=[(637,664),(669,695),(700,725),(730,755),(760,785),(790,815),(820,846),(850,876),(881,906),(911,937),(942,967),(972,999)], gird_x=(924,1030,896,918,1033,1038),
  soma=(988,1030), soma_x=(393,514,385,391,517,521)),
}
def faixa(img, ys, xs):
    e0, e1, l0, l1, r0, r1 = xs
    for y in range(ys[0] + 2, ys[1] - 1):
        L = np.median(img[y, l0:l1], axis=0); R = np.median(img[y, r0:r1], axis=0)
        t = np.linspace(0, 1, e1 - e0)[:, None]
        img[y, e0:e1] = np.rint(L * (1 - t) + R * t)
def main(fem, masc, dst):
    dst = Path(dst); dst.mkdir(parents=True, exist_ok=True)
    for nome, src in (('feminino', fem), ('masculino', masc)):
        c = CFG[nome]; img = cv2.imread(str(src)); assert img.shape[:2] == (1402, 1122), img.shape
        mask = np.zeros(img.shape[:2], np.uint8); lum = img.mean(axis=2)
        imgf = img.astype(float)
        disco = np.median(imgf[455:470, 530:600].reshape(-1, 3), axis=0) if nome == 'feminino' else np.median(imgf[433:448, 530:600].reshape(-1, 3), axis=0)
        for x0, y0, x1, y1, modo in c['texto']:
            if modo == 'inpaint':
                m = (lum[y0:y1, x0:x1] > 70).astype(np.uint8)
                mask[y0:y1, x0:x1] = cv2.dilate(m, np.ones((7, 7), np.uint8))
            elif modo == 'disco':
                imgf[y0:y1, x0:x1] = disco
            else:
                for y in range(y0, y1):
                    L = np.median(imgf[y, x0 - 9:x0 - 2], axis=0); R = np.median(imgf[y, x1 + 2:x1 + 9], axis=0)
                    t = np.linspace(0, 1, x1 - x0)[:, None]; imgf[y, x0:x1] = L * (1 - t) + R * t
        img = np.clip(imgf, 0, 255).astype(np.uint8)
        # anel: apaga o círculo inteiro (interpolando o fundo do painel em cada linha) e redesenha só o disco preto com os rótulos
        cx, cy = c['ring']; R = 122
        img = cv2.inpaint(img, mask, 6, cv2.INPAINT_TELEA); imgf = img.astype(float)
        x0, x1 = int(cx - R), int(cx + R)
        rot = (int(cx - 52), int(cy + 4), int(cx + 56), int(cy + 56))   # "gordura corporal"
        rotulo = imgf[rot[1]:rot[3], rot[0]:rot[2]].copy()
        for y in range(int(cy - R), int(cy + R) + 1):
            L = np.median(imgf[y, x0 - 9:x0 - 2], axis=0); Rr = np.median(imgf[y, x1 + 2:x1 + 9], axis=0)
            t = np.linspace(0, 1, x1 - x0)[:, None]; imgf[y, x0:x1] = L * (1 - t) + Rr * t
        S = 4; yy, xx = np.mgrid[0:(2 * R + 2) * S, 0:(2 * R + 2) * S]
        dd = np.hypot((xx + .5) / S - (R + 1) - (cx % 1), (yy + .5) / S - (R + 1) - (cy % 1))
        alfa = (dd <= 79.5).astype(float).reshape(2 * R + 2, S, 2 * R + 2, S).mean(axis=(1, 3))[:, :, None]
        oy, ox = int(cy) - R - 1, int(cx) - R - 1
        reg = imgf[oy:oy + 2 * R + 2, ox:ox + 2 * R + 2]; imgf[oy:oy + 2 * R + 2, ox:ox + 2 * R + 2] = reg * (1 - alfa) + disco * alfa
        imgf[rot[1]:rot[3], rot[0]:rot[2]] = rotulo
        img = imgf
        for ys in c['folds']: faixa(img, ys, c['fold_x'])
        for ys in c['girths']: faixa(img, ys, c['gird_x'])
        faixa(img, c['soma'], c['soma_x'])
        cv2.imwrite(str(dst / ('relatorio45-' + nome + '.webp')), np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
if __name__ == '__main__': main(*sys.argv[1:4])
