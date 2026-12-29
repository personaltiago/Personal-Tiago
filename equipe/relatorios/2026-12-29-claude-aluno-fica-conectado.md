# Aluno continua conectado depois de fechar o app (29/12/2026, Claude)

![Entrada por e-mail: hoje “Lembrar de mim” vem desmarcada; com a mudança, marcada](2026-12-29-claude-aluno-fica-conectado.webp)

**No ar desde 29/12/2026, 06:39 (Cuiabá)**, a pedido do Tiago. Nenhum pacote novo: a referência continua 1.12.418/524. Mudou só a montagem do site do aluno.

## Publicação
#403, merge `575fe39`, “Publicar site do aluno” com `1.12.418`, execução 52502717293. Conferido no ar:
- `index.html` com SHA-256 `3921e4586d60a3e286cba435972eb19767ba56e1fccd227de4b33c394daf39ee`. Os 15 arquivos fixos são iguais, byte a byte, aos do ensaio; no manifesto só muda a hora. `professor.html` responde 404.
- No site real, aberto como app instalado e sem entrar em conta: “Lembrar de mim” vem marcada em celular novo e em celular com o “não” da versão anterior guardado, a cópia para abrir sem internet já é a da versão nova, e o modo avião abre em 0,4 s. Nenhum erro.

## O que o Tiago pediu
“Ok”, à proposta de mesclar o registro da publicação de 28/12 (#402, mesclado) e de preparar esta mudança no login para ele aprovar antes de publicar. Mexer no login exige pedido específico: este é o pedido. Com o rascunho pronto, “S” à pergunta se podia mesclar e publicar.

## Por quê
O app só guarda o acesso de quem marca “Lembrar de mim”, que vinha desmarcada e só aparece na entrada por e-mail. O botão do Google, que é o principal, usa a mesma caixinha sem mostrá-la. Quem entrava por ele precisava entrar de novo toda vez que fechava o app, e o “abre sem internet” publicado em 28/12 não o alcançava.

## O que muda
| Situação | Antes | Agora |
|---|---|---|
| Entrou pelo Google, fechou e abriu | pede para entrar de novo | abre no treino |
| Entrou por e-mail sem mexer na caixinha, fechou e abriu | pede para entrar de novo | abre no treino |
| As duas, em modo avião | tela de entrada, sem o treino | abre no treino |
| Deixou ou quis “Lembrar de mim” desmarcada | vale só até fechar | vale só até fechar, e ela continua desmarcada nas próximas vezes |
| Entrou com cadastro ainda não aprovado, fechou e abriu | tela de entrada, sem explicação | tela de entrada com “Seu cadastro está aguardando a aprovação do professor.”; aprovado, abre direto |
| Conta do professor usada no app do aluno | com a caixinha marcada, fica guardada no celular | nunca fica guardada |

- **Quem já usa o app entra mais uma vez**, a última. O acesso de quem estiver com o app aberto na hora da troca não é prolongado sozinho.
- **Para sair:** Perfil → “Sair da conta”, como hoje. No botão do Google não há caixinha: não acrescentei uma, para não pôr mais uma decisão na tela inicial.
- **A escolha é uma só por celular** e vale para o e-mail e para o Google.

## Como foi feito
`site-aluno/fica-conectado.cjs`, um bloco de menos de 2 KB no `<head>` da página. Ele não troca nenhuma função do login: muda, uma vez por celular, o valor inicial que o próprio app lê para marcar a caixinha. Manter o acesso no aparelho é também o padrão do Firebase. A proteção da conta do professor é o único comportamento novo, e entrou porque, com a caixinha marcada de fábrica, o que era raro viraria regra.

## Testes
Site montado como na publicação, SDK do Firebase e regras de verdade no emulador, login e dados fictícios. **Nenhum celular testado.**

| Bateria | Resultado |
|---|---|
| Continuar conectado, novo (`fica-conectado-chrome.cjs`): Google, e-mail, quem já usava, app aberto na troca, desmarcou, saiu, não aprovado, desligado, excluído, conta do professor, recurso desligado | 41 de 41 |
| Motor do Safari (`sem-internet-webkit.py`), agora entrando pelo Google e por e-mail | 12 de 12 |
| Sem internet e cota | 41 de 41 |
| Hora do servidor | 27 de 27 |
| O que o site já tinha: instalar, guia do iPhone, tela sem piscar, aviso de versão, bloqueio por atraso, música no descanso, pet, distribuição, margem e alarme | aprovados |
| Raiz, verificador de regressão, funcionalidades, segurança | aprovados |

Os controles reprovam quando devem: sem o bloco, o Google só vale até fechar; sem a proteção, a conta do professor fica guardada, no Chromium e no motor do Safari. Tirando o bloco, a página montada é idêntica à que está no ar.

`mecanismo-real.py`, `testes-oficiais-android.py` e `verificar-pacote.cjs` são para pacote novo, e aqui não há.

## Limites
- A janela do Google não abre na bancada. O login recebe direto a credencial que ela devolveria; o que vem depois é o código de verdade. O navegador só deixa abrir a janela logo após o toque, e isso não mudou: ela é pedida 0,3 ms depois dele, como na versão anterior (Chromium, 16 toques em cada).
- Em celular emprestado, quem abrir o app vê a conta de quem entrou por último. É o caso de desmarcar a caixinha ou sair da conta.
- Celular com o armazenamento do app completamente cheio (5 milhões de caracteres) já não mostra o treino hoje; com a mudança, para na entrada.

## Reverter
`LIGADO = false` em `site-aluno/fica-conectado.cjs` e publicar de novo: a caixinha volta a vir desmarcada em todos os celulares, e quem já está conectado continua até sair da conta. **Não desfaça o commit:** sem o bloco, a caixinha continuaria marcada em quem já abriu esta versão, e a proteção da conta do professor sairia junto.
