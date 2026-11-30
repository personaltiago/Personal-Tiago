# Verificação reproduzível — 28/11/2026

Sem alunos reais, credenciais de produção ou carga contra o serviço publicado.

| Verificação | Resultado local |
|---|---|
| `node --test equipe/seguranca/testes/*.test.cjs` | 7/7: entradas, erros, backup autêntico/adulterado, scanner |
| `node tools/atualizar-csp-cadastro.cjs --conferir` | Hashes dos scripts reais conferem |
| `node tools/verificar-segredos.cjs` | Zero achados de alta confiança no código disponível. Checkout esparso; não constitui auditoria de todo histórico/binários |
| `npm ci --ignore-scripts --prefix firebase/security` e `npm test --prefix firebase/security` | 13/13 grupos no emulador Firestore real, projetos demo locais, porta 8089, Java 21. Inclui comparação com política observada e fronteira UTF-8 de 650000 bytes |
| `npm ci --ignore-scripts --prefix firebase/functions` e `npm test --prefix firebase/functions` | 9/9 testes dos avisos e chamadas restritas ao professor |
| `NODE_PATH="$PWD/firebase/security/node_modules" node equipe/seguranca/testes/navegador.cjs` | Chromium: cadastro válido/inválido, erro redigido, limpeza da senha, CSP, viewport 390px, minutas e backup baixado/restaurado byte a byte |

Para navegador: após instalar dependências, executar `firebase/security/node_modules/.bin/playwright install chromium`. `CHROME_PATH` permite executável explícito. Na validação local foi usado Chromium headless em `/tmp/chromium`; o CI instala o Chromium do Playwright. SDK Firebase é substituído por módulos sintéticos por interceptação de rede; qualquer outra chamada externa faz o teste falhar.

As recusas PERMISSION_DENIED no log do emulador são esperadas nos testes negativos. O runner usa o emulador oficial 1.22.0, com SHA-256 fixado conforme o manifesto publicado no Firebase CLI 15.37.0, bind em 127.0.0.1 e projeto demo. Não instala o CLI nem suas dependências de publicação/servidor: a árvore npm dos testes ficou sem alertas no audit. A configuração não modifica `firebase/firebase.json` nem publica funções/regras. npm das funções rodou localmente no Node 24 com aviso de engine 22; CI usa Node 22 para esse job.

Após acesso ao console, a transcrição normalizada da política publicada foi testada em `demo-agenda-personal-security-baseline`, no mesmo emulador local, com autenticação e dados sintéticos. O teste confirma controles já existentes e caracteriza a diferença do escopo do professor. Não representa chamadas de ataque contra produção. A proposta preserva o cabeçalho JPEG da política observada e recusa um falso JPEG contendo base64 de SVG. O teste multibyte aceita exatamente 650000 bytes e recusa 650002 bytes mesmo com menos de 650000 caracteres.

`npm audit` nas funções e no projeto de testes: zero alertas na revisão. SDK do cadastro atualizado de 10.12.5 para 13.4.0. Os testes usam override fixado de `@grpc/grpc-js` 1.14.7 para corrigir alertas do cliente Node, validado contra o emulador. Isso não significa que todo aviso de auditoria seria explorável no navegador.

Os testes oficiais de pacote/APK não foram atribuídos a esta alteração: nenhum pacote, HTML embutido, código Android ou versão de conteúdo mudou. Não foi feito teste em Xiaomi, iPhone/Safari ou produção. A verificação de regressão existente continua no CI; a lista de testes web consta no PR e relatório próprios.


## Execução adicional no Android Studio ZIP — 30/11/2026

Foi iniciado `python3 tests/run_all.py` na cópia de fonte Android 1.208/conteúdo 1.12.269 (não canônica). Passaram até o ponto de interrupção: preparação de assets, conferência de release, inventário de fontes, cadastro por link, séries/bi-set, drag reorder, agenda, disponibilidade, financeiro, round-trip PDF, link do painel, voltar do shell, proteção de salvamento, cartão de armazenamento, espelho nativo e símbolo do app.

O conjunto **não terminou**: `tests/verify_native_store.cjs` não conseguiu iniciar o Chromium do Playwright, pois o executável headless compatível não está instalado neste ambiente; o Chromium de sistema disponível é um wrapper sem o binário alvo. Os testes posteriores do runner não foram executados. Nenhum dispositivo físico foi usado. Não há teste dinâmico de YouTube, ponte Android, criptografia, APK ou dados de produção nesta execução.

## CI do PR documental — 30/11/2026

No CI do commit `57f604b4`, `avisos` e `seguranca` passaram. `regressao` falhou no teste oficial `verify_availability.cjs`: 17 de 18 testes passaram; a asserção esperava `LIVRE`, mas o HTML amostrado apresentava `SEM PRÓXIMAS DATAS`. O erro precisa de diagnóstico; não foi alterado teste nem comportamento para mascará-lo. Até resolver, o conjunto de CI não está verde.