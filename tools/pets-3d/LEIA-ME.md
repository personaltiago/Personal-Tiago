# Pets 3D, segunda geração

Demonstração independente: capivara, lobo e gato com corpo 3D, câmera livre e comportamento próprio. **Não está no aplicativo.** O jogo atual continua em `tools/pet-jogavel/`, sem alteração.

| Pasta | O que tem |
|---|---|
| `arte/` | Escultura e montagem dos corpos (Python). `fichas.py` guarda as medidas de cada bicho; `bicho.py`, a forma; `gomos.py`, as mechas de pelo; `monta.py`, a malha e o arquivo final; `molde.cjs` exporta o molde para o Blender. |
| `dados/corpos/` | Corpos prontos: um `.json` (cabeçalho) e um `.bin` por bicho e fase. |
| `motor/` | `corpo.js` desenha, `pintores.js` pinta a pelagem, `caras.js` cuida dos olhos e cores, `mexe.js` move os ossos, `alma.js` decide o que o pet faz (16 estados), `palco.js` junta câmera, toque, bola, qualidade e memória, `glb.js` lê modelos do Blender. |
| `demo/` | `pagina.html` é a fonte; `monta.cjs` gera `pets-3d.html`, um arquivo só, que abre sem internet. |
| `prova/` | Testes e gravação do vídeo. |

## Refazer
```
python arte/fichas.py capybara/adult      # também wolf/adult e kitten/teen; precisa de numpy, scipy, scikit-image, pyfqmr e xatlas
node demo/monta.cjs                       # gera demo/pets-3d.html
```

## Testar (depois do `monta.cjs`)
```
node prova/demo.cjs gestos 3 lobo         # partes: gestos, vida, quedas, telas; o pet é opcional
node prova/alma.cjs 10 1                  # comportamento: 10 minutos simulados, sorteio 1
node prova/mede.cjs                       # articulações, tamanho dos ossos e pata que escorrega
xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 prova/webkit.py 3
```

## Trazer um modelo do Blender
1. `node arte/molde.cjs capybara_adult capivara.glb` cria o molde: malha, 26 ossos com nome, pesos, materiais e textura.
2. No Blender, esculpir e pintar em cima dele. **Manter os nomes dos ossos** e os dos materiais: `pelo`, `gomo` (mecha solta), `brilho` (nariz e garras), `lingua`, `dente`, `bigode`, `olho` (área lisa onde o motor desenha o olho).
3. Exportar GLB (glTF 2.0) com pesos, normais e UV, sem Draco nem Meshopt. Até 65.535 vértices.
4. No `palco.js`, passar o arquivo em `dados[pet].glb` e carregar `motor/glb.js`. A animação, a sombra e a oclusão são as mesmas.
5. Conferir: `node prova/glb.cjs saida.png capivara=capivara.glb`. `prova/blender.py` faz a ida e volta pelo Blender (`bpy`).
