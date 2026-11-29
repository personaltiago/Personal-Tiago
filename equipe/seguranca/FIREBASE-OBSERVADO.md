# Firebase observado — 28/11/2026

## Publicação das regras do Firestore — 28/11/2026

Após a autorização de continuidade do Tiago, foi publicada somente a política `firebase/firestore.rules` do commit `d89993ee81ee11ecf6f62613cef60d3269f5b0f5` (PR #72). Os quatro checks desse commit estavam aprovados antes da aplicação. SHA-256 do arquivo: `0828de9289abbeb3291960747642a371eda0a4ff5903f77b81be35779226bdd9`.

Antes da publicação, a política ativa continuava sendo a de 14/11, compatível com a transcrição preservada em `firebase/security/fixtures/firestore-observado-2026-11-28.rules`. Após clicar em Publicar, o console marcou a nova versão com estrela e exibiu “Hoje • 7:09 PM”, sem alterações pendentes. Esse horário é transcrito da interface; seu fuso não foi certificado. O texto integral copiado do editor ativo corresponde exatamente ao texto inserido da política testada.

Projeto `agenda-personal-bdb58`, banco `(default)`. A restrição do professor aos perfis vinculados está aplicada. O PR #72 foi integrado à `main`; o PR #73 foi integrado a `chatgpt/app-web`, sem publicação desse site nesta revisão. Não houve assinatura de conteúdo nem mudança de Authentication, App Check ou plano. Não foram lidos ou alterados cadastros reais. Os 13 grupos do emulador usam dados sintéticos e não substituem a validação dos clientes instalados em produção.

Reversão: a versão anterior de 14/11 permanece no histórico do console e na fixture acima (SHA-256 `6356e1f59b03aa3125171fd1c000b176529ab2dd79faedc1e499010930e38390`). Reaplicá-la restaura também o acesso amplo anterior do professor aos perfis; avaliar a causa antes de reverter. Permanecem pendentes site, App Check, proteção de borda contra abuso, IAM/MFA e dados operacionais/jurídicos de privacidade. As seções anteriores descrevem o momento anterior à publicação.

Verificação pela interface autenticada, após o usuário concluir o acesso. Projeto `agenda-personal-bdb58`, banco `(default)`. Fontes de configuração, sem exportar cadastros, fotos, tokens ou dados de alunos. Nenhuma regra, provedor, domínio, política de senha, cota ou plano foi alterado. Nenhum teste de autorização foi feito com contas reais.

## Regras

Console: `https://console.firebase.google.com/project/agenda-personal-bdb58/firestore/databases/-default-/security/rules`. A versão marcada com estrela era exibida como “nov. 14, 2026 • 9:56 AM”; o fuso dessa indicação não foi certificado. O editor foi lido em trechos com sobreposição verificada de 44 e 47 linhas. A transcrição normalizada de 107 linhas está em `firebase/security/fixtures/firestore-observado-2026-11-28.rules`; SHA-256 da transcrição: `6356e1f59b03aa3125171fd1c000b176529ab2dd79faedc1e499010930e38390`. Não é o identificador/hash fornecido pelo servidor Firebase.

| Controle | Política observada | Proposta após comparação |
|---|---|---|
| Aluno ler/gravar perfil de outro | Negado | Negado |
| Autoaprovação, troca de perfil ou professor pelo aluno | Negado | Negado |
| Aluno pendente | Lê próprio status e só altera foto válida; não lê treino | Preservado |
| Professor em perfis | UID fixo pode ler e escrever qualquer perfil | Restringe aos vinculados e ao próprio documento; impede apagar o próprio perfil |
| Professor em treino atual | Exige aluno vinculado; gravação exige ativo e schema | Preservado; studentId ganha limite de 200 caracteres |
| Limite do payload | 650000 bytes UTF-8 | Preservado; corrigido na proposta, que antes contava caracteres |
| Foto de cadastro | JPEG, prefixo `/9j/`, até 120000 caracteres | Prefixo preservado; remoção por string vazia permitida na proposta |
| Coleções não previstas e tokens push via cliente | Negados | Negados explicitamente |

O teste da transcrição demonstra o comportamento com dados sintéticos; não é evidência de invasão real. O acesso amplo do professor é o escopo publicado, não acesso anônimo nem acesso de aluno. Não há fundamento para classificar o isolamento atual como um vazamento confirmado.

## Authentication e proteção de aplicativos

| Item | Observado |
|---|---|
| Plano do projeto | Spark, sem upgrade nesta tarefa |
| Provedores | E-mail/senha e Google ativados |
| Proteção contra enumeração de e-mails | Marcada/ativada |
| Política de senha | Mínimo 6, máximo 4096; modo notificar; sem requisitos de classe de caracteres; sem forçar upgrade no login |
| Cota de inscrição | Console exibe 100 novas contas/hora por IP |
| Domínios autorizados | localhost, agenda-personal-bdb58.firebaseapp.com, agenda-personal-bdb58.web.app |
| Vinculação de contas | Mesmo e-mail vinculado; observado, não alterado |
| MFA de usuários do app | Tela oferece upgrade para Identity Platform; não foi habilitado nem testado |
| App Check | Página `https://console.firebase.google.com/project/agenda-personal-bdb58/appcheck` mostra a tela inicial “Começar”; não foi iniciado |

A MFA dos usuários Firebase não informa se a conta Google/GitHub proprietária usa segundo fator. O domínio do site web não constar nessa lista não comprova falha de e-mail/senha; a autorização de domínio é relevante aos fluxos correspondentes, como OAuth. Não foram acrescentados domínios especulativos.

## Próximas ações concretas

Revisar e aprovar separadamente a publicação das regras propostas e uma política de senha compatível com contas existentes. Para App Check: registrar os clientes necessários, implementar o SDK/provedor nos clientes, homologar e observar métricas antes de exigir tokens. O código atual não deve receber enforcement que bloqueie os aparelhos instalados. Rate limit de borda, IAM, recuperação, retenção e revisão jurídica permanecem no checklist; nada disso foi marcado como concluído apenas pelo login no console.
