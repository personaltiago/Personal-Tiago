# Testes de backup e restauração dos dados (dados fictícios)

Proposta: `equipe/relatorios/2026-12-17-proposta-teste-backup-dados.md`. Este diretório cobre a parte do **aparelho**
(navegador / modo telefone). A parte da **conta** (cópia na nuvem, ponte, regras, área do aluno) fica no teste do emulador,
em PR separado.

## Isolamento

- Todos os dados vêm de `massa-ficticia.cjs`: nomes, CPFs (`000.000.xxx-00`), telefones, fotos e anexos inventados,
  gerados por semente fixa (o mesmo resultado em toda execução). Nenhum backup real entra no repositório.
- As páginas são servidas pelo Playwright em `https://t.local/` (interceptado, sem rede). **Qualquer outro endereço é
  bloqueado e reprova o teste** (`rede externa: 0` no fim da saída).
- O código testado é o do pacote de **referência** do manifesto (`APFullBackupCore`, `APNativeStore`, `APNativeMirror` e
  `APStudentDeletion`), sem nenhuma alteração. O Android é simulado por uma ponte falsa, como em
  `app-fonte/.../tests/verify_native_store.cjs`.
- Não usa Firebase, conta, chaves, aparelho nem a `main` para gravar. Não assina nem publica nada.

## Como rodar

```
node equipe/testes/backup-dados/backup-navegador.cjs [--relatorio saida.json] [--pacote outro.agenda.json]
```

Precisa do Playwright com Chromium (no CI: `testar-backup-dados.yml`). Leva cerca de 1 minuto.
Código de saída 1 = algum caso **falhou** (comportamento diferente do esperado). **Achados** não reprovam: são riscos ou
limitações do comportamento atual, registrados no relatório e no `equipe/ESTADO.md`.

## Casos

| Caso | O que confere |
|---|---|
| 01 | Ida e volta no mesmo aparelho: agenda, avaliações, documentos de treino, comprovantes Pix e PDFs iguais byte a byte |
| 02 | Restaurar num perfil limpo (outro aparelho) |
| 03 | Modo telefone: agenda gravada pela ponte do Android; backup criado nesse modo restaura igual |
| 04 | Recusa sem mexer em nada: arquivo adulterado, 1 byte alterado, truncado, de outro professor, chave não permitida, acima de 50 MB |
| 05 | Treino ou descanso ativo: criar recusado |
| E1 | Pagamento, avaliação e treino mais novos que o backup: a restauração os substitui (achado; a tela avisa) |
| E2 | Fotos, documentos, comprovantes e PDFs voltam iguais; sons do aparelho ficam fora (achado; a tela avisa) |
| E3 | Arquivo em texto claro e SHA-256 recalculável (achado) |
| E4 | Armazenamento cheio na agenda, nos anexos e no registro de recuperação: recusa e volta ao estado anterior |
| E4b | Armazenamento cheio ao criar: criar só lê |
| E5 | Tela fechada no meio da criação: nada muda, nenhuma recuperação pendente |
| E5b | Tela fechada no meio da restauração (parte dos anexos já trocada): ao reabrir, `recover()` volta exatamente ao anterior |
| E6 | Aluno excluído: marca local sobrevive; o motor de exclusão do app o remove (financeiro pago preservado); aparelho novo sem internet não tem marca (achado) |
| 10 | Backup criado pela 1.12.364 restaurado pela referência atual |
| 11 | 150 alunos, ~35 MB: sem perda; tempo medido |
| 11b | Acima de 50 MB: criar recusa sem omitir anexos |

Controle negativo (feito ao criar o teste): três defeitos injetados numa cópia temporária da referência (sem a volta ao
estado anterior; sem a conferência do SHA-256; sem gravar os comprovantes Pix) foram todos detectados.
