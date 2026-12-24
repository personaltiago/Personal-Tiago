# Pet jogável

Botão **Brincar** no cartão do pet (aluno e professor): o pet anda pelo cenário, come, busca a bola e veste roupas compradas com as moedas dos treinos.

| Versão | Estado | Pet |
|---|---|---|
| 1.12.412/518, `tools/gerar-412.cjs` | assinada em 23/12/2026 | 2D: a ilustração recortada em peças |
| 1.12.413/519, `tools/gerar-413.cjs` | montada em 24/12/2026 para o Tiago revisar | **3D**: corpo próprio, com todos os ângulos |

O motor 2D do 1.12.412 está no próprio pacote assinado; esta pasta tem o 3D. No aplicativo ele ocupa três blocos:

| Bloco | Página | O que é |
|---|---|---|
| `ap-pet-jogo` | `index.html` | botão Brincar, abrir e fechar, guardar (`app/ap-pet-jogo.js`) |
| `ap-pet-jogo-runtime` | `cadastro.html` | motor comprimido, inerte até alguém brincar |
| `ap-pet-corpos` | `cadastro.html` | os nove corpos, um por linha; só o que vai entrar em cena é aberto |

**Mudou algo em `motor/` ou `dados/`? Rode `node app/empacota.cjs` antes de gerar o pacote.**

## Por que 3D

O Tiago apontou movimentos estranhos no 1.12.412. Medido em `prova/passeio.cjs`, cerca de quatro minutos simulados por corpo:

| | 2D (1.12.412) | 3D |
|---|---|---|
| Corpo apontando para onde anda (erro médio) | 64° | 0,2 a 0,5° |
| Cabeça ao pular | muda até 12,4 pontos percentuais de altura | 0 |
| Cabeça ao virar | fica 26% mais estreita | 0 |
| Pernas ao correr | esticam até 98% | 0 |
| Caminho andado para o fundo com o desenho virado para quem olha | 45% | 0 (mostra as costas) |
| Pata que escorrega no chão, por quadro | não medido | até 0,65 px |

A causa era uma só: existia **um** desenho por bicho, meio de lado, com o rosto de frente. Virar, correr e pular eram esticar esse desenho. Não havia ajuste que resolvesse.

## Como funciona

- **Corpo:** nove corpos (3 bichos × 3 fases) esculpidos em Python a partir das medidas das ilustrações. **A cabeça é a unidade de medida** do corpo inteiro (`s` na ficha).
- **Movimento (`motor/mexe.js`): só gira juntas.** Nenhum osso muda de comprimento, então cabeça, pernas e tronco não têm como deformar. A pata apoiada fica cravada no chão e o corpo avança sobre ela. O corpo só abaixa até onde a perna dobra.
- **Rumo:** o pet anda para onde aponta e vira em arco, com passos. Não existe mais imagem espelhada.
- **Pelagem:** 48 combinações pintadas por regra na placa de vídeo, uma vez, ao abrir. Pelo em 5 camadas, com mechas finas no peito, cabeça, nuca, cauda e orelhas.
- **Roupa:** cada peça é construída sobre o contorno do próprio bicho, então assenta nos nove corpos e aparece certa por trás e por cima.
- **As ilustrações do aplicativo não mudam.** O cartão da tela inicial continua com elas; a roupa entra nele por duas camadas transparentes (`camada`, `vestir`, `costura` e `motor`, com os esqueletos de `rigs.json`).
- **Moedas, compras e roupa vestida** continuam no dado do pet que já existia, pelas regras de `ap-student-mascot-model`.
- **Fome e alegria** ficam só no aparelho e não punem: caem devagar, têm piso, e o pet não adoece nem perde nada por descanso.
- **Tamanho:** o pacote tem de ficar abaixo de 24 MiB (o gerador confere). Um bicho novo completo pesa cerca de 2,8 MB, 2,3 de ilustrações e 0,5 de corpo 3D, e não cabe na folga atual de 1,21 MB.
- **Peso:** 67 a 77 mil triângulos e 20 chamadas por quadro sem roupa; com uma peça em cada lugar do corpo, 84 a 93 mil e 25. Se o aparelho não acompanha, o jogo tira camadas do pelo e depois baixa a resolução.

## Pastas

| Pasta | O que tem |
|---|---|
| `app/` | O que entra no aplicativo: `ap-pet-jogo.js` (bloco de `index.html`), `empacota.cjs` (junta e comprime o motor e os corpos), `aplica.cjs` (põe os três blocos na referência). `412/`: o que o 1.12.412 mudou na loja e no cartão; só `tools/gerar-412.cjs` usa |
| `motor/` | 3D: `corpo` (malha, pelo, olhos, luz), `pintores` e `caras` (pelagens e olhos), `mexe` (movimento), `traje` (roupa), `bicho` (junta tudo). Cena: `gl`, `objetos` (comida e bolas), `cena` (comportamento), `tela` (botões e gavetas). Cartão: `camada`, `vestir`, `costura`, `motor`. `esqueleto` só é usado por `arte/gera-rigs.cjs` |
| `dados/` | `corpos/` (nove malhas), `figuras.json` (renders em WebP), `rigs.json` (esqueletos do cartão) e, prontos para `cadastro.html`, `pet-jogo-runtime.b85` (motor) e `pet-corpos.b85` (corpos) |
| `arte/` | Programas que geram `dados/`: `corpos/` esculpe os bichos; Blender para comidas e acessórios; Python para o encaixe das pelagens |
| `prova/` | Bancada de fotos, medidas e regras da loja |
| `previa/` | Página solta para experimentar o jogo fora do aplicativo |

## Mudanças comuns

- **Preço, nome ou texto de um item:** bloco `ap-student-mascot-model` de `index.html`, que já está na referência. Mude com uma correção por área ou no gerador do próximo pacote.
- **Quanto a comida enche, ou a preferida de cada bicho:** `COMIDAS` em `motor/objetos.js`.
- **Postura de comer, sentar ou deitar:** `POSE` em `motor/mexe.js`. Passada, abano e pulo por espécie: `JEITO`.
- **Encaixe de uma roupa num bicho:** os números de `AJ` em `motor/traje.js`.
- **Cor de uma pelagem:** `motor/caras.js`. Manchas: `motor/pintores.js`.
- **Proporção de um corpo:** a ficha dele em `arte/corpos/fichas.py`, e depois `python arte/corpos/fichas.py wolf/teen` (sem nome, refaz os nove; usa numpy, scipy, scikit-image, pyfqmr e xatlas).

## Bancada

```
node prova/passeio.cjs 60                    # nove corpos passeando: cabeça, pernas, rumo e escorregão; reprova se deformar
node prova/corpo3d/mede.cjs                  # juntas, ossos e patas, sem navegador
node prova/roteiro.cjs saida.png '[...]'     # tira de quadros de uma cena, com tempo simulado
node prova/corpo3d/poses.cjs saida.png '{}'  # um bicho em qualquer pose e ângulo
node prova/cena.cjs saida.png 8 --todas '{"recorte":"pet"}'       # as 48 combinações
node previa/monta.cjs && node prova/previa.cjs pasta claro        # a prévia com toque de verdade: claro, escuro, roupa, deitado, queda
node prova/testa-modelo.cjs                  # regras da loja, dado antigo e volta à versão anterior
node prova/recorte.cjs                       # peças do cartão = ilustração (reprova acima de 1%)
```

Dentro do aplicativo de verdade, com o pacote pronto (aluno, professor, 3D e o que já existia no 1.12.412):

```
node equipe/testes/navegador/pet-3d-413/pet-3d-chrome.cjs <pacote.agenda.json>
node equipe/testes/navegador/pet-jogavel-412/pet-jogavel-chrome.cjs <pacote.agenda.json>
xvfb-run -a /usr/bin/python3 equipe/testes/navegador/pet-jogavel-412/pet-jogavel-webkit.py <pacote.agenda.json>
```

`node prova/paginas.cjs <pasta>` monta as páginas com o que está nesta pasta, sem gerar pacote: `PAGINAS=<pasta>` nos dois testes do Chrome.

Precisam do Playwright (`export NODE_PATH=$(npm root -g)`). Usam placa de vídeo simulada: não medem a fluidez nem substituem o celular.

## Refazer comidas, acessórios e esqueletos do cartão

Os arquivos temporários ficam em `arte/tmp/`, fora do git.

```
node arte/extrai.cjs                                    # tira as ilustrações do pacote de referência
python arte/comidas.py racao,bowl,fish,meat,melon,fruit:2-1-0,vazia:0 448 64      # Blender (pip install bpy): peças, tamanho e amostras
python arte/acessorios.py faixa,bone,gorro,coroa,oculos f,c,p 448 64              # vistas: f gato e lobo, c capivara jovem, p capivara adulta
python arte/acessorios.py bandana,gravata,medalha f,p 448 64 && python arte/acessorios.py laco f 384 64
python arte/embala.py && python arte/icones_roupa.py    # dados/figuras.json (pillow, numpy, scipy)
python arte/alinha.py && python arte/registra.py        # leva o esqueleto da pelagem original para as outras (SimpleITK)
python arte/cabeca3d.py                                 # direção da cabeça, para encaixar chapéu e óculos
node arte/gera-rigs.cjs                                 # dados/rigs.json
```

`embala.py` lê todos os renders de `arte/tmp/render`: gere todos antes, ou os que faltarem somem de `figuras.json`.
