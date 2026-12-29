# Pets 3D

O pet da tela de brincar em 3D: capivara, lobo e gato, cada um com corpo próprio como filhote, adolescente e adulto, em 16 pelagens. Ele anda, come, veste as roupas da loja, busca a bola e recebe carinho nos nove ambientes do aplicativo: os seis que já existiam e, da 1.12.418 em diante, Praia, Bosque de outono e Pinheiros na neve. É a tela de brincar da 1.12.413 em diante; o pacote atual sai de `tools/gerar-419.cjs`. O jogo da 1.12.412 continua inteiro em `tools/pet-jogavel/`; a camada de roupa do cartão da tela inicial partiu do código dele e agora mora em `cartao/`.

| Pasta | O que tem |
|---|---|
| `arte/` | Escultura e montagem dos corpos (Python). `fichas.py` guarda as medidas de cada bicho e fase; `bicho.py`, a forma; `gomos.py`, as mechas de pelo; `monta.py`, a malha e o arquivo final; `molde.cjs` exporta o molde para o Blender. |
| `arte/ambientes/` | Praia, Neve e Outono, modelados e renderizados aqui (Blender por Python, sem imagem de fora). `base.py` tem a câmera, a luz e os materiais; um arquivo por lugar; `entrega.py` recorta para o jogo e comprime, com um piso de qualidade medido, e faz a imagem de espera (72 × 48) de cada um. |
| `cartao/` | A roupa sobre a ilustração do cartão da tela inicial: `vestir`, `costura` e `camada` vêm da 1.12.412 (para o que já existia, o mesmo resultado), `novas` tem regata, capa e meias, e `tinta` troca a cor do pano. |
| `dados/` | `corpos/`: nove corpos prontos, um `.json` (cabeçalho) e um `.bin` por bicho e fase. `vitrine.json`: figuras das comidas e brinquedos na loja, fotografadas do próprio 3D. `casinhas.json`: luz e sombra prontas das cinco casinhas. `cenarios.json`: gramado a mais de cada ambiente e o canto do Quintal sem a casinha pintada. `roupas.json`: recortes das roupas novas do cartão. `*.b85`: o que vai para o aplicativo, já comprimido: o motor (`pet-jogo-runtime`), os nove corpos (`pet-corpos`) e as nove ilustrações (`pet-casas`). |
| `motor/` | `corpo` desenha, `pintores` pinta a pelagem, `caras` cuida dos olhos e cores, `mexe` move os ossos, `luz` faz sol e sombra, `lugar` tem as medidas e a luz de cada ambiente, `traje` veste, `comida` e `brinquedo` modelam os itens, `prato` e `bola` são a física, `casinha` modela as cinco casinhas, `abajur` é o abajur do canto da tela, `alma` decide o que o pet faz, `palco` junta câmera, toque, qualidade e memória, `som` é a voz do pet e os pássaros, `tela` é a interface (gavetas, moedas, cuidados, provador). `glb` lê modelos do Blender e não vai no aplicativo. |
| `app/` | `ap-pet-jogo.js` liga o jogo ao aplicativo; `modelo.cjs` põe na lista do pet as roupas, as casinhas, as cores e os três lugares novos (nome, frase e preço em `LUGARES`); `casas.cjs` junta as ilustrações dos lugares e as imagens de espera e ajusta o cartão; `empacota.cjs` comprime motor, corpos e ilustrações; `aplica.cjs` troca os blocos nas páginas; `paginas.cjs` gera as páginas para testar; `vitrine.cjs` fotografa as figuras da loja. |
| `demo/` | Demonstração sem o aplicativo: `pagina.html` é a fonte e `monta.cjs` gera `pets-3d.html`, um arquivo só, que funciona sem internet. Ilustrações dos ambientes, loja e preços são lidos do pacote de referência na hora de montar. |
| `prova/` | Testes, fotos e vídeo. |

## Refazer
```
python arte/fichas.py capybara/adult      # um corpo; precisa de numpy, scipy, scikit-image, pyfqmr e xatlas
node app/vitrine.cjs                      # figuras das comidas e brinquedos (--conferir só compara)
python3 arte/cenarios.py <pasta das ilustrações> # gramado a mais e Quintal sem a casinha pintada; só se mudar uma ilustração (pede numpy, OpenCV e Pillow)
python3.13 arte/ambientes/praia.py <pasta>/praia.png [rascunho]   # também neve.py e outono.py; pede bpy 5.3 e OpenCV; uns 4 minutos cada em 4 núcleos
python3 arte/ambientes/entrega.py <pasta> # dados/ambientes/*.webp, com as imagens de espera; pede o cwebp (pacote webp)
node demo/miniaturas.cjs                  # os botões de ambiente da demonstração, recortados das ilustrações
node arte/casinhas.cjs                    # luz e sombra das casinhas; só se mudar a forma de uma delas (motor/casinha.js)
node app/empacota.cjs                     # os três .b85 do aplicativo; pede o Python com zopfli
node demo/monta.cjs                       # demo/pets-3d.html
node ../gerar-419.cjs                     # o pacote (--conferir prova que o arquivo é o gerado). Recusa passar de 24 MiB, o limite de quem assina e da tela “Publicar para os alunos”; na 1.12.419 sobraram 66 mil bytes
```
Mudou qualquer coisa em `motor/` ou `dados/corpos/`: rode `empacota.cjs` e `gerar-419.cjs`. Os dois recusam um `.b85` que não corresponda às fontes.

## Testar
Sem navegador, em tempo simulado:
```
node prova/alma.cjs 10 1 [corpo]          # comportamento: 10 minutos, sorteio 1; patas, borda do gramado, chamado, celular girado
node prova/toques.cjs [bicho]            # batendo e afagando sem parar, em cinco ritmos e em pé, sentado, deitado, andando, comendo e com a bola: reage a todo toque e volta ao que fazia
node prova/chamados.cjs [corpo] 1 3       # abajur, setinha e círculo: 28 situações × 7 lugares, o que acontece no meio, e 3 minutos ao acaso por lugar
node prova/mesa.cjs 8 1 60 [corpo]        # comida: 8 pratos por ambiente, sorteio 1, 60 quadros por segundo
node prova/bola.cjs 40 1 60 [corpo] [ball|basket|beach|yarn]   # metade dos arremessos sai de fora do gramado: ela volta em curva, sem mudar de lugar de um passo para o outro
node prova/beira.cjs [corpo] 5            # bola parada em todo o gramado, nas beiras e nos cantos, com o celular em pé e deitado
node prova/quina.cjs [corpo] 100          # cantos para dentro do gramado: dedo, toque e bola do outro lado; contorna em vez de ficar encostado na beira
node prova/borda.cjs [corpo] 40 1          # chamado de um lado para o outro sem tempo de chegar: quanto passa da linha do gramado antes de frear
node prova/noar.cjs [corpo] 80 1           # bola solta em cima dele, com ele encostado na beira: não fica parada no ar, entalada entre o corpo e a beira, e volta para o gramado
node prova/cabeca.cjs [corpo] 40 1         # a cabeça para a bola: as esferas do motor acompanham a malha dos nove corpos, e a bola quica no rosto em vez de passar por dentro
node prova/gaveta.cjs [corpo] 40          # gaveta aberta num momento qualquer, e celular girado com ela aberta: ele aparece na parte livre e fica ali
node prova/mistura.cjs [corpo] 6 1        # tudo misturado, 6 minutos por ambiente, sorteio 1: não fica preso, não some, dorme, senta, come, entrega a bola e volta à vida dele; e nenhuma ponta do corpo (26 ossos) salta de um quadro para o outro
node prova/casinha.cjs [corpo]            # cada casinha em cada um dos nove ambientes: vai até a porta, entra, deita de rosto para fora, dorme e sai; e 15 pedidos em cada uma das 10 etapas
CASINHA=todas node -r ./prova/com-casinha.cjs prova/mistura.cjs [corpo]   # qualquer prova desta lista com uma casinha comprada em cena
node prova/quadril.cjs [corpo] 200 1     # 200 passeios com curvas: patas de trás que se cruzam, garupa que varre para o lado, corpo que dobra no meio e pata que escorrega; do passo à corrida, garupa que sobe, empina, balança ou torce
node prova/ciscos.cjs conta                # grama que voa, vaga-lumes: quando nascem e quando não podem nascer, nos nove corpos (sem navegador)
node prova/ciscos.cjs tela - [vida|noite|corre|calmo]   # os mesmos na demonstração; com uma página anterior no lugar do “-” e a parte `igual`, confere que desligado nada mudou
node prova/tarde.cjs [conta|botao|balao|luz|troca|chao|custo|lista]   # fim de tarde, o botão de sol, os três ambientes novos e a lista de lugares do painel: rosto legível, sem clarão na passagem, desligado volta ao mesmo ponto por ponto, o que cai e o que voa, o sol piscando só no mar, memória e custo
node prova/mede.cjs                       # articulações, tamanho dos ossos e pata que escorrega
node prova/roupa.cjs [corpo]              # as 17 peças nos nove corpos: pelo atravessando o pano, peça afundada na pele, gravata ou medalha engolida por uma dobra ou virando de um quadro para o outro, capuz preso ao pescoço em vez de às costas, canela que some entre a manga e a meia
```
No navegador, com a demonstração (depois de `demo/monta.cjs`):
```
node prova/som.cjs [lugares|vozes|insiste|boca|botao]   # mede o som que sai: silêncio entre os pássaros, voz enquanto batem ou afagam (com o dedo, um e dois polegares), dentadas, bocejos e o botão
python3 prova/som.py yamnet.tflite        # o que cada voz parece, para um classificador treinado em gravações reais
node prova/tudo.cjs 1 pasta/              # repetição 1 de todas as partes, duas por vez
node prova/fechar.cjs                    # o X das quatro gavetas em 11 telas: 44 pontos, no canto, sem tapar carta nem nome, fecha só a gaveta
node prova/encaixe.cjs [telas: 0,1…15]    # 16 telas (também celular deitado com a barra do navegador e a faixa do iPhone, simulada) × 9 corpos × 9 ambientes × 4 gavetas: o pet inteiro na parte livre, deitado na beira de baixo com a ponta das patas acima da barra, e os quatro botões dos cantos sem encostar em nada, com e sem o Modo teste. Só eles, em um minuto: acrescente `cantos`
node prova/acaso.cjs 1 60 9               # jogadas ao acaso na tela de verdade, sorteio 1: o que está aceso é o que ele faz, ele está à vista e a moeda só sai pelo preço do botão
node prova/mao.cjs [especie_fase] 390 780  # a bola na mão em 147 pontos da tela × 7 lugares: desliza até o dedo, fica nele, sai sem pular e volta para o gramado em 2 s; e o dedo a tira da boca com o pet correndo
node prova/salto.cjs capybara 1 30        # nada pula: o jogo quadro a quadro, 30 jogadas ao acaso em 7 telas, sorteio 1; mede câmera, pet, cabeça, virada e bola, com limite para cada um
node prova/demo.cjs bola 3 wolf           # uma parte só: gestos, vida, chamados, noite, bola, comida, roupas, loja, trocas, casas, quedas, telas, girar, casinhas, antigo, rede
xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 prova/webkit.py 3
```
Dentro do aplicativo, com o pacote: `equipe/testes/navegador/pet-3d-413/`; para a roupa nas outras poses do cartão, `pet-poses-414/`; para os três lugares novos e o sol, `pet-cenarios-418/`; para o som, os toques seguidos e a atualização do site do aluno, `pet-som-419/`.

`prova/foto.cjs` fotografa corpo e roupa em qualquer pose e ângulo. `prova/video.cjs` grava uma jogada quadro a quadro: o tempo do vídeo é o do jogo, não o da máquina.

## Ambientes
**Câmera.** Em pé, a cena abre a 80% da altura da tela e dois dedos a levam até 70% (`LONGE`, no `palco.js`). Para isso a ilustração, que continua sendo a do aplicativo, ganha 30% de gramado embaixo, sintetizado do próprio gramado de cada cena (`arte/cenarios.py` → `dados/cenarios.json`), e o céu se estica um pouco em cima, só de longe. De perto, até 93,5% da altura, o desenho é igual ao original. Deitado, a largura da ilustração já é o limite e não há como ir mais longe.

A arte de cada ambiente não é redesenhada: quem se ajusta é a câmera. `lugar.js` refaz a conta de tamanho do jogo da 1.12.412 (menor no fundo, maior na frente) com uma câmera de verdade, para o chão 3D cair em cima do chão pintado. O pet anda só na área de grama já definida no jogo e para antes de a cabeça passar da borda da ilustração. A sombra do corpo usa a direção do sol de cada pintura.

O que as chapas cobrem é medido na tela, nunca escrito em número fixo: `mede()`, no `tela.js`, lê onde elas estão (a faixa do sistema no iPhone, a letra aumentada e o celular deitado com a barra do navegador mudam isso) e passa ao palco. `lugar.vista(linha, altura livre)` encurta o gramado para o pet caber inteiro entre elas. Quem mexer no tamanho das chapas roda `prova/encaixe.cjs`, que compara orelhas e patas com a posição real delas.

## Sol, abajur, setinha e círculo
São quatro botões sem texto nos cantos da cena (`tela.js`, trecho “sol, abajur, setinha e círculo”). Nos três do pet quem manda é o motor: a cada quadro os botões só mostram o que ele está fazendo, então apagam sozinhos quando outra coisa o acorda ou o chama, e nada é gravado. O sol é só luz: fica como foi deixado.

- **Abajur:** `alma.dorme(sim ou não)`. A noite é a `lume` do `palco.js`: escurece a ilustração, o capim, o pet e as sombras, e na segunda metade a luz passa a vir do abajur. Apagado, a cena sai igual à ilustração. Cores e força em `NOITE`; o desenho, em `abajur.js`.
- **Sol (1.12.418):** liga e desliga o fim de tarde (`poeSol`). A escolha é guardada com os cuidados do pet, neste aparelho (`cuidado.tarde`), e vale já no primeiro quadro da próxima vez. Não aparece no Luar, com o abajur aceso nem com uma gaveta aberta. No celular fica embaixo do X; em tela larga, no canto de cima à esquerda. O recado passa entre ele e a setinha.
- **Fim de tarde (1.12.418):** `P.tarde(liga, já)`. A ilustração não muda: `entardece` (`lugar.js`) escurece, doura e põe o sol por cima dela, com as medidas de cada lugar em `TARDE` (posição do sol, até onde vai o céu, cor da sombra). O sol do pet passa para trás dele; o fio dourado do pelo é `contra` (`corpo.js`). O abajur manda: aceso, é noite. Luar e Estúdio não têm fim de tarde.
- **Som (1.12.419):** `som.js` calcula tudo no aparelho, fora da tela (um `Worker`), com áudio próprio: nada do som do treino é usado. `alma.js` avisa (`bravo`, `boceja`, `mordeu`, `pegou`) e `tela.js` chama a voz. `EMENDA` diz quanto tempo um toque ou afago segura a voz e o respiro entre uma e outra, por bicho. A escolha do botão fica em `cuidado.mudo`.
- **Toque ou carinho (1.12.419):** quem decide é o `palco.js`: até 30 pontos de escorregão e 0,6 s ainda é toque; cada dedo tem a sua conta, para dois polegares. Em `alma.js`, `zanga` é a hora do último toque e `brava` é o quanto a cara aparece.
- **Praia, Neve e Outono (1.12.418):** `app/casas.cjs` leva as ilustrações para o aplicativo e para a demonstração. O tipo de chão está em `PISO` (`lugar.js`): decide o que voa das patas, o que cai do céu, quanto o chão cobre a ponta das patas e o pé da casinha, e o nome dele nos recados (“na areia”, “na neve”). Um lugar novo pede entrada em `CASAS`, `LUZ`, `SITIO`, `PISO` e `TARDE`, em `LUGARES` (`app/modelo.cjs`) e a imagem de espera em `dados/ambientes/`.
- **Ciscos do chão, vaga-lumes e luz na orelha (1.12.418):** a conta é de `cisco.js`, o desenho é de `palco.js` com os programas `VS_FOLHA`/`FS_FOLHA` de `lugar.js`. `est.efeitos` liga e desliga tudo. Quanto a orelha é fina vai no quarto valor da normal (`fina`, em `corpo.js`). Vaga-lume é de gramado: na areia e na neve não vem.
- **Setinha:** `alma.atento(sim ou não)`. Vale 40 segundos.
- **Círculo:** `palco.conduz(x, y)` enquanto o dedo está na tela; sem argumento quando ele sai. O ponto no gramado é refeito a cada quadro, porque a câmera acompanha o pet. Chegando, ele senta virado para o dedo; se o dedo está parado há 0,7 s atrás dele, vira quase de frente para a pessoa, para não ficar de costas. O círculo fica longe da borda por causa do gesto de voltar do Android.

## Andar e quadril
- **Quem puxa a curva é a frente.** O corpo vira em torno de `GIRO`, um ponto perto das patas de trás (`mexe.js`), e `alma.js` anda de lado o quanto for preciso para isso (`S.l`). Virando em torno do meio, como era, a garupa varria para fora a até 2,2 unidades por segundo no gato. Atendendo um pedido, comendo, na porta da casinha rente à beira, ao prato ou à bola, ou com o alvo logo atrás dele, ele vira em torno do meio, para não sair do lugar nem passar por cima.
- **Patas de trás:** quanto mais fechada a curva, mais aberta a pata pousa e mais curto é o passo. Do começo ao fim do apoio ela fica do seu lado do corpo.
- **Quadril e peito** giram quase juntos na curva; a dobra no meio do corpo caiu de até 25 para até 19 graus (nos adultos, até 17). Andando, o peso passa para a perna que apoia.
- **Corrida:** os três trotam. Não ponha movimento de galope no tronco (`pit`, `flex` e `y` uma vez por passada): a corrida do jogo dá pouco mais de uma passada por segundo, e a garupa sobe e desce feito gangorra. O tronco balança duas vezes por passada, pouco (`rapido * .026`), e `troca` leva o peso de um lado para o outro.
- `prova/quadril.cjs` mede: patas que se cruzam, garupa que varre, corpo que dobra e pata apoiada que escorrega; e, do passo à corrida, quanto a garupa sobe, empina, balança e torce.
- **Pele embaixo da roupa:** um pedaço só sai do desenho se estiver inteiro embaixo da mesma peça (`naMeia`, `noPano` em `traje.js`). `vao` marca a canela entre a manga e a meia, que não recolhe nem escurece.

## Cores e casinhas
- **Cor do pano:** o tom de cada peça fica em `pet.dyes` (`{peça: tom}`, 12 tons). `traje.js` recolore o pano no motor; `cartao/tinta.js`, na ilustração. Coroa, óculos e medalha não têm painel. Tocar no pano dentro do provador muda na hora; a cor não custa moeda.
- **Casinha comprada:** fica em `pet.equipped.den`, vale nos nove ambientes e só aparece uma por vez. O lugar dela em cada ambiente está em `SITIO` (`lugar.js`); a malha nasce no aparelho (`casinha.js`) e a luz vem de `dados/casinhas.json`. Cada `SITIO` é um canto do fundo **em cima da grama**, com a casinha virada 30 graus (26 no Luar, onde ela fica o mais ao fundo que as cinco cabem) para o meio do gramado: o piso inteiro tem chão embaixo, a parede do lado aparece e a sombra cai na grama. Até a 1.12.414 a porta ficava em cima da linha em que o gramado acaba, e do meio para trás ela não tinha chão. `ASSENTA` inclina o piso para acompanhar o gramado pintado, porque a câmera do pet olha de mais alto que a da ilustração. O gramado dele começa a `FRENTE` da fachada, numa linha reta (`cortado`), então nenhum caminho passa pela casinha; em pé (390 × 844), ela tira até 19% da área. No Quintal não há segundo lugar: a comprada entra no lugar da pintada, `DEGRAU` à frente, para a base ficar em cima da pedra, com a ilustração sem casinha que `arte/cenarios.py` preparou e as hortênsias passando na frente. `PRUMO` inclina o piso dela ali, para a base ficar paralela à pedra e o telhado não aparecer de cima. Guardada, a pintada volta. Com o celular deitado, a gaveta das casinhas abre do lado oposto ao da casinha (`tocaADireita`).
- **Casinha pintada do Quintal:** é da ilustração. `lugar.js` guarda o contorno da porta; o pet é recortado por ele.
- **Entrar e sair:** só com o toque nela, `alma.entra(toca)`; por conta própria ele nunca entra. No escuro lá dentro ele vira sem ser desenhado e volta de frente. Abajur e casinha se combinam: aceso, ele dorme até apagarem, onde estiver.

## Trazer um modelo do Blender
1. `node arte/molde.cjs capybara_adult capivara.glb` cria o molde: malha, 26 ossos com nome, pesos, materiais e textura.
2. No Blender, esculpir e pintar em cima dele. **Manter os nomes dos ossos** e os dos materiais: `pelo`, `gomo` (mecha solta), `brilho` (nariz e garras), `lingua`, `dente`, `bigode`, `olho` (área lisa onde o motor desenha o olho).
3. Exportar GLB (glTF 2.0) com pesos, normais e UV, sem Draco nem Meshopt. Até 65.535 vértices.
4. Na entrada `dados` do `palco.js`, passar o arquivo em `glb` e carregar `motor/glb.js`. A animação, a sombra e a oclusão são as mesmas.
5. Conferir: `node prova/glb.cjs saida.png capybara_adult=capivara.glb`. `prova/blender.py` faz a ida e volta pelo Blender (`bpy`).

## A roupa nas outras poses do cartão (1.12.414)
São 31 desenhos e 166 variações de pelagem: 19 poses e os 12 desenhos que o aplicativo usa por instantes quando o lobo ou o gato **sentado** recebe um carinho (`afago`) ou um toque (`pata`). Cada um tem um molde próprio em `dados/rigs-poses.json`, com a chave `bicho/fase/pelagem/pose`; os 48 da pose original continuam nos da 1.12.412.
- `arte/extrai-poses.cjs` tira as ilustrações do pacote; `arte/poses_medidas.py` e `arte/gestos_medidas.py` guardam as medidas de cada desenho, em % da ilustração (gola, barra, mangas, meias, capa, testa, faixa e, no carinho e na pata, focinho, ombro e mão erguida); `arte/poses.py` gera os moldes e alinha as pelagens. Quatro pelagens do gato jovem de pata erguida foram desenhadas com o rabo na frente: têm medida própria em `NO_DESENHO`.
- **Óculos da capivara:** um desenho por ilustração (12, as três da pose original incluídas), feito pelas três imagens de referência do Tiago (28/12/2026). Na adulta em pé, sentada e deitada, a armação é o contorno da referência, traçado ponto a ponto (`REFERENCIA`, em `arte/oculos_medidas.py`), com o reflexo recortado da própria imagem dele (`arte/oculos_reflexo.png`); nas outras nove, a lente é a da segunda referência, com degradê e janela. `arte/oculos_rosto.py` acha o rosto e o contorno do focinho nas 60 combinações de desenho e pelagem (`dados/oculos.json`, precisa de SimpleITK) e `arte/oculos_capivara.py` desenha e grava em `dados/roupas.json`; rode depois de `embala.py`. A sombra no pelo e o corte atrás do focinho são feitos no aparelho, por pelagem (`sombreia` e `tapa`, em `cartao/vestir.js`).
- **Faixa com óculos na capivara:** a faixa é desenhada primeiro, a haste entra por baixo dela e as lentes passam na frente (`camada.js`). A da adulta sobe em arco (`FAIXA`, em `vestir.js`) para deixar pelo à vista entre as duas.
- **Ordem para refazer:** `extrai-poses.cjs` → `poses.py` → `oculos_rosto.py` → `oculos_capivara.py` → `app/empacota.cjs` → `tools/gerar-418.cjs`.
- Chapéu e óculos acompanham a cabeça quando o pet olha. No lobo, o giro é lido do desenho de cada quadro (`segue`, em `app/ap-pet-jogo.js`), porque o aplicativo não informa.
- Acabamento, em `cartao/vestir.js`: a orelha só esconde o chapéu onde existe orelha, `arremata` tira o pedaço de aba ou pérola que sobraria solto do outro lado dela, e as sombras se desfazem antes da borda da figura. Vale só para as chaves com quatro partes (`bicho/fase/pelagem/pose`): a pose original continua igual à da 1.12.413, menos os óculos da capivara e a faixa da adulta, e a cena `igual` reprova se mudar outra coisa. A capa passa do contorno do lombo (`capa`, terceiro grupo de pontos): se um deles ficar por dentro, sobra uma faixa de pelo, e a cena `capa` reprova.
- A troca do carinho e do toque é do aplicativo. `gesto`, em `app/ap-pet-jogo.js`, só observa e põe a roupa daquele desenho por cima dele, com o mesmo filtro e, em cada quadro, a mesma opacidade. As duas camadas a mais são feitas depois da camada da pose, com o jogo fechado, e ficam guardadas com ela.
