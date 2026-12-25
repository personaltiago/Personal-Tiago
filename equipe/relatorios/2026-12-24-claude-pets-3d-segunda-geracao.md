# Pets 3D, segunda geração: diagnóstico e relatório da demonstração

> **Atualização de 25/12/2026:** movimento, bola e ambientes foram aprovados e o jogo completo está na 1.12.413 para revisar: [relatório novo](2026-12-25-claude-pets-3d-jogo-completo.md), que também corrige dois números deste.

24/12/2026, segunda rodada. Demonstração independente com capivara, lobo e gato. **Nada foi integrado ao aplicativo, assinado ou publicado para alunos.** O Tiago aprovou o visual dos três (“visuais ficaram muito bonitos”). Falta a aprovação dele para movimento, bola e ambientes.

## O que o Tiago pediu nesta rodada

| Pedido | O que acontecia | Como ficou |
|---|---|---|
| “quando ele estiverem parado não tem necessidade dele ficarem mexendo as patas” | O relógio da passada media a pata contra o ponto errado e nunca parava: 26 levantadas em 5 segundos, também sentado e deitado. | Parado, sentado, deitado ou dormindo: nenhuma levantada e deslocamento 0,0000. Com “Anda sozinho” desligado, a pose pedida dura até o próximo pedido ou toque; antes ele se levantava depois de alguns segundos. |
| “testar também no ambiente […] estavam perfeitos não precisam mexer nele” | A demonstração só tinha o estúdio. | Os seis ambientes do aplicativo, com a ilustração igual byte por byte. Quem se ajusta é a câmera do pet, a luz e a sombra, que seguem o sol de cada pintura. O estúdio continua como sétima opção, para ver de todos os lados. |
| “eu não consigo segurar a bola […] conseguir pegar a bola morder […] trazer para mim” | O dedo só empurrava a bola. | O dedo segura, leva para qualquer ponto e arremessa para os dois lados, para longe ou para perto. O pet acompanha com os olhos, corre, abaixa, morde, traz e solta na frente. Dá para tirar a bola da boca dele. |

**Por que os meus testes não acusaram as patas:** eles mediam escorregão andando e ignoravam as levantadas com o pet parado e dentro das poses. Agora existe medição própria para isso: 11 situações em quatro velocidades de tela, em tempo simulado, e em pé, sentado e dormindo no navegador. Quando para de andar, o pet ainda pode dar os passos de se virar para quem olha; fica imóvel em menos de 1 segundo na maioria das vezes e em 3,2 no pior caso de 720 medidos.

**Outros acertos da rodada:** as mechas da nuca arrepiavam quando a cabeça abaixava para dormir ou pegar a bola; a cabeça podia passar da borda da tela na ponta esquerda dos ambientes (antes, em 5 de 36 passeios de um minuto da capivara; agora, em nenhum de 144 com os três pets); a sombra da bola passou a seguir o sol; e, de olho na bola ou no dedo, a cabeça inclinava 52 graus e os três pareciam bravos vistos de frente (agora inclina de 17 a 24 e os olhos fazem o resto).

## Diagnóstico do sistema atual

Feito sobre a 1.12.412/518 (referência) e a 1.12.413/519 (proposta no PR #388).

| Item | Como está hoje |
|---|---|
| Versão | Referência 1.12.412/518; instalada e confirmada pelo Tiago: 1.12.411. |
| Cartão do pet | 148 ilustrações planas em `cadastro.html`, com as reações de bravo e de carinho (olhos fechados e corações). |
| Tela de brincar | 1.12.412: um desenho único deformado por WebGL. 1.12.413: corpo 3D com camadas de pelo, 67 a 77 mil triângulos e 20 desenhos por quadro (84 a 93 mil e 25 com roupa). |
| Movimento | Procedural, com pata apoiada no chão. Sem estados nomeados; o pet reage ao toque, à comida e à bola. |
| Toque no jogo | Toque rápido deixa o pet contente; no cartão existe a reação de bravo. A demonstração segue o pedido: toque irrita, carinho agrada. |
| Crescimento | Filhote até 599 XP, adolescente de 600 a 1.799, adulto a partir de 1.800. |
| Pelagens | Lobo 5, gato 6, capivara 5: 16. Com as três fases, 48 combinações. |
| Loja | 5 comidas, 4 brinquedos e 11 peças de roupa, pagos com moedas do treino. |
| Dado salvo | `agenda_demo_pet_v1`, por conta: espécie, nome, meta, XP, moedas, cores, poses, itens comprados, itens em uso, comida, recompensas, semanas, eventos e revisão. Vai junto com os dados do aluno; entre duas cópias, vale a de revisão maior. Fome e alegria ficam só no aparelho. |
| Aparelho sem WebGL | O cartão funciona; a tela de brincar avisa e fecha sem gastar nada. |
| Tamanho | Limite do pacote: 25.165.824 bytes. A 1.12.413 tem 23.954.312, com folga de 1,21 MB. |

## Arquitetura: o que foi avaliado

| Caminho | Medida | Decisão |
|---|---|---|
| Three.js 0.188 com GLTFLoader | 647 KB no pacote, metade da folga | **Não usar.** Não melhora a aparência: ela vem do modelo, da pintura e da luz. |
| WebGL 2 | Funciona com queda para WebGL 1 | **Usar**, com o motor próprio (145 KB). |
| GLB para guardar os pets | 2,0 MB por pet, contra 148 a 205 KB do formato próprio | **Só como entrada** de modelos do Blender. |
| Clipes gravados (AnimationMixer) | Passo fixo, escorrega quando a velocidade muda | **Movimento calculado**, com a pata presa ao chão. |
| Ossos | 26, contra a meta de 30 a 50 | Bastam para o que foi pedido; pálpebra, olho e canto da boca são controlados à parte. |
| Triângulos | 16.346 (capivara), 18.086 (lobo) e 15.398 (gato), contra a meta de 8 a 15 mil; a bola soma 832 | Um pouco acima, e cerca de um quarto do motor da 1.12.413. |

**Limite honesto:** estes modelos foram esculpidos por código. Ficaram próximos da imagem aprovada, mas não são trabalho de um escultor digital: pelo fino, dobras e expressões sutis pedem um artista no Blender. O caminho para isso já está pronto e testado (`tools/pets-3d/LEIA-ME.md`).

## Relatório

1. **O que já existia:** o sistema do diagnóstico acima.
2. **O que foi desenvolvido:** três corpos novos com mechas sólidas de pelo; pintura, luz, sombra e oclusão; olhos, pálpebras, boca, orelhas e cauda articulados; caminhada própria por espécie; comportamento com 16 estados; os seis ambientes com câmera e luz próprias, mais o estúdio de 360°; bola que se segura e se arremessa; página de demonstração; entrada de modelos do Blender; testes.
3. **O que foi preservado:** todo o aplicativo e a arte dos ambientes. Nenhum arquivo de `tools/pet-jogavel/`, do Android ou dos pacotes mudou. Dados, regras do Firestore e links dos alunos não foram tocados.
4. **O que falta, e só depois da aprovação:** os outros 6 corpos (filhotes e demais fases), as outras 13 pelagens, as 11 roupas, as comidas e os outros 3 brinquedos no corpo novo; a ligação com dados, moedas e crescimento.
5. **Quais modelos são 3D de verdade:** os três e a bola. Malha fechada, vista de qualquer ângulo, sem imagem plana, GIF ou sprite. Os ambientes continuam sendo ilustrações, como no aplicativo.
6. **Animações funcionando:** parado, andar, correr, virar, sentar, deitar, dormir, acordar, espreguiçar, olhar em volta, curioso, contente, irritado, carinho, brincar com a bola (esperar, acompanhar, buscar, morder, trazer, entregar) e seguir o dedo; respiração e piscadas em todas.
7. **Memória:** 62 MB de vídeo estimados num ambiente, em tela de 390 × 780 com qualidade máxima (60 no estúdio). Na qualidade mínima, 13 MB. Trocar de pet 9 vezes e de ambiente 21 vezes não acumula nada.
8. **FPS:** 120 no celular do Tiago, na versão anterior (veja “Aparelho físico”). A demonstração mostra o FPS real e baixa a qualidade sozinha em cinco níveis.
9. **Tamanho:** página inteira de 2,03 MB, com os três pets, os seis ambientes e sem depender de internet depois de aberta. Dela, 1,2 MB são as ilustrações dos ambientes, que o aplicativo já tem. Capivara 173 KB, lobo 205 KB, gato 148 KB, motor 145 KB antes de comprimir. Estimativa para o aplicativo com os nove corpos: 0,3 a 0,5 MB a mais que a 1.12.413, dentro do limite.
10. **Testes:** tabela abaixo.
11. **Imagens e vídeo:** `2026-12-24-claude-pets-3d-ambientes.webp` (os seis ambientes) e `2026-12-24-claude-pets-3d-segunda-geracao.webp` (primeira rodada, no estúdio); vídeo de 45 segundos entregue ao Tiago na conversa, fora do repositório.
12. **Reversão:** nada a desfazer no aplicativo. Para descartar a demonstração, apagar `tools/pets-3d/` e este relatório.

### Testes simulados

Dados fictícios. Placa de vídeo simulada por programa. Rodados na versão entregue (SHA-256 da página `221126e1fb53390f4bedbb0b04d8a2af2cabcac5c3c5f59a18f2a6c87773fdc6`).

| Teste | Repetições | Resultado |
|---|---|---|
| Gestos no Chromium: toque, carinho, seguir o dedo, câmera, dois dedos, botões, indicador, acionamentos rápidos | 3 × 3 pets | 126 de 126 |
| Convivência: anda, vira, respeita a borda, para com o botão desligado; patas imóveis em pé, sentado e dormindo; acorda com o toque | 3 × 3 pets | 90 de 90 |
| Bola: o dedo segura e leva; arremessa para a direita, para a esquerda, para longe e para perto; o pet morde, traz e solta; tirar da boca; dormindo e com o movimento desligado | 3 × 3 pets | 153 de 153 |
| Ambientes: ilustração igual byte por byte e no desenho; um minuto de passeio por pet e ambiente sem sair da tela | 3 | 93 de 93 |
| Segundo plano, perda e volta da imagem, memória, sem internet, primeira visita e reabertura | 3 | 42 de 42 |
| Sete tamanhos de tela em três situações, WebGL 1, aparelho sem 3D e internet lenta | 3 | 72 de 72 |
| WebKitGTK no Linux, da mesma família do Safari; não é o iPhone | 3 × 3 pets | 78 de 78 |
| Comportamento em tempo simulado, 22 minutos por pet em cada repetição: estados, área, patas quietas em 11 situações e quatro velocidades de tela, poses que duram | 3 × 3 pets | 2.574 de 2.574 |
| Arremessos em tempo simulado: 40 por lugar, nos sete lugares, a 30, 60, 90 e 120 quadros por segundo | 6 × 3 pets | 630 de 630 |

**Ida e volta pelo Blender 5.2, repetida nesta rodada com capivara e gato:** 26 ossos e triângulos iguais; andando e sentado, a cor média difere em até 1,5 de 255.

**Arremessos simulados:** 5.040, todos buscados e entregues; em média 7 a 9 segundos por busca, a mais longa 12,6.

**Mudanças feitas em testes durante a rodada, sem afrouxar limite:** numa bateria anterior a esta, dois itens reprovaram por erro do próprio teste, corrigido antes de repetir tudo. O das patas em pé media 0,006 enquanto o pet ainda terminava de se virar; agora espera ele parar e exige que pare. O de reabrir a página usava arquivo local, em que o próprio Chromium devolve preferência antiga (11 de 30 numa página vazia; por http, 0 de 72); agora usa http, como na vida real. Além disso, a contagem de memória ao trocar de ambiente compara a segunda volta com a terceira, porque a primeira ainda monta um desenho novo; “fica na tela” passou de menos de 3% do tempo para zero; o teste de comportamento pede “Esticar” antes de medir em pé, porque agora a pose pedida não termina sozinha.

### Aparelho físico

- **Android do Tiago (modelo não informado), medido por ele na versão anterior, com o lobo sentado no estúdio:** 120 FPS, pior quadro de 8 ms, cálculo de 0,6 ms, qualidade 5 de 5, imagem de 751 × 949, 55 MB de vídeo estimados, abertura em 165 ms, WebGL 2. Nos dois vídeos que ele mandou, 119 a 120 FPS.
- **Esta versão, com ambientes e bola, ainda não foi testada em aparelho.** iPhone, Safari e site instalado na tela de início continuam sem teste.

### Limites conhecidos
- Nos ambientes a câmera não dá a volta, porque a ilustração tem um ângulo só; quem se vira é o pet. A volta completa fica no estúdio.
- Só a bola está no corpo novo. Os outros três brinquedos e as comidas entram depois da aprovação.
- Roupas, crescimento, moedas e sincronização não fazem parte da demonstração, então os testes de troca de roupa, crescimento e persistência desses dados ficam para a integração.
- O pulo da capivara abre a junta da perna em 0,097 da cabeça. O pulo não é usado na demonstração; corrigir antes de integrar.
- Com internet de 1,6 Mbps a página leva 11 segundos para mostrar o pet, contra 6 da versão sem ambientes. No aplicativo as ilustrações já estão no aparelho.
- O vídeo de referência do YouTube não pôde ser aberto neste ambiente. A comparação foi feita com a imagem e o GIF aprovados.
