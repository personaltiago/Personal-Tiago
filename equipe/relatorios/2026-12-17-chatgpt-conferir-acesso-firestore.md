# Acesso do aluno no Firestore — ChatGPT — 17/12/2026

Branch `chatgpt/conferir-acesso-firestore` sobre `619e8399`. A próxima etapa da manutenção após o cadastro é conferir o acesso sem alterar a política em uso. A versão do app permanece em 1.12.381, sequência 487. A proposta aguarda revisão.

## Resultado da verificação local

O teste em `firebase/security/test/firestore.test.cjs` registra um aluno fictício e confere se o professor o encontra na consulta de aprovação. A mesma sessão acompanha a mudança do campo `ativo` durante aprovação, suspensão e reativação. Cada leitura exige uma resposta do emulador.

| Estado | Resultado esperado e observado |
| --- | --- |
| Pendente | Consulta o próprio status. Não consegue se aprovar nem abrir os dados do treino. |
| Aprovado | Lê o treino, a evolução, a foto, o pedido de feedback e a sessão. Outra conta de aluno fica sem acesso a esses registros. |
| Suspenso | As cinco leituras e a resposta ao feedback são negadas. O cadastro permanece. |
| Reativado | Os cinco registros voltam intactos, o aluno pode responder ao feedback e a outra conta continua sem acesso. |

O ensaio verifica autorização de novas requisições. Não mede a persistência de cópias locais, o login real, o bloqueio financeiro ou a entrega de notificações. Em um ensaio complementar fora do CI, uma cópia do formulário da distribuição em Chromium gerou o cadastro para o emulador com autenticação simulada. O fluxo passou pela fila, aprovação, leitura, suspensão e reativação.

## Reprodução

- `npm test --prefix firebase/security` com dependências instaladas e Java 21 passou em 55 testes no projeto local de demonstração.
- `node --test equipe/seguranca/testes/*.test.cjs` passou em 50 testes, incluindo quatro para o novo comparador. Os testes usam respostas simuladas. Nenhuma credencial do projeto é necessária no CI.
- A ponte passou em 31 testes e os avisos em 9. O verificador de funcionalidades terminou sem falhas e manteve os dois avisos conhecidos sobre guardar a agenda no telefone.

O procedimento em [Operação](../seguranca/OPERACAO.md#comparar-as-regras-ativas) usa o SDK administrativo que já faz parte do projeto. No ensaio com transporte simulado, o SDK solicitou apenas a referência ativa e seu conteúdo por GET. A verificação da versão publicada exige uma sessão autorizada. O resultado do emulador, por si só, não comprova qual política está ativa.

## Impacto e reversão

A alteração se limita ao teste, ao comparador de leitura, aos seus testes e à documentação. Nenhum bloco do app, regra, workflow, conta, chave, APK ou arquivo de atualização foi alterado. Não há instalação. Para descartar a proposta, fechar o rascunho. Após eventual integração, reverter o commit em novo PR sem restaurar uma política antiga no Firebase.
