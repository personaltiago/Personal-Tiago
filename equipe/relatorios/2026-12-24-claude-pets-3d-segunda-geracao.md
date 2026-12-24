# Pets 3D, segunda geração: diagnóstico e relatório da demonstração

24/12/2026. Demonstração independente com capivara, lobo e gato. **Nada foi integrado ao aplicativo, assinado ou publicado.** Falta a aprovação visual e funcional do Tiago.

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
| WebGL 2 | Funciona com queda para WebGL 1 | **Usar**, com o motor próprio (108 KB). |
| GLB para guardar os pets | 2,0 MB por pet, contra 148 a 205 KB do formato próprio | **Só como entrada** de modelos do Blender. |
| Clipes gravados (AnimationMixer) | Passo fixo, escorrega quando a velocidade muda | **Movimento calculado**, com a pata presa ao chão. |
| Ossos | 26, contra a meta de 30 a 50 | Bastam para o que foi pedido; pálpebra, olho e canto da boca são controlados à parte. |
| Triângulos | 16.346 (capivara), 18.086 (lobo) e 15.398 (gato), contra a meta de 8 a 15 mil | Um pouco acima, e cerca de um quarto do motor da 1.12.413. |

**Limite honesto:** estes modelos foram esculpidos por código. Ficaram próximos da imagem aprovada, mas não são trabalho de um escultor digital: pelo fino, dobras e expressões sutis pedem um artista no Blender. O caminho para isso já está pronto e testado (`tools/pets-3d/LEIA-ME.md`).

## Relatório

1. **O que já existia:** o sistema do diagnóstico acima.
2. **O que foi desenvolvido:** três corpos novos com mechas sólidas de pelo; pintura, luz, sombra e oclusão; olhos, pálpebras, boca, orelhas e cauda articulados; caminhada própria por espécie; comportamento com 16 estados; câmera de 360°; página de demonstração; entrada de modelos do Blender; testes.
3. **O que foi preservado:** todo o aplicativo. Nenhum arquivo de `tools/pet-jogavel/`, do Android ou dos pacotes mudou. Dados, regras do Firestore e links dos alunos não foram tocados.
4. **O que falta, e só depois da aprovação:** os outros 6 corpos (filhotes e demais fases), as outras 13 pelagens, as 11 roupas, as comidas e os outros 3 brinquedos no corpo novo; a ligação com dados, moedas e crescimento; o teste em celulares.
5. **Quais modelos são 3D de verdade:** os três. Malha fechada, vista de qualquer ângulo, sem imagem plana, GIF ou sprite.
6. **Animações funcionando:** parado, andar, correr, virar, sentar, deitar, dormir, acordar, espreguiçar, olhar em volta, curioso, contente, irritado, carinho, brincar com a bola e seguir o dedo; respiração e piscadas em todas.
7. **Memória:** 59 MB de vídeo estimados em tela de 390 × 780 com qualidade máxima (22 de pelagem, 8 de sombra, 1 de malha, o resto da imagem). Na qualidade mínima, 11 MB. JavaScript: 16 MB. Trocar de pet 9 vezes não acumula nada.
8. **FPS:** **ainda não medido em celular.** Aqui a placa de vídeo é simulada por programa: 25 a 27 quadros, já na qualidade mínima (1 de 5), número que não vale para aparelho. O cálculo por quadro custou 0,4 a 0,5 ms. A demonstração mostra o FPS real e baixa a qualidade sozinha em cinco níveis.
9. **Tamanho:** página inteira 821 KB, com os três pets e sem depender de internet depois de aberta. Capivara 173 KB, lobo 205 KB, gato 148 KB, motor 108 KB antes de comprimir. Estimativa para o aplicativo com os nove corpos: 0,3 a 0,5 MB a mais que a 1.12.413, dentro do limite.
10. **Testes:** tabela abaixo.
11. **Imagens e vídeo:** `2026-12-24-claude-pets-3d-segunda-geracao.webp` (andando de lado e de frente, sentado, irritado, carinho, costas); vídeo de 43 segundos entregue ao Tiago na conversa, fora do repositório.
12. **Reversão:** nada a desfazer no aplicativo. Para descartar a demonstração, apagar `tools/pets-3d/` e este relatório.

### Testes simulados

Dados fictícios. Placa de vídeo simulada por programa. Rodados na versão entregue (SHA-256 da página `ccabf451…c5b`).

| Teste | Repetições | Resultado |
|---|---|---|
| Toque, carinho, olhar seguindo o dedo, câmera, poses, liga e desliga (Chromium) | 3 por pet | 120 de 120 |
| Caminhada contínua, mudança de direção, bola, sono, limites da área (Chromium) | 3 por pet | 75 de 75 |
| Segundo plano, queda e volta da placa de vídeo, 9 trocas de pet, sem internet, último pet lembrado | 3 | 22 de 22 |
| Seis tamanhos de tela, só WebGL 1, aparelho sem 3D, internet lenta | 3 na internet lenta, 1 nos demais | 11 de 11; a 1,6 Mbps, o pet aparece em 6,1 a 6,5 s |
| WebKitGTK, o motor do Safari no Linux (**não é o iPhone**) | 3 | 65 de 65 |
| Comportamento em tempo simulado, 10 minutos por pet | 3 sorteios | 225 de 225 |
| Ida e volta pelo Blender 5.2.6 (feita antes dos últimos retoques) | 1 | 26 ossos e triângulos iguais; cor média diferente em até 4,2 de 255 |

**Articulações:** andando, correndo e virando, a pata apoiada não escorrega (0,0000) e os ossos não mudam de tamanho. Ciclo da caminhada: gato 1,08 s, lobo 1,16 s, capivara 1,36 s; o GIF tem 1,2 s.

**Mudanças feitas em testes durante o trabalho:** a espera do “seguir o dedo” subiu de 9 para 14 s, porque a capivara anda devagar; o ponto do dedo passou a cair sempre no chão visível, porque antes podia cair em cima de um botão; o contador de memória passou a zerar quando a placa de vídeo cai, porque somava o que ela já tinha soltado.

### Testes em aparelho físico

**Nenhum.** Android, iPhone, Safari e site instalado na tela de início ainda não foram testados.

### Limites conhecidos
- Roupas, crescimento, moedas e sincronização não fazem parte da demonstração, então os testes de troca de roupa, crescimento e persistência desses dados ficam para a integração.
- O pulo da capivara abre a junta da perna em 0,097 da cabeça. O pulo não é usado na demonstração; corrigir antes de integrar.
- Correndo em curva fechada, a pata do gato que está no ar passa do alcance da perna por até 3 quadros em 10 minutos (0,08 de unidade). Não se vê a olho nu; corrigir junto com o pulo.
- O vídeo de referência do YouTube não pôde ser aberto neste ambiente. A comparação foi feita com a imagem e o GIF aprovados.
