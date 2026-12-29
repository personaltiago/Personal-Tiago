# O que cada som do motor parece, para quem nunca o ouviu: classificador YAMNet, treinado em gravações reais (521 tipos de som).
#   python3 prova/som.py yamnet.tflite        (pip install ai-edge-litert numpy scipy; o modelo está em
#   storage.googleapis.com/download.tensorflow.org/models/tflite/task_library/audio_classification/android/lite-model_yamnet_classification_tflite_1.tflite)
# Cada som é ouvido com três sortes, inteiro e sem os graves, como num alto-falante de celular. Foi com esta nota que os números das tabelas de motor/som.js foram procurados.
# Não substitui o ouvido de gente. O modelo não conhece capivara: dela, só se exige que pareça bicho.
import sys, os, json, struct, subprocess, zipfile, numpy as np
from scipy.signal import resample_poly, butter, sosfilt
from ai_edge_litert.interpreter import Interpreter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); z = zipfile.ZipFile(sys.argv[1]); C = z.read(z.namelist()[0]).decode().split('\n')
I = Interpreter(sys.argv[1]); I.allocate_tensors(); E, S = I.get_input_details()[0], I.get_output_details()[0]; W = int(np.prod(E['shape'])); CEL = butter(2, 380, 'high', fs=16000, output='sos')
JS = "const A=require(process.argv[1]);for(const[f,...a]of JSON.parse(process.argv[2]))for(const s of[90017,180034,270051]){const x=A[f](...a,A.semente(s)),b=Buffer.alloc(4);b.writeUInt32LE(x.length);process.stdout.write(Buffer.concat([b,Buffer.from(x.buffer)]))}"
def ouve(x):
    r = []
    for y in (x, sosfilt(CEL, x)):
        y = y / (np.abs(y).max() + 1e-9) * .5; y = np.pad(y, (0, max(0, W - len(y)))); o = []
        for i in range(0, len(y) - W + 1, W // 2): I.set_tensor(E['index'], y[i:i + W].astype(np.float32).reshape(E['shape'])); I.invoke(); o.append(I.get_tensor(S['index']).ravel())
        r.append(np.mean(o, 0))
    return np.mean(r, 0)
ESPERA = [(['canto', c], 'Bird', .4) for c in ('canta', 'pia', 'trina')] + [(['canto', 'coruja'], 'Owl', .3)] + [(['voz', 'wolf', 'adult', h], 'Crunch', .15) for h in ('come', 'come2')]
for f in ('baby', 'teen', 'adult'): ESPERA += [(['voz', 'kitten', f, 'carinho'], 'Purr', .4), (['voz', 'kitten', f, 'bravo'], 'Cat', .2), (['voz', 'wolf', f, 'carinho'], 'Dog', .4), (['voz', 'wolf', f, 'carinho2'], 'Dog', .4), (['voz', 'wolf', f, 'bravo'], 'Growling', .35), (['voz', 'capybara', f, 'carinho'], 'Animal', .4), (['voz', 'capybara', f, 'carinho2'], 'Animal', .4), (['voz', 'capybara', f, 'bravo'], 'Animal', .4), (['voz', 'capybara', f, 'bravo2'], 'Animal', .4), (['voz', 'capybara', f, 'bravo3'], 'Snort', .2)]
d = subprocess.run(['node', '-e', JS, os.path.join(R, 'motor/som.js'), json.dumps([e[0] for e in ESPERA])], capture_output=True, check=True).stdout; p = falhas = 0
for q, classe, piso in ESPERA:
    v = []
    for _ in range(3): n = struct.unpack_from('<I', d, p)[0]; x = np.frombuffer(d, np.float32, n, p + 4).astype(np.float64); p += 4 + 4 * n; assert np.isfinite(x).all() and np.abs(x).max() < 1; v.append(ouve(resample_poly(x, 2, 3)))
    m = np.mean(v, 0); certo = m[C.index(classe)] >= piso; falhas += not certo; print('  certo  ' if certo else '  FALHOU ', ' '.join(q).ljust(28), f'{classe} {m[C.index(classe)]:.2f}'.ljust(22), 'ouve:', ', '.join(f'{C[i]} {m[i]:.2f}' for i in np.argsort(-m)[:3]))
print(len(ESPERA) - falhas, 'certas,', falhas, 'falhas'); sys.exit(1 if falhas else 0)
