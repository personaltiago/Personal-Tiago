# Implantação e reversão

## Estado atual

O histórico de leitura e publicação de 28/11 está em [Firebase observado](FIREBASE-OBSERVADO.md). Nesta conferência, nenhuma regra ou configuração foi alterada e nenhum teste de permissões foi executado com alunos reais. Não executar testes de carga, criar contas ou apagar dados em produção como substituto do emulador.

## Firebase

1. Entrar no projeto `agenda-personal-bdb58` com sua conta autorizada; nunca enviar senha, token ou chave em chat, commit ou PR.
2. [Comparar as regras ativas](#comparar-as-regras-ativas) com `firebase/firestore.rules` da revisão em análise. O arquivo `firebase/security/fixtures/firestore-observado-2026-11-28.rules` é uma amostra histórica anterior à publicação de 28/11. Usá-lo apenas nos testes de comparação histórica. Investigar caminhos legítimos ausentes antes de adotar o deny-by-default.
3. Executar os testes isolados de `TESTES.md`. Usar contas exclusivamente de teste em homologação para cadastro, login pendente/aprovado, aprovação, foto, treino e notificações.
4. Registrar a decisão de publicar e o diff das regras. O runner de testes usa somente o projeto demo em localhost; `firebase/publicar.sh` continua publicando apenas funções, não as regras.
5. Após publicação autorizada, conferir a versão ativa e os mesmos fluxos em homologação. Guardar evidência sem dados de alunos. Reversão: restaurar a versão anterior das regras no console, após avaliar se ela reabre acesso indevido.

Conferido em Authentication: mínimo 6 e máximo 4096, modo notificar, sem forçar upgrade no login; enumeração de e-mails protegida; E-mail/senha e Google ativados; cota exibida 100 inscrições/hora por IP; domínios localhost e os dois padrões do Firebase. Não alterar domínios ou desativar provedores sem identificar os clientes dependentes. A decisão sobre senha forte deve preservar login de contas existentes e compatibilidade do cadastro/reenvio (ver [Exigir senha forte](#exigir-senha-forte)). Configurar MFA na conta proprietária Google/GitHub e revisar IAM/recuperação/segredos fora do repositório.

App Check mostra a tela inicial “Começar”; não foi iniciado. A implantação precisa de registro dos clientes web e Android, provedor/chave apropriados e análise das métricas antes de enforcement. Ativar enforcement sem atualizar todos os clientes pode bloquear alunos legítimos. Não foi adicionada chave fictícia nem bypass. Limites de custo/alertas não são um teto automático de cobrança; configurar quotas aplicáveis e proteção de borda. O plano observado é Spark; nenhum upgrade, serviço pago ou compromisso financeiro foi realizado.

### Exigir senha forte

**Ligada em 29/12/2026 pelo Tiago**, depois do cadastro novo no ar, sem a troca forçada no login. Se um aluno antigo não entrar com a senha certa, voltar para “Notificar sobre a aplicação” e salvar. O texto abaixo descreve como estava antes.

Conferido em 29/12/2026, só leitura, no endereço público da política: 8 a 4096 caracteres, com maiúscula e minúscula, sem exigir número ou símbolo, **exigência desligada**. Nesse modo o Firebase aceita senha de 6. O cadastro (`cadastro-aluno.html` e `seguranca-cadastro.js`, aqui e no `agenda-personal-distribuicao`) passa a recusar senha fraca só para conta nova; quem já tem conta continua entrando com a senha que usa. A regra está escrita na página: se mudar no painel, mudar nos dois arquivos.

Ordem, para ninguém ficar sem entender a recusa:

1. Mesclar o cadastro novo no `agenda-personal-distribuicao` e conferir no ar que a regra aparece embaixo do campo da senha.
2. Firebase > Authentication > Configurações > Política de senha: escolher o modo que **exige** (“Require”), no lugar do que só avisa (“Notify”). **Não marcar a troca forçada no login** (“Force upgrade on sign-in”): quem tem senha antiga ficaria sem entrar até trocar. Os nomes em inglês são os da [documentação](https://docs.cloud.google.com/identity-platform/docs/password-policy); em português podem variar.

O cadastro que vem dentro do aplicativo (`cadastro.html` do pacote, aberto por `?cadastro=1`) ainda diz “Mínimo de 6 caracteres” e, com a exigência ligada, mostraria a recusa em inglês. O link que o professor envia não passa por ele. Corrigir na próxima versão de conteúdo.

### Comparar as regras ativas

Passo a passo simplificado, com a tabela das versões conhecidas: [COMPARAR-REGRAS-CLOUD-SHELL.md](COMPARAR-REGRAS-CLOUD-SHELL.md).

Na raiz de uma cópia revisada do projeto, use o Cloud Shell autenticado no projeto indicado, com acesso de leitura às regras. Confira o commit antes de executar.

```sh
git rev-parse HEAD
git status --short
npm ci --ignore-scripts --prefix firebase/functions
node equipe/seguranca/conferir-firestore.cjs --projeto agenda-personal-bdb58
```

O comando usa [getFirestoreRuleset](https://firebase.google.com/docs/reference/admin/node/firebase-admin.security-rules.securityrules) para ler a política do banco padrão. Não lê cadastros ou publica alterações. Registre a revisão, o horário UTC e os dois SHA-256. Nunca envie credenciais ou a saída de autenticação.

| Saída | Interpretação |
| --- | --- |
| 0 | O conteúdo do arquivo local coincide byte a byte com a política lida. |
| 1 | O conteúdo difere. O comando sinaliza se só mudaram finais de linha. Revise a diferença antes de decidir o que fazer. |
| 2 | A conferência foi inconclusiva. Confira o projeto, o ambiente, a fonte e a permissão de leitura. |

A comparação abrange um único arquivo de regras. Não atesta a configuração de Authentication, App Check ou IAM. O CI testa o comparador com dados sintéticos e não consulta o projeto real.

## Web e GitHub

O PR web é separado e aponta para `chatgpt/app-web`; contém instruções de rate limit e seus limites de cobertura. Não foi publicado no Sites. Exportar/construir e validar o artefato antes de uma futura publicação; preservar a revisão anterior para retorno.

No GitHub, conferir regras efetivas, bypass e revisões obrigatórias; exigir os checks de regressão e segurança e revisão para arquivos sensíveis. CODEOWNERS sozinho não impõe aprovação. O autor não consegue aprovar o próprio PR: se o proprietário também for o autor, definir revisor independente ou uma exceção documentada, sem prometer aprovação impossível. O novo CI não recebe chave de assinatura, não publica e não executa código de PR com `pull_request_target`. O mecanismo de assinatura automática não foi modificado. Mudar esse processo exige decisão específica, documentada, sobre publicação/assinatura.

## Backups e incidentes

`backup-seguro.html` protege um JSON exportado com AES-256-GCM, PBKDF2-SHA256/600000, salt de 16 bytes e IV de 12 bytes novos. Só funciona em contexto seguro; processa localmente e não grava senha. Senha perdida impede recuperação. A restauração cria novamente JSON legível, importado pelo fluxo existente. Verificar restauração com dados de teste antes de depender da ferramenta. Não apaga cópias nem altera backups existentes.

Em incidente: preservar evidências com acesso restrito, identificar origem/escopo, revogar sessões e credenciais afetadas quando aplicável, conter acessos e avaliar obrigações de comunicação com apoio jurídico. Não publicar dados pessoais no relatório do repositório. Não rotacionar API key pública ou apagar contas indiscriminadamente como medida sem diagnóstico.
