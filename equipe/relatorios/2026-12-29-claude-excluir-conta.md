# “Excluir conta” no Perfil do aluno (29/12/2026, Claude)

![Perfil com “Excluir conta” em penúltimo, primeiro aviso, segundo aviso e o recado depois de abrir o WhatsApp](2026-12-29-claude-excluir-conta.webp)

**No ar desde 29/12/2026**, a pedido do Tiago (“pode mesclar o 409 e publicar o site do aluno”). Nenhum pacote novo: a referência continua 1.12.418/524. Muda só a montagem do site do aluno.

## Publicação
#409, merge `869e62d`, “Publicar site do aluno” com `1.12.418`, execução 52552211187. Conferido no ar: `index.html` com SHA-256 `7b4c7a8a8fb7e7138dadce1795cd44fc112179b5b1c8425dc4b74b1c28173405`, igual ao do ensaio; `cadastro.html`, `avaliacoes.html`, `sw.js`, ícones e manifesto do app também iguais; `professor.html` responde 404. No site real, sem entrar em conta: a opção está em penúltimo e não há erro. A publicação saiu sem o campo “notas”, então o texto da versão em `/api/manifest` voltou ao resumo do próprio pacote.

## O que o Tiago pediu
“preparar o botão de pedir exclusão”, em penúltimo e discreto, com um aviso em letras grandes de que é permanente e sem recuperação, e, ao confirmar, outra mensagem perguntando se tem certeza.

## Como funciona
1. Perfil → “Excluir conta”, logo antes de “Sair da conta”. Ícone cinza; texto do mesmo tamanho das outras opções.
2. “Excluir a sua conta?”: permanente, sem recuperação. Cancelar ou Confirmar.
3. “Você tem certeza?”: diz que o pedido vai para o professor. Não ou Sim.
4. Abre o WhatsApp do professor com o pedido escrito, só com o nome do aluno, e lembra que falta tocar em enviar.

**O botão não apaga nada.** Quem apaga é o professor, pela exclusão definitiva do app dele, depois de confirmar quem pediu. Os textos dizem isso; prometer “sua conta foi excluída” seria falso. Discreto, mas legível: esconder a opção dificultaria um direito do aluno.

## Limites e pendências
- **Aluno bloqueado por atraso ou desligado** não chega ao Perfil: pede direto pelo WhatsApp.
- Sem WhatsApp do professor cadastrado, o app orienta a falar com ele e não abre nada.
- **O pedido só fica registrado na conversa do WhatsApp.** Não há lista de pedidos nem prazo no app.
- Falta confirmar com advogado: prazo de resposta, o que precisa ser guardado (pagamentos, por exemplo) e pedido de menor de idade. A política de privacidade ainda está em rascunho (#390 e #8 do cadastro).
- Falta conferir até onde a exclusão definitiva alcança (login, históricos, cópias): item aberto em `equipe/seguranca/CHECKLIST.md`.

## Testes
Site montado como na publicação, regras de verdade no emulador, login e dados fictícios. O WhatsApp não é aberto de verdade: o teste confere o endereço.

**Aparelho real:** Testado pelo Tiago no Android dele em 29/12/2026, com o app do aluno: abriu o WhatsApp no número dele, com o pedido e o nome escritos. **iPhone e motor do Safari sem teste.**

| Bateria | Resultado |
|---|---|
| Excluir conta, nova, no CI (`excluir-conta-chrome.cjs`) | 17 de 17 |
| Continuar conectado | 41 de 41 |
| Sem internet e cota | 41 de 41 |
| Hora do servidor | 27 de 27 |
| Alarme do descanso, ajuste de tela, distribuição, segredos | aprovados |
| Aviso de versão nova, instalar, sem piscar | 13, 14 e 19, sem falhas |

A primeira rodada achou um defeito, corrigido: Esc trocava a tela por trás e deixava o aviso aberto. Fora o que foi acrescentado, a página montada é igual, caractere a caractere, à que está no ar. Os testes de pacote não se aplicam: nenhum pacote mudou.

## Reverter
Desfazer o commit e publicar o site de novo. Nada fica guardado no celular nem no banco.
