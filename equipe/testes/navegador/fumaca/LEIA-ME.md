# Fumaça de navegador

Abre as páginas reais do professor e do aluno em Chromium (360 e 390 px), com dados fictícios e sem rede.

    node equipe/testes/navegador/fumaca/montar-paginas.cjs /caminho/absoluto/paginas
    node equipe/testes/navegador/fumaca/fumaca.cjs /caminho/absoluto/paginas            # suíte
    node equipe/testes/navegador/fumaca/fumaca.cjs /caminho/absoluto/paginas --controle # controles negativos

`montar-paginas.cjs` parte da `referencia` do manifesto (SHA-256 conferido) e aplica as correções de `CORRECOES_PADRAO` pela regra do
UpdateAreaPatch; conflito reprova. Ao entrar uma correção nova que mexa em tela principal, acrescente-a ali e uma verificação em `fumaca.cjs`.
Cada verificação nova precisa de um defeito correspondente em `DEFEITOS` (controle negativo). Requer `playwright` (o CI instala; localmente use `CHROME=/caminho` se preciso).
