# Segurança — Agenda Personal

Revisão original de 28/11/2026; estado atualizado em 29/11. Base original: `main` em `a5cbe9d1c89b38cb8509cb5dc0ea3aaa5fe96b62`; servidor web em `chatgpt/app-web`, `7a0df1bd4496f5ff06cbd3a08ca41ac3a2470e4c`. PR #72 foi integrado à `main` (commit `316e85724966b7a66369f2362bc1d828882f2b5e`); o job GitHub Pages `deploy` concluiu com sucesso no run `46304756410`. PR #73 foi integrado à branch `chatgpt/app-web`, sem publicação do site web nesta revisão. A auditoria original não acessou dados reais nem alterou pacotes ou chaves.

## Resultado e limite

O cadastro passa a validar entradas, limitar mensagens a textos conhecidos e aplicar CSP com hashes dos scripts reais. As regras propostas bloqueiam leitura entre alunos, autoaprovação e alteração de perfil/professor. Há testes no emulador real do Firestore, navegador com Firebase simulado, proteção opcional de backups exportados e CI sem segredos.

**Atualização após acesso ao console em 28/11:** as regras publicadas foram lidas integralmente pela interface autenticada e comparadas com a proposta. Já bloqueiam leitura entre alunos, autoaprovação, troca de perfil/professor pelo aluno e acesso do aluno pendente ao treino. A ausência de regras no repositório era uma lacuna de evidência/versionamento, não prova de acesso indevido em produção. Não foi demonstrado vazamento. Nenhuma regra ou configuração foi alterada no console.

A versão observada permite ao UID fixo do professor ler e gravar qualquer perfil em `usuarios`; a proposta restringe esse escopo aos alunos vinculados e preserva o documento próprio. A comparação também corrigiu a proposta para manter dois controles já publicados: limite do payload por bytes UTF-8 e prefixo JPEG `/9j/`. Detalhes, configuração Auth e estado App Check: [FIREBASE-OBSERVADO.md](FIREBASE-OBSERVADO.md).

## Os 12 riscos do guia

| Risco | Evidência / tratamento | Situação residual |
|---|---|---|
| Segredos no frontend | Chaves Firebase são configuração pública; scanner procura credenciais de alta confiança sem imprimir valores | Scanner não prova ausência de segredo; histórico Git, ZIP/APK completos e IAM não auditados integralmente |
| Entradas sem validação | Validador do cadastro + allowlist de campos/tipos/tamanhos nas regras; backend web já limita corpos e schemas | Formato de nascimento nas regras não substitui validação completa de data; demais telas exigem revisão contínua |
| SQL injection | Não há SQL nos fluxos de cadastro/Firestore/Worker examinados | Sem teste de serviços não inventariados |
| Prompt injection | Não identificado processamento por LLM nesses fluxos | Não aplicável ao escopo examinado, sem garantia sobre integrações futuras |
| XSS | Cadastro usa textContent, valida nome e impõe CSP por hash; injeção inline bloqueada no Chromium | Não certifica todas as telas importadas; style-src inline preservado por compatibilidade |
| IDOR/BOLA | Regras ativas já isolam alunos; transcrição reproduzida no emulador. Proposta restringe adicionalmente o escopo do professor | Nenhum teste invasivo com contas reais; IAM/Admin SDK ignora regras de clientes |
| SSRF | Worker usa destinos fixos Firebase e recusa redirecionamentos nas chamadas com credenciais | Downloader de APK oficial e outros caminhos devem manter allowlists; não testado por carga externa |
| Senhas / backups | Cadastro não grava senha no Firestore nem exibe SDK errors; ferramenta AES-GCM para JSON exportado | Não criptografa retroativamente localStorage, IndexedDB, R2 ou cópias antigas; Auth exige configuração operacional |
| DoS/DDoS | Limites de corpo já existentes; Worker proposto com rate limit por conta/escopo | Fallback vale por isolate; binding nativo/edge e quotas precisam de configuração. Firebase lookup ocorre antes da limitação por conta |
| Rotas administrativas | UID fixo do professor, testes negativos em APIs e funções; enumeração de e-mails já protegida no Auth | MFA da conta proprietária, recuperação, IAM e proteção efetiva de branches não verificados nesta sessão |
| Bots | Tratamento de excesso de tentativas e adaptador de rate limit na API | CAPTCHA/App Check e proteção pré-autenticação não ativados; dependem de registro/configuração e compatibilidade dos clientes |
| Mensagens de erro | Cadastro usa catálogo seguro; Worker retorna erro genérico com identificador e log sem corpo/token/stack | Cobertura dos componentes alterados, sem afirmar ausência de todos os erros sensíveis no aplicativo |

## Componentes preservados

Nenhum `.agenda.json`, cronômetro, descanso, alarme, treino, financeiro, mascote, chave de assinatura ou APK foi alterado. O workflow de assinatura automática permanece como estava: um pacote na raiz da main ainda pode disparar assinatura. CODEOWNERS identifica revisores, mas só bloqueia alterações se as regras do GitHub exigirem revisão.

O manifesto Android examinado já declara `allowBackup=false` e `usesCleartextTraffic=false`; isso não equivale a criptografia de backups exportados, nem a teste de um APK instalado. O servidor web foi lido integralmente por acesso direto ao fonte, incluindo o arquivo de aproximadamente 11 MB que a integração não retornava.

## Evidências e operação

Consulte [TESTES.md](TESTES.md), [MATRIZ-DE-PERMISSOES.md](MATRIZ-DE-PERMISSOES.md), [OPERACAO.md](OPERACAO.md), [LGPD.md](LGPD.md) e [CHECKLIST.md](CHECKLIST.md). Não é possível dar uma nota defensável à segurança dos dados em produção sem concluir as pendências de acesso/configuração.

Fontes primárias: [regras por campo](https://firebase.google.com/docs/firestore/security/rules-fields), [emulador Firestore](https://firebase.google.com/docs/firestore/security/test-rules-emulator), [política de senhas](https://firebase.google.com/docs/auth/web/password-auth), [App Check web](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider), [rate limiting Workers](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [direitos dos titulares — ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares).


## Revisão adicional — fonte Android e player (30/11/2026)

A cópia de fonte recebida como `AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip` identifica Android 1.208, conteúdo 1.12.269 e sequência 375. Ela não corresponde à referência canônica 1.12.316/422. O tamanho da cópia inspecionada também difere do ZIP homônimo listado na raiz da `main`; portanto esta leitura não certifica o conteúdo exato do arquivo atual do repositório.

- `YouTubePlayerPage` usa a IFrame Player API oficial (`https://www.youtube.com/iframe_api`) com ID de vídeo validado. `YouTubeVideoActivity` e `InlineYouTubePlayer` usam WebViews separados, sem ponte JavaScript Android; file/content access é desativado nesses players. Não encontrei código de download ou redistribuição no caminho inspecionado e não encontrei bloqueio de anúncios. Não foi feita inspeção de tráfego em execução.
- **Ponto a verificar, sem violação confirmada:** `YouTubePlayerPage` configura `playerVars.controls=0`, que oculta os controles padrão. Os prints fornecidos pelo responsável mostram o título e canal do vídeo, marca Shorts, ação de compartilhar com link original e os controles próprios de reproduzir/pausar, repetir, som e tela cheia. Isso sustenta a escolha de uma interface simples e não justifica trocar para `controls=1` automaticamente. Ainda falta confirmar na fonte canônica se legendas e configurações continuam acessíveis ou se o link/título abre a experiência completa do YouTube. Só alterar se esse teste demonstrar bloqueio de recurso padrão; preservar a interface leve. A política permite controles personalizados sem conflito, mas proíbe bloquear recursos padrão. Fontes: https://developers.google.com/youtube/terms/developer-policies-guide e https://developers.google.com/youtube/player_parameters.
- `MainActivity` injeta uma ponte Android ampla no WebView local. A navegação externa do quadro principal é encaminhada ao sistema e `LocalPages.allowFrame` aceita apenas páginas locais do app e about:blank/srcdoc. Os WebViews de vídeo remotos não recebem essa ponte. Ainda falta teste dinâmico negativo que prove que página/remoto não alcança a ponte em todos os caminhos de navegação.
- `NativeStore` e `NativeMirror` persistem JSON legível em arquivos internos; `localStorage` também mantém dados em modo legado. O manifesto declara `allowBackup=false`, mas isso não cifra dados em repouso. Não foi implementada criptografia local nem integração de criptografia de ponta a ponta para backup/restauração. Isso exige desenho de chave e migração retrocompatível; não fazer migração em dados reais sem teste isolado.
- A cópia fonte examinada não foi editada. A escolha de manter `controls=0` permanece provisória até confirmar, na fonte/versão canônica, acesso às funções padrão; não aplicar `controls=1` sem testar a experiência.