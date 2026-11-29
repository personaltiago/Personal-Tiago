# Implantação e reversão

## Estado registrado em 29/11/2026

As regras Firestore foram versionadas no PR #72 e a publicação da política `firebase/firestore.rules` foi registrada em 28/11/2026 em `equipe/ESTADO.md`: commit de origem `d89993ee81ee11ecf6f62613cef60d3269f5b0f5`, SHA-256 `0828de9289abbeb3291960747642a371eda0a4ff5903f77b81be35779226bdd9`. O texto ativo foi copiado do console e comparado com o arquivo testado; essa é a última observação documentada, não uma confirmação em tempo real nesta revisão. O PR #72 não alterou credenciais, plano nem outras configurações. Não houve teste com alunos reais. Antes de qualquer nova publicação, reconferir a regra ativa, comparar o diff e obter autorização específica. Não executar testes de carga, criar contas ou apagar dados em produção como substituto do emulador.

## Firebase

1. Entrar no projeto `agenda-personal-bdb58` com sua conta autorizada; nunca enviar senha, token ou chave em chat, commit ou PR.
2. Reconfirmar que as regras ativas não mudaram desde a observação registrada. A transcrição normalizada está em `firebase/security/fixtures/firestore-observado-2026-11-28.rules`; ela contém política, sem registros de alunos ou segredos. Comparar com `firebase/firestore.rules`; investigar caminhos legítimos ausentes antes de adotar o deny-by-default.
3. Executar os testes isolados de `TESTES.md`. Usar contas exclusivamente de teste em homologação para cadastro, login pendente/aprovado, aprovação, foto, treino e notificações.
4. Registrar a decisão de publicar e o diff das regras. O runner de testes usa somente o projeto demo em localhost; `firebase/publicar.sh` continua publicando apenas funções, não as regras.
5. Após publicação autorizada, conferir a versão ativa e os mesmos fluxos em homologação. Guardar evidência sem dados de alunos. Reversão: restaurar a versão anterior das regras no console, após avaliar se ela reabre acesso indevido.

Conferido em Authentication: mínimo 6 e máximo 4096, modo notificar, sem forçar upgrade no login; enumeração de e-mails protegida; E-mail/senha e Google ativados; cota exibida 100 inscrições/hora por IP; domínios localhost e os dois padrões do Firebase. Não alterar domínios ou desativar provedores sem identificar os clientes dependentes. A decisão sobre senha forte deve preservar login de contas existentes e compatibilidade do cadastro/reenvio. Configurar MFA na conta proprietária Google/GitHub e revisar IAM/recuperação/segredos fora do repositório.

App Check mostra a tela inicial “Começar”; não foi iniciado. A implantação precisa de registro dos clientes web e Android, provedor/chave apropriados e análise das métricas antes de enforcement. Ativar enforcement sem atualizar todos os clientes pode bloquear alunos legítimos. Não foi adicionada chave fictícia nem bypass. Limites de custo/alertas não são um teto automático de cobrança; configurar quotas aplicáveis e proteção de borda. O plano observado é Spark; nenhum upgrade, serviço pago ou compromisso financeiro foi realizado.

## Web e GitHub

O PR web é separado e aponta para `chatgpt/app-web`; contém instruções de rate limit e seus limites de cobertura. Não foi publicado no Sites. Exportar/construir e validar o artefato antes de uma futura publicação; preservar a revisão anterior para retorno.

No GitHub, conferir regras efetivas, bypass e revisões obrigatórias; exigir os checks de regressão e segurança e revisão para arquivos sensíveis. CODEOWNERS sozinho não impõe aprovação. O autor não consegue aprovar o próprio PR: se o proprietário também for o autor, definir revisor independente ou uma exceção documentada, sem prometer aprovação impossível. O novo CI não recebe chave de assinatura, não publica e não executa código de PR com `pull_request_target`. O mecanismo de assinatura automática não foi modificado. Mudar esse processo exige decisão específica, documentada, sobre publicação/assinatura.

## Backups e incidentes

`backup-seguro.html` protege um JSON exportado com AES-256-GCM, PBKDF2-SHA256/600000, salt de 16 bytes e IV de 12 bytes novos. Só funciona em contexto seguro; processa localmente e não grava senha. Senha perdida impede recuperação. A restauração cria novamente JSON legível, importado pelo fluxo existente. Verificar restauração com dados de teste antes de depender da ferramenta. Não apaga cópias nem altera backups existentes.

Em incidente: preservar evidências com acesso restrito, identificar origem/escopo, revogar sessões e credenciais afetadas quando aplicável, conter acessos e avaliar obrigações de comunicação com apoio jurídico. Não publicar dados pessoais no relatório do repositório. Não rotacionar API key pública ou apagar contas indiscriminadamente como medida sem diagnóstico.
