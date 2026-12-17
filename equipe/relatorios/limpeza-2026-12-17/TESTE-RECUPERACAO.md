# Teste de recuperação integral dos backups — 17/12/2026

Teste feito num espelho do repositório (`git clone --mirror`) numa cópia de trabalho, **sem apagar nada** e sem escrever no
GitHub. Serve para provar que o procedimento do PLANO.md recupera tudo antes de qualquer remoção. A cópia que vale como
backup deve ser feita no computador do Tiago, com os mesmos comandos.

## Resultado

| Verificação | Resultado |
| --- | --- |
| Espelho completo (`--mirror`): branches, PRs (`refs/pull/*`) e tags | 786 refs, 828 MiB de pacote |
| Bundle único (`git bundle create --all`) | 868,5 MB, 787 refs (786 + HEAD) |
| `git bundle verify` | "is okay", histórico completo, SHA-1 |
| Restauração a partir do bundle | 786 refs, **todos com o mesmo SHA** do espelho original |
| `git fsck --full` na restauração | sem erro |
| 99 `.agenda.json` da raiz extraídos do histórico (`git show <commit>:<arquivo>`) | **99 de 99 com o mesmo SHA-256** da auditoria |
| Releases: 142 assets, 140 tags, 5,75 GB | **todos com digest na API** |
| Releases: amostra baixada e conferida | cópia assinada 1.12.381 (`1b0b7a64…61da`) e APK 1.216 (`b812df62…6df862`): **digest igual** ao da API |

**Não testado:** baixar os 142 assets (5,75 GB). A conferência cobre digests e uma amostra de dois. Os demais só têm
digest na API, sem download. Confiança alta no procedimento; a cópia do computador do Tiago ainda não existe.

## Como repetir no seu computador (antes de apagar qualquer coisa)

```sh
git clone --mirror https://github.com/personaltiago/Personal-Tiago.git agenda.git
git -C agenda.git bundle create ../agenda-todas-as-refs-2026-12-17.bundle --all
git -C agenda.git bundle verify ../agenda-todas-as-refs-2026-12-17.bundle   # deve terminar com "is okay"
git clone --mirror ../agenda-todas-as-refs-2026-12-17.bundle agenda-restaurado.git
git -C agenda-restaurado.git fsck --full                                    # sem erro
diff <(git -C agenda.git for-each-ref --format='%(objectname) %(refname)' | sort) \
     <(git -C agenda-restaurado.git for-each-ref --format='%(objectname) %(refname)' | sort) && echo IGUAL
```

Guarde o `.bundle` fora do GitHub (disco externo ou nuvem pessoal) e não o publique: ele contém o histórico completo.

## Critério para liberar a etapa de branches

Só apagar depois de: (1) `bundle verify` com "is okay" no seu computador; (2) `diff` igual nos 786 refs; (3) um
`git show` de dois pacotes da raiz conferindo o SHA-256 da tabela `auditoria-pacotes.tsv`.
