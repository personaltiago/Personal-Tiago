# Proposta: teste integral de backup e restauração dos dados da agenda — 17/12/2026

**Só proposta.** Nada foi implementado nem executado. Usa **exclusivamente dados fictícios**, em ambiente isolado, sem acesso ao
Firebase de produção, a alunos reais ou ao aparelho do Tiago. Não muda app, conteúdo, regras, Firebase, APK nem assinatura.

Separação pedida pelo Tiago:
- **Código-fonte e pacotes** (repositório, releases): coberto por `limpeza-2026-12-17/TESTE-RECUPERACAO.md`.
- **Dados dos alunos e do professor**: esta proposta.

## 1. Onde os dados ficam hoje (levantado no conteúdo 1.12.381)

| Camada | O que guarda | Onde |
| --- | --- | --- |
| Agenda local do professor | `agendaPersonalTL_v1`: alunos (com fotos), aulas, pagamentos, despesas, recibos do financeiro, fichas, treinos finalizados, histórico, perfil do professor | `localStorage` do WebView |
| Modo telefone | a mesma agenda, gravada pelo app nativo | `APNativeStore` (arquivo no aparelho) |
| Espelho nativo | cópia da agenda com hash, para recuperar se o WebView perder os dados | `APNativeMirror` |
| Anexos | avaliações (`tiago-lima-avaliacoes-v1`), documentos de treino, comprovantes Pix, relatórios PDF | IndexedDB |
| Preferências e progresso | preferências de sincronização, progresso do treino, relógio | `localStorage` (chaves por professor) |
| Cópia da conta | agenda inteira do professor, em revisões | Firestore `professor/{uid}/agenda/atual` + `revisoes/{rev}/partes` |
| Área do aluno | treino atual, evolução, foto, pedido de feedback, sessões | Firestore `usuarios/{uid}/…` |
| Exclusões | marcadores e ids excluídos | Firestore `exclusoes/{uid}`, `professor/{uid}/excluidos` |

O **backup completo** do app (`APFullBackupCore`, botão "Criar e salvar backup") gera um arquivo JSON `format: 1`,
`appId: com.tiagolima.agendapersonal.backup`, com o dono (`owner`), as chaves permitidas do `localStorage`, as 4 bases do
IndexedDB e um **SHA-256** do conteúdo. Limite de 50 MB. Na restauração ele confere o dono, o SHA-256, as chaves permitidas e
a forma da agenda, recusa restaurar com treino ativo e marca "pendente de sincronizar" antes de reunir com a conta.

**Risco a confirmar (confiança média):** o projeto observado está no plano Spark. Sem faturamento, o Firestore não tem
exportação gerenciada; não há, portanto, cópia de segurança do lado do servidor além das revisões da cópia da conta.
A recuperação depende do arquivo de backup do professor e dessas revisões.

## 2. Ambiente isolado

- Chromium (Playwright) carregando as páginas do pacote de referência (1.12.381) a partir de arquivo local, com a ponte
  `Android` simulada, como já fazem `tests/verify_native_store.cjs` e os testes de `equipe/testes/navegador/`.
- Firestore **emulador** com projeto `demo-…` (o mesmo de `firebase/security`), regras de `firebase/firestore.rules`.
- **Rede bloqueada** para tudo que não seja `localhost` (o teste falha se houver qualquer pedido para fora).
- Contas e uids fictícios; nenhum uid real além do UID público do professor que já está nas regras.
- Evidência guardada sem dados (contagens, SHA-256, resultado de cada caso).

## 3. Massa de dados fictícia

Gerador determinístico (semente fixa), versionado no repositório, sem dado real:

- 3 perfis: pequeno (5 alunos), típico (60), grande (300 alunos, perto de 50 MB).
- Cada aluno com: cadastro e foto (JPEG sintético), aulas na semana, mensalidade paga, pendente, atrasada e sem mensalidade,
  despesas e recibos Pix (imagem sintética), ficha com exercícios e vídeo, treinos finalizados com cargas, avaliações com fotos
  e medidas, relatório PDF sintético, progresso de treino, relógio.
- Casos de borda: nome com acento e emoji, aluno arquivado, aluno excluído, dupla, cardio, campos vazios.

## 4. Casos de teste

| # | Caso | Critério de aprovação |
| --- | --- | --- |
| 1 | Ida e volta local: criar backup → apagar tudo → restaurar | agenda, chaves e as 4 bases iguais item a item; SHA-256 de cada seção igual |
| 2 | Restaurar em perfil limpo (outro "aparelho") | igual ao caso 1 |
| 3 | Modo telefone (`APNativeStore` ativo) | agenda gravada pelo nativo e conferida; espelho em dia |
| 4 | Arquivo adulterado (1 byte), truncado, de outro professor, com chave não permitida, acima de 50 MB | **recusado** sem mexer em nada |
| 5 | Treino ou descanso ativo | criar e restaurar recusados com a mensagem |
| 6 | Restaurar e sincronizar com a cópia da conta (emulador) | marca pendente; sincronização reúne; conflito pede escolha |
| 7 | Recuperar só pela cópia da conta (sem arquivo) | agenda reconstruída das revisões, igual à última gravada |
| 8 | Aluno excluído depois do backup | restaurar o backup **não** recria o aluno na conta nem libera o acesso dele |
| 9 | Área do aluno depois da restauração do professor | treino, evolução, foto, feedback e sessões do aluno intactos e isolados |
| 10 | Backup criado por versão anterior (1.12.364) restaurado na 1.12.381 | aceito e igual, ou recusado com mensagem clara |
| 11 | Volume grande (300 alunos) | tempo e memória medidos; sem perda |
| 12 | Interrupção no meio da restauração | `recover` retoma ou volta ao estado anterior, nunca meio a meio |

Cada caso compara **antes e depois** por conteúdo (não só contagem) e registra o SHA-256 de cada parte.

## 5. Fora do escopo (precisa de decisão ou de aparelho)

- Teste no aparelho (Xiaomi): manual, com conta de teste, só depois dos casos acima passarem.
- Qualquer leitura ou escrita no Firebase de produção.
- Exportação gerenciada do Firestore (exige plano pago).

## 6. Entrega proposta (só com autorização)

1. PR em rascunho com o gerador da massa fictícia e os casos 1 a 5 (só navegador, sem Firebase).
2. Segundo PR com os casos 6 a 12 (emulador do Firestore).
3. Workflow só de leitura (`contents: read`), sem segredos, rodando os dois em PR.
4. Nenhuma mudança no app: se um caso reprovar, o defeito é registrado e corrigido em PR separado, com autorização.
