# Validação final do PR #323 (1.12.383) — 17/12/2026

**Só validação.** Nada foi mesclado, assinado, publicado ou distribuído. Todos os testes usam **dados fictícios**, em ambiente
isolado (Chromium sem rede externa, emulador do Firestore local). Nenhuma conta real, produção ou dado de aluno foi tocado.

## Pacote
- `AgendaPersonal-1.12.383-Backup-Restaurado-Nao-Apaga-Conta-Para-Revisar.agenda.json`, 21.830.135 bytes
- SHA-256 `5deb206df035308dc553f2e29ef2439df752eb66e99045dcdfee72e2eea91c1c`
- Base: referência 1.12.382/488 (impressão 077c2578…). Versão 1.12.383, sequência 489.
- Único bloco alterado: `ap-teacher-sync-core` (`a81d61e9…` → `c4232e3c…`), só em `professor.html`.

## O que corrige
Num mesmo aparelho, restaurar um backup e sincronizar apagava da conta o que foi feito depois do backup e devolvia em silêncio
valores editados ao antigo. Agora, ao confirmar a sincronização, a base da última sincronização vira a **interseção** com os dados
restaurados (por id e por campo); a base nova é gravada e relida **antes** de qualquer consulta ou envio. Se isso falhar, a
sincronização é bloqueada com aviso e nada é enviado.

## Resultados (commit 03692c5)
| Verificação | Resultado |
| --- | --- |
| `verificar-pacote --modo pr` | aprovado (só o bloco autorizado mudou) |
| `testar-verificador` | 46/46 |
| `mecanismo-real` | aprovado |
| Testes oficiais Android | 18/18 |
| `verificar_funcionalidades` | aprovado |
| `conferir-raiz`, manifesto, relatório | conferem |
| Emulador Firestore, candidato 1.12.383 | 70/70, sem `todo` |
| Emulador, referência 1.12.382 (controle negativo) | 68 passam + 2 `todo` (defeito reproduzido) |
| Teste do backup no aparelho (#320) contra 1.12.383 | 16/16, 0 pedidos externos |
| Chrome, fluxo real dos botões Restaurar/Sincronizar | **APROVADO: 82 OK, 0 falhas, 3 INFO** |
| Controle negativo no Chrome (página 1.12.382) | reprova (32 verificações) |
| Volume (150 alunos, ~560 KB) | `apRestComum` 56 ms, idempotente, 0 conflitos indevidos |

Cenários do Chrome: fluxo real; toque duplo; falha ao abrir o IndexedDB; falha ao gravar; interrupção na preparação; interrupção
na consulta (com reabertura); aparelho novo.

## Limites conhecidos (não escondidos)
1. Item apagado **depois do backup e antes da última sincronização** volta junto com o backup (não há marca de exclusão).
2. Em aparelho novo, sem base, item apagado na conta volta (INFO nos testes; igual ao 1.12.382).
3. Bloqueio de até 3 min ao fechar o app no meio da sincronização é comportamento anterior (lease no IndexedDB); tratado em PR próprio (Web Locks).
4. **Não testado em WebView/Xiaomi nem iPhone.** Só Chromium. Validação em aparelho depende do Tiago.

## Arquivos modificados
`tools/gerar-383.cjs`, `tools/backup-base-sincronizacao-383/funcoes.js`, `equipe/canonico/alteracoes-autorizadas/1.12.383.json`,
`gerar-manifesto.cjs`, `status-pacotes.json`, `manifesto.json`, `INVENTARIO.md`, `equipe/ESTADO.md`,
`firebase/security/test/backup-restauracao.test.cjs`, `equipe/testes/navegador/backup-base-sincronizacao-383/backup-base-chrome.cjs`,
o pacote `.agenda.json`.

## Reversão
- Antes de publicar: fechar o PR. Nada muda no app.
- Depois de publicado: pacote novo (sequência maior) com o bloco `ap-teacher-sync-core` da 1.12.382 (`git revert` do gerador). O
  verificador recusa pacote completo de sequência menor; instalar a 1.12.382 por arquivo no APK é aceito, mas **traz o defeito de volta**.

## Pendente
Merge, assinatura e publicação: só com autorização final do Tiago.
