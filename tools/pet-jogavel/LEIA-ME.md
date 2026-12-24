# Pet jogável

Botão **Brincar** no cartão do pet (aluno e professor): o pet anda pelo cenário, come, busca a bola e veste roupas compradas com as moedas dos treinos.
Pacote 1.12.412/518, gerado por `tools/gerar-412.cjs`. Pedido do Tiago em 23/12/2026.

## Como funciona

- **As ilustrações do aplicativo não mudam.** O jogo recorta cada uma em peças (corpo, quatro patas, cauda, pálpebras), monta um boneco articulado e o desenha em WebGL. Cada ilustração tem o próprio esqueleto: 3 bichos × 3 fases × as pelagens = 48.
- **Roupa:** acessórios são renders 3D encaixados na cabeça, no focinho ou no pescoço. Camiseta e moletom são pintados sobre o próprio pelo, com dobra, gola e sombra, na cor do aplicativo. A mesma roupa sai em duas camadas transparentes (corpo e cabeça) para o cartão da tela inicial.
- **Moedas, compras e roupa vestida** continuam no dado do pet que já existia, pelas regras de `ap-student-mascot-model`. O jogo não tem regra de dinheiro própria.
- **Fome e alegria** ficam só no aparelho e não punem: caem devagar, têm piso, e o pet não adoece nem perde nada por descanso.
- O filhote de capivara é desenhado sentado. Para andar, ele usa o corpo do adolescente, menor e com a cabeça maior.

## Pastas

| Pasta | O que tem |
|---|---|
| `app/` | O que entra no aplicativo: `ap-pet-jogo.js` (bloco novo de `index.html`), `aplica.cjs` (as mudanças nos blocos que já existem), `modelo.cjs` (itens e preços), `empacota.cjs` (junta e comprime o motor) |
| `motor/` | O jogo: `motor` e `marcha` (boneco e movimento), `gl` (desenho), `vestir` e `costura` (roupa), `objetos` (comida e bolas), `camada` (roupa do cartão), `cena` (comportamento), `tela` (botões e gavetas). `esqueleto.js` só é usado por `arte/gera-rigs.cjs` |
| `dados/` | `rigs.json` (esqueletos), `figuras.json` (renders em WebP) e `pet-jogo-runtime.b85` (motor e dados comprimidos, como vão para `cadastro.html`) |
| `arte/` | Programas que geram `dados/`: Blender para comidas e acessórios, Python para o encaixe das pelagens |
| `prova/` | Bancada: abrir o aplicativo real com dados fictícios, folhas de cenas, prova do recorte e das regras da loja |
| `previa/` | Página solta para experimentar o jogo fora do aplicativo |

## Mudanças comuns

- **Preço, nome ou texto de um item:** `app/modelo.cjs`. Os itens que já existiam na loja (tigela, fruta, faixa, camiseta, moletom) são trocados no mesmo arquivo.
- **Quanto a comida enche, ou a preferida de cada bicho:** `COMIDAS` em `motor/objetos.js`.
- **Acessório novo:** desenhar em `arte/acessorios.py`, juntar com `arte/embala.py`, dizer onde prende em `PECA` (`motor/vestir.js`) e pôr o item em `app/modelo.cjs`.
- **Encaixe de um acessório num bicho:** os números `aj` de `PECA`. Conferir com `node prova/cena.cjs saida.png 8 --todas '{"usa":{"head":"cap"},"recorte":"pet"}'`.

Depois de mexer em `motor/` ou `dados/*.json`: `node tools/pet-jogavel/app/empacota.cjs`. O gerador recusa se o arquivo comprimido não corresponder às fontes.

## Refazer a arte

Só é preciso para mudar a arte. Os arquivos temporários ficam em `arte/tmp/`, fora do git.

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

## Testes

```
node tools/pet-jogavel/prova/testa-modelo.cjs           # regras da loja, dado antigo e volta à versão anterior
node tools/pet-jogavel/prova/recorte.cjs                # peças montadas = ilustração (reprova acima de 1%)
node equipe/testes/navegador/pet-jogavel-412/pet-jogavel-chrome.cjs <pacote>
xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 equipe/testes/navegador/pet-jogavel-412/pet-jogavel-webkit.py <pacote>
```

Os testes de navegador precisam do Playwright (`export NODE_PATH=$(npm root -g)`) ou do WebKitGTK. Usam placa de vídeo simulada: não medem a fluidez nem substituem o celular.
