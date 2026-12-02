# Site do aluno (Firebase Hosting, plano gratuito)

Decisão do Tiago (01/12/2026): APK só para o professor; aluno só pelo site instalável. Detalhes no documento do projeto
`claude/decisao-area-do-aluno-no-site-2026-12-01.md`.

- `montar.cjs <pacote.agenda.json> [saída]`: copia o `index.html` do pacote (sem alterá-lo) e injeta o bloco do site
  `ap-site-aluno-entrada`. O site deve ser montado só a partir de pacote **assinado** da cadeia.
- Etapa 1 (01/12, em revisão): entrada só para aluno, com o mesmo visual do app. Título "Área do aluno", botão principal
  "Entrar com o Google" e "Entrar com e-mail e senha" (há alunos com essa conta). Sem o cartão "Professor".
- Ainda não feito: hospedagem no Firebase, publicação pelo APK, instalação pela tela inicial, tela acesa no treino e as adaptações
  web do site atual (login, Firebase, descanso).
