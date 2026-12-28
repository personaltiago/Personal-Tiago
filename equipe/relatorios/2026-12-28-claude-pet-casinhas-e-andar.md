# Pet: casinhas assentadas na grama e quadril firme ao andar (28/12/2026, Claude)

![Quintal, Bosque, Cabana e Luar: a casinha como estava na 1.12.414 e como fica](2026-12-28-claude-pet-casinhas-e-andar.webp)

Pacote `AgendaPersonal-1.12.415-Pet-Casinhas-E-Andar-Para-Revisar.agenda.json`, SHA-256 `@SHA@`, @BYTES@ bytes (limite 25.165.824; folga de 0,32 MB). Rascunho: sem PR, não mesclado, não assinado, não instalado.

## O que o Tiago pediu
Com três capturas e um vídeo: “essas casinhas […] algumas delas tão torta algumas dessas flutuando encaixe […] direito no cenário” e “observe o jeito que o animalzinho tá andando olha a bunda dele tá toda doida tem que arrumar esse quadro”.

## Casinhas: por que flutuavam
- A porta ficava em cima da linha em que o gramado acaba. Dali para trás não há chão na ilustração, então metade da casinha e a sombra dela não tinham onde cair. Foi uma escolha minha na 1.12.413, para não tirar lugar do pet.
- Viradas só 10 graus, não mostravam parede do lado e a base saía inclinada em relação à grama.
- No Quintal, a comprada é mais larga que a pintada e parava antes da pedra, com uma tira verde embaixo.

**Agora:** o piso inteiro fica na grama nos cinco ambientes, com a casinha virada 30 graus para o meio do gramado, a parede do lado à vista e a sombra no chão. No Quintal, a base fica em cima da pedra. O piso acompanha a inclinação do gramado pintado. As ilustrações não mudaram.

**O preço:** ela ocupa parte do gramado. Com o celular em pé (390 × 844), no ambiente mais apertado de cada pet, de 16% a 23% (antes, até 14%). Na tela deitada mais baixa testada (800 × 280), mais da metade nos adultos.

## Andar: por que a traseira ficava estranha
O corpo virava em torno do meio, e o quadril girava contra o peito. Na curva, a garupa era jogada para fora e as patas de trás caíam na mesma linha ou cruzadas.

**Agora** a frente puxa a curva e a garupa segue: o corpo vira em torno de um ponto perto das patas de trás, o quadril vai junto do peito, cada pata de trás pousa do seu lado e o peso passa para a perna que apoia.

| 150 passeios por pet adulto | Capivara | Lobo | Gato |
|---|---|---|---|
| Distância entre as patas de trás no pior momento (1 = parado; negativo = cruzadas) | 0,10 → 0,58 | −0,50 → 0,36 | −0,64 → 0,25 |
| Garupa varrendo para o lado, unidades por segundo | 1,28 → 0,53 | 1,51 → 0,58 | 2,22 → 0,71 |
| Dobra entre peito e quadril | 17° → 12° | 21° → 15° | 24° → 17° |

## O que mais mudou por causa disso
- **Prato:** na tela deitada mais baixa, com casinha, podia não haver volta em torno dele, e o pet passava por cima. Agora, só nesse caso, o prato cai um pouco ao lado, onde haja caminho.
- **Bola:** quicando baixo e devagar na hora de pegar, podia ficar um instante dentro da cabeça (2 vezes em cerca de 15 mil jogadas, só com o andar novo). Nenhuma em 23.500 depois da correção.
- **Bola de praia num canto apertado:** sem espaço para recuar, ele insistia do mesmo ponto até desistir (1 vez em 4.320, na tela de 800 × 280 com casinha). Agora dá um toque de pata, a bola sai para onde ele a alcança, e ele pega.
- **Atendendo um pedido, comendo, na porta da casinha ou rente à beira,** ele ainda vira em torno do meio, para não sair do lugar.

## O que não mudou
Corpos, pelagens, roupas, cartão da tela inicial, ilustrações, loja, preços, moedas, dado salvo, `index.html`, `professor.html`, `avaliacoes.html` e tudo fora do pet.

## Prova que mudou de exigência
`prova/casinha.cjs` exigia a casinha fora do gramado (perda de até 14%). O pedido de agora é o contrário, então ela passou a exigir: três cantos do piso dentro da grama, em medidas tiradas de cada ilustração; casinha virada entre 24 e 36 graus; Quintal no lugar da pintada; pet a pelo menos 2,8 unidades da fachada; perda de no máximo 30% com o celular em pé; e o mesmo ponto dar sempre o mesmo lugar. As outras exigências (entrar, dormir, sair, não atravessar parede, pata parada) são as mesmas. `prova/quadril.cjs` é nova.

## Testes simulados
Dados fictícios, sem rede. **Nenhum aparelho físico.**

@TABELA@

## Limites conhecidos
- Raramente (1 em cerca de 600 pratos, no gato adulto) ele come virado 90 graus, um pouco além do limite da prova (86). A versão 1.12.414 faz igual, com a mesma frequência. Não mexi.
- A capa, andando, continua com pouco balanço; não foi pedida e não mexi nela.
- No Xiaomi e no iPhone, falta ver a fluidez e se o andar agrada.
