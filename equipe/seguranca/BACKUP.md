# Backup da agenda (AP-007)

Serve para voltar atrás se um erro, a perda do celular ou um problema na conta apagar ou estragar a agenda. A conta sincronizada é outra cópia, mas acompanha as mudanças: o que for apagado no app sai dela também.

Refeito em 01/01/2027, com os textos da 1.12.434. Desde a 1.12.384 a senha é pedida pelo próprio aplicativo.

## Fazer

1. No app do professor, **Mais → Backup completo**. O primeiro toque seleciona o cartão; o segundo abre.
2. **Criar e salvar backup**, digitar a senha duas vezes (8 caracteres ou mais) e tocar em **Proteger e salvar**.
3. O arquivo fica em `Downloads/Agenda Personal`, com o nome `AgendaPersonal_Backup_<data>.json`.
4. **Guardar uma cópia fora do celular** (Google Drive ou computador). Só dentro do celular, o backup se perde junto com ele.
5. Guardar a senha em outro lugar. O app não a guarda: senha perdida, backup perdido.

Quando: antes de cada atualização e uma vez por semana. Manter as 4 últimas semanas e mais uma cópia por mês. Não apagar as antigas antes de conferir a nova.

## Conferir, sem restaurar

1. Na mesma janela, em “Restaurar arquivo”, tocar em **Escolher arquivo**, digitar a senha e tocar em **Abrir backup**. O campo “Repita a senha” pode ficar vazio.
2. Aparece “Criado em …”, com o número de alunos (contando os arquivados), treinos, avaliações, documentos, comprovantes e PDFs.
3. Fechar no **X**. Nada muda no app enquanto não tocar em **Restaurar os dados conferidos**.

## Restaurar de verdade

1. Antes, criar um backup do estado atual.
2. Abrir o arquivo como acima e tocar em **Restaurar os dados conferidos**. Os dados do aparelho são **substituídos** pelos do arquivo: o que foi registrado depois do backup sai deste aparelho.
3. Conferir alunos, financeiro e avaliações.
4. **Mais → Sincronizar.** A sincronização fica parada até essa revisão. O que é mais novo na conta continua lá; quando o mesmo dado mudou dos dois lados, o app pergunta qual fica.

Arquivo alterado, de outra conta ou com senha errada é recusado, e nada muda.

## O que já foi provado

| Data | O quê | Onde | Resultado |
|---|---|---|---|
| 01/01/2027 | Backup com senha, testado várias vezes pelo Tiago | aparelho dele | “realmente dá certo” (por escrito). Não disse se chegou a restaurar nem em outro aparelho |
| 01/01/2027 | Criar com senha, abrir, restaurar igual e recusar arquivo alterado, pela tela (`backup-protegido-384`) | 1.12.434, simulado | aprovado, 22 verificações |
| 01/01/2027 | Restaurar e sincronizar sem perder o que é mais novo na conta (`backup-base-sincronizacao-383`) | 1.12.434, simulado | aprovado, 82 verificações |
| 01/01/2027 | Abrir até o resumo e fechar no X: dados do aparelho iguais antes e depois | 1.12.434, simulado | igual |
| a cada PR que muda o manifesto | Ida e volta, aparelho vazio, backup antigo, interrupção no meio, 150 alunos (`equipe/testes/backup-dados`) | referência atual, simulado | 16 casos; aprovado na 1.12.434 |

“Simulado” é Chromium, com dados inventados e sem rede. Nunca teste com dados reais de alunos em produção. **Falta:** restaurar em outro aparelho.

## Limites

- Ficam fora do arquivo a senha e os sons personalizados do Android.
- Até 50 MB. Acima disso o app recusa, em vez de deixar anexo de fora.
- Não é automático.
- Um backup antigo pode mostrar de novo um aluno excluído até o app rodar a limpeza das exclusões (ver `ATENDER-EXCLUSAO.md`).
- Arquivos de antes da 1.12.384 não têm senha. `backup-seguro.html` continua servindo para protegê-los.
- Metas sugeridas, ainda sem decisão do Tiago: perder no máximo 7 dias e voltar em 1 dia.
