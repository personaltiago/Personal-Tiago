# Matriz de rastreabilidade — reestruturação (#226, #227) — 10/12/2026

Autorização: ordem de execução do Tiago (10/12, 08:12) e exigências complementares (09:11). Antes = `1c38e503`; depois do #226 = `d3870a37`; depois do #227 = `ddaa9007`.
Ambiente local: Linux, Node v22.23.5, Python 3.13.18. CI: GitHub Actions `ubuntu-latest`. Toda evidência abaixo é do commit indicado; nenhum relatório antigo foi reaproveitado.

## 1. Requisito → arquivo → teste → resultado → evidência

| # | Requisito autorizado | Arquivo(s) | Teste | Resultado | Evidência |
|---|---|---|---|---|---|
| R1 | Remover arquivos obsoletos sem uso | `AgendaPersonal_AndroidStudio.zip`, `AgendaPersonal_v1_4_AndroidStudio.zip`, `assinar-atualizacoes-agenda.yml` (raiz), `github/workflows/build-apk.yml`, `agenda-personal-cadastro-capa-v1.jpg/.png` | Busca de referências no repositório (com os `.agenda.json`), dentro do ZIP oficial e no repositório de distribuição | Nenhuma referência funcional (só a regra 5 da REGRAS, atualizada) | Commit `1ad8567`; busca local em 10/12 08:15 |
| R2 | #226 sem regressão | idem | CLAUDE.md §3 (verificador, testar-verificador 45/45, mecanismo real 247, 18/18 oficiais, funcionalidades, manifesto, inventário, raiz), segredos, segurança 39/39 | Aprovado; 2 avisos de funcionalidades que já existem em `1c38e503` | `1ad8567`, execução local 10/12 08:15; CI `regressao` |
| R3 | Projeto Android descompactado | `app-fonte/AgendaPersonal_AndroidStudio/` (166 arquivos) | SHA-256 por arquivo: ZIP em `1c38e503` x pasta em `ddaa9007` | 166/166 idênticos; 66/66 pastas | `equipe/relatorios/2026-12-10-app-fonte-integridade.md`; conferência repetida em 10/12 09:15 |
| R4 | ZIP montado com o mesmo nome | `tools/montar-zip-android.py`, `.gitignore` | `--conferir` contra o ZIP original; clone limpo | Igual (232 entradas) | Clone novo do GitHub de `ddaa9007`, 10/12 08:42 |
| R5 | Montagem determinística | `tools/montar-zip-android.py` | 4 montagens em 2 clones limpos | SHA-256 `2a047d12…867c` nas 4; mesma ordem de entradas | `f47574c`, 10/12 08:20 |
| R6 | Script recusa entrada indevida | `tools/montar-zip-android.py` | 10 casos negativos (chave .jks, local.properties, __pycache__, build/, backup, .csv, fora do projeto, maiúsculas duplicadas, falta de obrigatório, ZIP reenviado) + arquivo não versionado | 10/10 recusados; arquivo não versionado fica fora do ZIP | Execução local 10/12 08:19 |
| R7 | Bytes preservados (fim de linha) | `.gitattributes` (`app-fonte/** -text`) | Contagem de CRLF no original | 13 arquivos com CRLF, preservados (bytes iguais) | Relatório de integridade |
| R8 | APK A (ZIP original) ≡ APK B (app-fonte) | `equipe/testes/comparar-apks.py` | Mesmo job, chave de teste, versionCode 1999, sem cache, `--rerun-tasks`; release e debug | Debug idêntico byte a byte; release: 525/525 entradas idênticas, só o bloco de assinatura difere; `verify_apk` aprovado | Execução 48545087088 (head `6545097`), comentário no PR #227 |
| R9 | Comparador não aprova falsamente | `equipe/testes/comparar-apks.py` | 9 APKs fabricados (DEX, entrada a mais, sem DEX, versão, permissão, minSdk, serviço, certificado, só assinatura) + badging vazio | 8 diferenças reprovadas, só-assinatura aprovado; badging vazio reprovado (após correção, ver §3) | Execução local 10/12 09:20 |
| R10 | 8 workflows: só o passo de montagem | `.github/workflows/{android-apk, assinar-atualizacoes-agenda, assinar-descanso-aluno, assinar-ficha-recolhivel, compilar-apk-teste, emulador-aviso-relogio, simular-descanso, verificar-regressao}.yml` | `git diff 1c38e503 ddaa9007` | Só o passo, mais o gatilho de 2 (ZIP → `app-fonte/**`) | Diff; tabela da auditoria no ESTADO |
| R11 | Merge não publica nada | idem | Gatilhos de push na main; execuções depois de `ddaa9007` | Nenhuma release, `android-apk` e `publicar-site-aluno` não rodaram; Pages rodou (rotina) | API: última release ainda `conteudo-48306262784-1` (09/12) e APK `android-1.215-…` |
| R12 | Checks no commit final | — | CI do PR #227 em `7ee9e41` | regressao, compilar, emulador, segurança, avisos: aprovados | Execuções 48546073316/323/337/389 |
| R13 | Arquivos funcionais inalterados | — | Comparação de todos os arquivos `1c38e503` x `ddaa9007` por categoria | 80 pacotes, site-aluno (17), firebase (25), ferramentas (112), testes (83), ponte (14), simulação (14), site da raiz (23): todos iguais. Canônico 1.12.363 `edd896bd…` e referência 1.12.364 `4392692b…` iguais | Execução local 10/12 09:16 |
| R14 | Sem reescrita de histórico / force-push | — | Pais dos merges | `d3870a3` = (`1c38e50`, `1ad8567`); `ddaa900` = (`d3870a3`, `7ee9e41`); push sempre fast-forward | `git log` |
| R15 | Reversível | — | — | `git revert -m 1 ddaa900` e `git revert -m 1 d3870a3`, em PR; o ZIP volta idêntico | ESTADO.md |
| R16 | Crescimento futuro menor | — | 20 versões reais do projeto guardadas como pasta | Média 4,3 KiB, máx. 18 KiB por atualização (antes ~5,8 MiB) | Medição local 10/12 08:47 |

## 2. Pendentes ou inconclusivos (a operação NÃO está 100% concluída)

| Item | Situação | Classificação |
|---|---|---|
| Simulação do descanso depois do merge (execução 48547094843) | Compilou do ZIP montado e rodou no emulador, mas o script termina sempre com `exit 0` e o resultado não é gravado (push do robô barrado pela regra da main). **Resultado não conferido.** | Deficiência do próprio teste e da infraestrutura, anterior a esta operação |
| `assinar-descanso-aluno` / `assinar-ficha-recolhivel` falharam | Trava de regressão recusou correções de 11/11; nada assinado. Reproduzido em `1c38e503` com o ZIP original | Não é defeito do app nem desta mudança; workflows sem uso (pendência independente) |
| Teste no aparelho | Não feito. O APK de teste usa chave de teste e não instala sobre o oficial sem desinstalar | Limitação do Android (assinatura) |
| PRs antigos que mexem no ZIP (#94, #64, #56, #29) | Terão conflito; o #56 traz `compilar-relogio-teste.yml` sem o passo de montagem | Pendência independente |
| Comparação de APK com o comparador corrigido | Não repetida no CI (custaria ~4 min). A igualdade do minSdk está coberta pela linha "Badging completo: igual" da execução 48545087088 | Inconclusivo só para a linha minSdk isolada; coberto pelo badging completo |

## 3. Falha encontrada nos próprios testes
`comparar-apks.py` procurava o minSdk pelo prefixo `sdkVersion`, mas o `aapt2` escreve `minSdkVersion`: a linha "minSdk" comparava duas listas vazias e mostrava "igual". Não houve aprovação falsa (o badging completo era comparado e reprovaria), mas a linha era enganosa. Corrigido no PR #228: prefixo certo e reprovação quando pacote, minSdk, targetSdk, permissões ou manifesto vierem vazios.

## 4. Consumo de infraestrutura
- Jobs desta operação: ~35 a 45 min de Actions (repositório público: sem cobrança de minutos em runners padrão).
- Artefato `APKs-A-e-B-TESTE-nao-instalar`: 136 MiB, expira em 17/12/2026 (7 dias). Os demais artefatos dos workflows já existentes não mudaram.
- Permanente: um passo de ~1 s de montagem por execução dos 8 workflows; nenhum workflow novo ficou (o temporário de comparação saiu antes do merge).
- Política de retenção do repositório: não consultável por esta sessão (API bloqueada).
