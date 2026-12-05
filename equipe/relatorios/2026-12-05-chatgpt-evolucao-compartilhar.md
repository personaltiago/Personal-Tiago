# Evolução física do aluno · candidato 1.12.341/447

O gerador em `tools/evolucao-341/gerar.cjs` lê a referência 1.12.340 e verifica seu SHA-256. Ele modifica o resumo enviado pelo professor e as abas de avaliação em index.html. O envio inclui apenas os pontos do protocolo selecionado e o IMC. A interface usa os perímetros e a composição já disponíveis. Avaliações antigas continuam legíveis com os campos ausentes indicados por travessão.

Na revisão local, os 18 testes oficiais Android passaram. O mecanismo real de atualização passou em 246 verificações. O Chromium testou duas avaliações fictícias, JP3 e JP7, troca de data e de aluno, cinco abas e cinco larguras. O compartilhamento foi simulado com um File PNG real de 1080 × 1620. A aprovação visual final e o compartilhamento em aparelhos físicos continuam pendentes.

Para reproduzir, execute `node tools/evolucao-341/gerar.cjs` e `sha256sum -c tools/evolucao-341/SHA256SUMS` na raiz. O candidato pode ser gerado para revisão sem assinatura. Antes de promover para a raiz no fluxo de lançamento, classificar a versão, regenerar o manifesto/inventário, obter a revisão e aprovação do Tiago. Reversão do rascunho: descartar a proposta. A versão em produção segue 1.12.340.
