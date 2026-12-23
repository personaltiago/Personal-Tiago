# “Marcar pago” vai para a conta na hora — Claude — 23/12/2026

Branch / commit / versão: `claude/baixa-na-hora`; correção por área `pagamentos-baixa-na-hora` 1.0.0 sobre a referência 1.12.410/516 (SHA-256 `5b22becce123bb75c6046f7a68537d802fe622d0ce747eaa7894a00fd6da6047`).

Pedido do Tiago (23/12/2026): "Pode preparar a correção do Marcar pago e abrir o PR", em resposta à pergunta: "Posso preparar a correção do "Marcar pago" no Financeiro, em rascunho, sem assinar nem instalar, e abrir um PR em rascunho com a correção do GitHub?"

Arquivos e blocos alterados: `professor.html / ap-pix-receipt`, com acréscimo no fim (`tools/baixa-na-hora/trecho.js`). O código do pagamento que já existia no bloco não muda. No teste da sincronização leve, duas linhas o tornam importável por outros testes; os roteiros dele são os mesmos.

O que se perde (se algo): nada.

## Decisões
- **Um ponto só.** As quatro ações passam por `commitFinanceChange`. Avisar ali cobre todas, inclusive quando chamadas pelo aviso de horário ocupado (#368), sem tocar em cada botão.
- **Avisar, não enviar.** O trecho chama `APTeacherSync.changed()`, o mesmo aviso de `save()`: espera 0,9 s, junta mudanças seguidas num envio só e respeita as proteções que já existem (backup restaurado à espera, sem conta, recuperação em andamento). Enviar na hora ganharia 0,9 s e dobraria envios quando a ação grava duas vezes.
- **`null` não avisa.** É o que `commitFinanceChange` devolve quando nada foi gravado.
- **Correção por área, não pacote.** O bloco pertence à área Pagamentos; dá para desinstalar só ela.

## Verificado [V]
Dados fictícios. A versão sem a correção passa pelos mesmos passos e é o controle.

| Cena (`baixa-na-hora-chrome.cjs`) | Resultado |
|---|---|
| As quatro ações, pelos botões reais | na conta em 1,0 a 1,1 s; controle: só na consulta de 30 s |
| Baixa no celular, app fechado 2 s depois, outro aparelho aberto | já aparece paga, um pagamento, nenhum conflito; controle: em aberto, e a segunda baixa gera conflito |
| Cancelar, sem espaço, mensalidade diferente da gravada, substituição cancelada | nada gravado e nenhum pedido à conta |
| Dados gravados, mensagens e agenda enviada aos alarmes | iguais aos da versão sem a correção |
| Sem internet | fica no aparelho e chega uma vez só quando a conexão volta |
| Backup restaurado à espera de “Sincronizar agora”; sem conta | nada é enviado |
| Três baixas em menos de 1 s; baixa no meio de outro envio | todas na conta, uma vez cada |
| Horário ocupado (#368) | o aviso abre e a baixa chega à conta com ele aberto |
| Defeitos de propósito: não avisar, avisar sem ter gravado, perder a resposta da gravação | os três acusados |

Com o código real do app (`mecanismo/rodar.py`), sobre a 1.12.410 e a 1.12.390: instala, muda só `professor.html`, recusa reimportar, recusa bloco diferente e, ao desinstalar, devolve exatamente as páginas de antes (12/12).

Fechar ou minimizar o app 0,4 s depois da baixa: ela não chega a sair e vai quando o app volta, sem esperar os 30 s. Com 1,6 s, já está na conta.

Aprovado [A]: preparar o rascunho e abrir o PR. Mesclar, o que dispara a assinatura, e instalar dependem do Tiago.

Hipóteses [H]: o tempo do envio no aparelho depende da internet e do tamanho da agenda dele. Não foi medido; a conta do teste responde sem demora de rede.

Áreas de risco tocadas: financeiro.

Como reverter: antes de mesclar, fechar o PR. Depois de instalada, desinstalar só esta correção em Mais → Atualizações.
