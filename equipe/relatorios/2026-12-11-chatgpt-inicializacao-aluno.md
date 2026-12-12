# Inicialização do aluno — 11/12/2026

O site 1.12.367/473 interrompe a execução do bloco `ap-student-ui` com `ReferenceError: exLoadGoalText is not defined`. Consequentemente, `APstudentUI` nunca é criado e entrar na conta produz o erro de `APstudentUI.activate` mostrado no iPhone. A falha foi reproduzida nos logs do site publicado, sem acessar conta ou dados de aluno.

A atualização 1.12.368/474 adiciona somente a declaração local `let exLoadGoalText,exSetRowsMarkupBase;` no início desse bloco. Atribuir funções a nomes inexistentes em modo estrito era o defeito introduzido no 1.12.366 e herdado pelo 1.12.367. As demais páginas, estilos e marcação permanecem byte a byte iguais. Não muda autenticação Firebase, credenciais, armazenamento, descanso, classificação, cálculo das metas nem layout. O cartão Técnica continua oculto.

Base: referência assinada 1.12.367, SHA-256 `5717d41958ae49afbb7a5d5fb206e0f770174680f810e70afef751d54a48b7dd`. Pacote novo: SHA-256 `50cd137ed9657790bfdb9cea4b11aeb101819160c8fa7a17e3238298cbc3e30b`. Pacote completo necessário para substituir o conteúdo distribuído pelo site e atualizar a distribuição assinada, que não publica correções por área.

Dependências: `ap-student-ui`, `exSetRowsMarkup` e auxiliares já existentes da execução do aluno. Nenhum bloco compartilhado é alterado. Autorização individual por hash em `alteracoes-autorizadas/1.12.368.json`.

Verificação: teste de navegador com página completa, controle negativo 1.12.367, criação de `APstudentUI.activate`, ativação com aluno fictício, início do treino, metas por série 55/65/75 e ordem repetições/carga. Testes obrigatórios de regressão e atualização executados no CI; consultar o resultado do commit final do PR. Não representa teste em iPhone físico nem login real com Firebase.

Autorização: usuário autorizou mesclar/publicar a atualização dos alunos e relatou esta regressão após a publicação. O reparo mantém o escopo aprovado. Não se perde nenhuma funcionalidade. Reversão: nova versão superior com ajuste revisado; não republicar o 1.12.367 defeituoso, não desinstalar nem limpar dados dos aparelhos.
