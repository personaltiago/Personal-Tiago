# Pet: Praia, Bosque de outono e Pinheiros na neve, com fim de tarde (28/12/2026, Claude)

![Os três lugares no aplicativo: cartão da tela inicial, de dia, fim de tarde e abajur aceso](2026-12-28-claude-pet-praia-outono-e-neve.webp)

Pacote `AgendaPersonal-1.12.418-Pet-Praia-Outono-E-Neve-Para-Revisar.agenda.json`, versão 1.12.418, sequência 524, SHA-256 `19db9d5f2d237c82a7217a3aae610269db7a70c419f3d7cc58ef5e997ec9743b`, 25.090.720 bytes (limite 25.165.824; folga de 73 mil). Gerado por `tools/gerar-418.cjs` sobre a referência 1.12.417/523.

## O que o Tiago pediu
“pode montar a versão nova com os três cenários” e “Pode ir enviar para os alunos também”, depois de experimentar os três lugares, o botão de sol e os efeitos na demonstração.

Entendi que o pedido cobre o que esta versão precisa para chegar aos alunos: PR, mesclar, assinar, registrar e publicar no site do aluno. Não cobre outro PR, APK nem regra do Firestore.

**Para quem vai cada versão**, regra dele no mesmo dia: “esse negócio de PDF e a maioria das coisas que tá aqui só no APK é […] só para mim […] quando eu mando publicar para o aluno aí é para o aluno quando eu mando publicar para o professor aí para o professor”. Ficou em `equipe/COMO-ATUALIZAR.md`, item 6 da seção 8. O catálogo em PDF (#393 e #394) está dentro do arquivo porque faz parte da referência: sem ele, a versão traria o TXT antigo de volta no aparelho do Tiago. Ele mora em `professor.html`, que o site do aluno não leva.

## O que muda no pet
- **Três lugares na loja de casas**, na ordem do preço: Praia (400 moedas), Bosque de outono (450) e Pinheiros na neve (550). Preços e frases escolhidos por mim, dentro da faixa que já existia (200 a 500), com a neve um pouco acima. Valem no cartão da tela inicial e no Brincar, para aluno e professor.
- **Botão de sol** no Brincar: liga e desliga o fim de tarde em oito dos nove lugares. No Jardim ao luar, que já é noite, não aparece. A escolha fica guardada no aparelho.
- **Efeitos do chão:** grama, areia, neve ou folha seca saltam das patas e da bola; caem flocos na neve e folhas no outono; o mar brilha na praia.
- **À noite**, com o abajur aceso, há vaga-lumes nos lugares com gramado. Na areia e na neve, não.
- **Orelhas:** a luz do sol, da lua ou do abajur atravessa a parte fina.

### Acertos feitos ao levar da demonstração para o aplicativo
- Os recados diziam “no gramado” em todo lugar. Agora dizem “na areia” e “na neve”.
- O nome do pet, branco, ficava pouco legível no céu da neve (contraste de 2,6 a 3,0). O alto do cartão escurece um pouco mais só ali: 3,7 a 4,3. O lugar mais claro que já existia, o Quintal, tem de 2,6 a 3,1.
- Em todas as casas, o cartão tinha embaixo um fio de um ponto com o alto da figura repetido. A ilustração agora vai até a borda.
- No pé da casinha, na areia e na neve, sobravam borrões da cor do chão um pouco acima da base. A areia e a neve agora encostam no pé dela, nas cinco casinhas.
- A dica de primeira visita podia cobrir o recado de um botão tocado logo na chegada. Agora espera.

## O que não muda
As seis ilustrações que já existiam (iguais, byte a byte), corpos, pelagens, movimentos, roupas, comidas, brinquedos, preços, moedas e compras. `professor.html` e `avaliacoes.html` são os da referência. Nada em descanso, cronômetros, alarmes, notificações, conta, sincronização, dados de alunos ou Financeiro.

## Blocos
| Página | Bloco | O quê |
|---|---|---|
| `index.html` | `ap-student-mascot-model` | os três lugares na lista da loja |
| `index.html` | `ap-mascot-homes` | imagens de espera dos três; leitura das ilustrações comprimidas; borda do cartão e alto da Neve |
| `index.html` | `ap-pet-jogo` | os três lugares entram na lista de compras guardada no aparelho |
| `cadastro.html` | `ap-mascot-home-assets` | as nove ilustrações, agora comprimidas |
| `cadastro.html` | `ap-pet-jogo-runtime` | motor do pet |
| `cadastro.html` | `ap-pet-corpos` | os mesmos nove corpos, mais comprimidos |

Nenhum bloco removido, nenhum componente compartilhado. Fora dos blocos, só a abertura de `ap-mascot-home-assets`, com as marcas de compressão que as outras ilustrações já usam.

## O salto dos alunos: da 1.12.402 para a 1.12.418
O site do aluno está na 1.12.402. Quem atualizar recebe de uma vez o pet das versões 1.12.412 a 1.12.415 (Brincar em 3D, comidas, brinquedos, roupas, cores e casinhas) mais esta. Comparado bloco a bloco:
- `index.html`: mudam só seis blocos do pet, e entra o `ap-pet-jogo`;
- `cadastro.html`: muda só o bloco das ilustrações das casas, e entram o motor e os corpos;
- `avaliacoes.html`: idêntica.

O site no ar foi baixado e é igual, byte a byte, ao que o repositório monta para a 1.12.402: a publicação não leva nenhuma outra mudança junto.

**Peso.** `cadastro.html` vai de 8,66 para 11,63 MB (6,9 → 9,4 MB trafegados); `index.html`, de 4,14 para 4,17 MB (2,4 MB trafegados). São uns 12 MB por aluno, uma vez; nas aberturas seguintes o navegador usa a cópia dele.

**Abertura**, com o processador quatro vezes mais lento (mediana de 5, no computador): o aplicativo abre no mesmo tempo (0,9 s) e o desenho do pet aparece 0,4 s depois (2,7 → 3,1 s).

**Limite do Firebase.** O site está no plano gratuito, com 10 GB de tráfego por mês; passando disso, há um prazo curto e o Firebase tira o site do ar até o mês seguinte ([página oficial](https://firebase.google.com/docs/hosting/usage-quotas-pricing), lida pela busca). A 12 MB por aluno, cabem mais de 800 downloads completos por mês. O uso atual só aparece no console, em Hosting → Uso, e não foi conferido.

## Testes
Dados fictícios, em navegador, com placa de vídeo simulada. **Nenhum aparelho físico.**

Todas no pacote final (SHA-256 no alto) ou no motor que está nele.

| Prova | Vezes | Resultado |
|---|---|---|
| Lugares novos no aplicativo: loja, cartão, Brincar nos três, sol, aparelho lento, página estragada, versão anterior e tela do professor (`pet-cenarios-418`, nova) | 3 | 112, 112 e 112 de 112 |
| Site do aluno saindo da 1.12.402 com treinos, moedas e compras guardados (`atualizar-site-chrome.cjs`, nova) | 3 | 20, 20 e 20 de 20 |
| Pet 3D dentro do aplicativo, 21 cenas | 1 | 202 de 202 |
| Roupas nas poses do cartão | 1 | 211 de 211 |
| Cartão, conta, carinho, comida, roupa e volta da versão anterior (`pet-jogavel`) | 1 | **75 de 78**; as três, abaixo |
| Aplicativo no motor do Safari, três pets | 1 | 42 de 42 |
| Botão de sol e balão de vontade, na demonstração | 3 | 33, 33 e 33 de 33 |
| Lista de lugares, luz, troca e chão, na demonstração | 1 | 90 de 90 |
| Casinhas, na demonstração, em nove lugares | 3 | 175 de 175, somadas |
| Oito tamanhos de tela, de celular a tablet, em pé e deitado, na demonstração | 3 | 104, 104 e 104 de 104 |
| Casinhas sem navegador: todo pedido em toda etapa de entrar e sair | 1 | **11.678 de 11.679**; a falha, abaixo |
| Obrigatórias do repositório | 1 | verificador aprovado; autoteste 47 de 47; mecanismo real, 302 verificações; Android, 18 de 18; funcionalidades sem falha; raiz com 130 arquivos conferidos |

### O que reprovou
- **Olhar que gira o chapéu (`pet-jogavel`, duas medidas).** A prova pede mais de 8 quadros do gesto e contou 5 e 8 com outras três baterias rodando na mesma máquina. Sozinha, passa 8 de 8 em três voltas, na 1.12.418 e na 1.12.415.
- **“O registro do pet não ganhou campo novo” (`pet-jogavel`, uma medida).** A prova é anterior às cores das roupas: `dyes` entrou na 1.12.413, com registro, e ela reprova igual na 1.12.415. Esta versão não cria campo nenhum.
- **Casinhas sem navegador, uma medida.** A capivara filhote, no Quintal, comeu, cochilou e só voltou a andar aos 224 s; o limite da prova é 140 s. Não fica presa. É a mesma falha já registrada na demonstração do fim de tarde. A prova sorteia as situações e, com nove lugares na lista em vez de seis, passou a cair neste sorteio. Repetido o mesmo sorteio no motor da 1.12.415, o tempo é igual (223,85 s nos dois). Em 700 sorteios da mesma situação, os dois motores deram tempos idênticos, o maior de 125 s.

Nenhuma das três provas foi alterada.

## Limites e riscos
- Xiaomi e iPhone não testados. Em celular fraco, o jogo baixa a qualidade sozinho; no nível mais leve não há efeitos do chão nem vaga-lumes.
- iPhone com iOS anterior ao 16.4 (sem descompressor no Safari): o desenho do pet já não abre na 1.12.402, com o botão “Tentar carregar o pet”. Continua assim, sem o Brincar, e a ilustração da casa passa a ficar na versão borrada de espera. Simulado nas duas versões, sem erro de JavaScript em nenhuma.
- Sobram 73 mil bytes até o limite de 24 MiB. Outro bicho ou mais lugares pedem encurtar o motor ou subir o limite.
- Se o site voltar para a 1.12.402, quem comprou um lugar novo deixa de vê-lo. Ele volta sem custo, no mesmo aparelho, quando a versão nova voltar.

## Como reverter
- **Alunos:** Actions → “Publicar site do aluno” com `1.12.402`.
- **Aparelho do Tiago:** “Restaurar versão anterior”, ou importar a 1.12.415 assinada e, depois dela, as duas correções do catálogo em PDF.

Áreas de risco tocadas: pets.
