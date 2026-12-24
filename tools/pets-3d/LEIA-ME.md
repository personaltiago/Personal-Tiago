# Pets 3D, segunda geração

Demonstração independente: capivara, lobo e gato com corpo 3D e comportamento próprio, nos seis ambientes do aplicativo ou num estúdio com câmera livre. O dedo segura e joga a bola; o pet busca com a boca e traz. **Não está no aplicativo.** O jogo atual continua em `tools/pet-jogavel/`, sem alteração.

| Pasta | O que tem |
|---|---|
| `arte/` | Escultura e montagem dos corpos (Python). `fichas.py` guarda as medidas de cada bicho; `bicho.py`, a forma; `gomos.py`, as mechas de pelo; `monta.py`, a malha e o arquivo final; `molde.cjs` exporta o molde para o Blender. |
| `dados/corpos/` | Corpos prontos: um `.json` (cabeçalho) e um `.bin` por bicho e fase. |
| `motor/` | `corpo.js` desenha, `pintores.js` pinta a pelagem, `caras.js` cuida dos olhos e cores, `mexe.js` move os ossos, `alma.js` decide o que o pet faz (16 estados), `lugar.js` tem as medidas e a luz de cada ambiente, `bola.js` a física da bola, `palco.js` junta câmera, toque, bola, qualidade e memória, `glb.js` lê modelos do Blender. |
| `demo/` | `pagina.html` é a fonte; `monta.cjs` gera `pets-3d.html`, um arquivo só, que abre sem internet. As ilustrações dos ambientes são lidas do pacote do aplicativo na hora de montar, byte por byte; `miniaturas/` guarda só os botões. |
| `prova/` | Testes e gravação do vídeo. |

## Refazer
```
python arte/fichas.py capybara/adult      # também wolf/adult e kitten/teen; precisa de numpy, scipy, scikit-image, pyfqmr e xatlas
node demo/monta.cjs                       # gera demo/pets-3d.html
```

## Testar (depois do `monta.cjs`)
```
node prova/demo.cjs gestos 3 lobo         # partes: gestos, vida, bola, casas, quedas, telas; o pet é opcional
node prova/alma.cjs 10 1                  # comportamento: 10 minutos simulados, sorteio 1; patas quietas quando parado
node prova/bola.cjs 40 1 60               # 40 arremessos por ambiente, sorteio 1, a 60 quadros por segundo
node prova/mede.cjs                       # articulações, tamanho dos ossos e pata que escorrega
xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 prova/webkit.py 3
```

Vídeo: `node prova/video.cjs lobo home-lake pasta/` grava uma jogada inteira quadro a quadro; o tempo do vídeo é o do pet, não o da máquina.

## Ambientes
A arte não é alterada: quem se ajusta é a câmera. `lugar.js` refaz a conta de tamanho do jogo atual (menor no fundo, maior na frente) com uma câmera de verdade, para o chão 3D cair em cima do chão pintado. O pet anda só na área de grama já definida no jogo e para antes de a cabeça passar da borda da ilustração. A sombra do corpo usa a direção do sol de cada pintura.

## Trazer um modelo do Blender
1. `node arte/molde.cjs capybara_adult capivara.glb` cria o molde: malha, 26 ossos com nome, pesos, materiais e textura.
2. No Blender, esculpir e pintar em cima dele. **Manter os nomes dos ossos** e os dos materiais: `pelo`, `gomo` (mecha solta), `brilho` (nariz e garras), `lingua`, `dente`, `bigode`, `olho` (área lisa onde o motor desenha o olho).
3. Exportar GLB (glTF 2.0) com pesos, normais e UV, sem Draco nem Meshopt. Até 65.535 vértices.
4. No `palco.js`, passar o arquivo em `dados[pet].glb` e carregar `motor/glb.js`. A animação, a sombra e a oclusão são as mesmas.
5. Conferir: `node prova/glb.cjs saida.png capivara=capivara.glb`. `prova/blender.py` faz a ida e volta pelo Blender (`bpy`).
