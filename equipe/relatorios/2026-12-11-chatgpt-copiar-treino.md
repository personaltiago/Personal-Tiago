# Copiar treino entre alunos · 11/12/2026

O professor escolhe uma ficha ativa na tela Treinos, seleciona outro aluno e confirma a criação de uma ficha independente. A cópia permanece oculta até a liberação manual. Revisar nomes personalizados e técnicas. Não copiar cargas, metas individuais, textos livres, identificadores dos registros, execuções ou feedbacks. A ficha de origem e as anteriores do destino continuam intactas.

Correção independente professor-copiar-treino 1.0.0, SHA-256 fe66f2a859a29a075010bfdef328d1a1e9d10779c71cd5c040a3dfdb19fc91f0. Base de referência 1.12.368/474. Os blocos ap-workout-export-model e ap-workout-export-css em professor.html são iguais na base canônica 1.12.363 e na referência. A correção acrescenta o recurso ao módulo de exercícios preservando a exportação. Impressões antes e depois em equipe/canonico/alteracoes-autorizadas/professor-copiar-treino.json. Sem remoção, alteração compartilhada, mudança do site ou APK.

Reprodução com node tools/copiar-treino/gerar.cjs. O primeiro CI falhou ao simular a correção 02. O novo pacote preserva ap-workout-export integralmente. Repetir regressão completa no CI. Teste de interface dependente do Chromium no PR em 360 e 390 px. Sem teste em aparelho físico. Para reverter, desinstalar apenas a correção na central. Fichas já criadas permanecem. Mesclagem e assinatura aguardam autorização.
