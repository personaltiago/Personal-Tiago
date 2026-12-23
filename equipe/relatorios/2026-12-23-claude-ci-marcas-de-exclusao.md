# CI: o teste das marcas de exclusão volta a rodar e passa a impedir a mesclagem — Claude — 23/12/2026

Branch / commit / versão: `claude/clever-albattani-ea2aod`; nenhum pacote, nenhuma versão nova.

Pedido do Tiago (23/12/2026): "Pode preparar a correção do Marcar pago e abrir o PR", em resposta à pergunta sobre abrir um PR em rascunho com a correção do GitHub. O defeito é o item 3 do relatório de auditoria que ele enviou no mesmo dia.

Arquivos e blocos alterados: `.github/workflows/testar-backup-dados.yml`, `.github/workflows/verificar-regressao.yml` e `equipe/testes/exclusoes-intencionais/modelo-marcas.test.cjs`. Nenhum bloco `ap-*`.

O que se perde (se algo): nada. O CI fica cerca de 25 s mais longo por pacote completo.

Verificado [V]:
- O passo antigo, com a raiz atual, escrevia "nada a testar" e terminava em verde.
- O passo novo, com o texto exato do YAML: referência e 1.12.410 aprovadas, 33 de 33 cada; correção por área ignorada com aviso.
- Reprovam: pacote sem o filtro das marcas; cada um dos três defeitos corrigidos na 1.12.410, recolocados um a um; a 1.12.382; um arquivo truncado; um arquivo de teste ausente (27 de 33); um teste pulado (32 de 33). Também reprovam o controle ausente e o controle que já tem as marcas.
- No GitHub, no commit `2439441`: "Verificar regressão do conteúdo", execução 51344429872, aprovada.

Aprovado [A]: abrir o PR em rascunho. A mesclagem depende do Tiago.

Hipóteses [H]: nenhuma.

Áreas de risco tocadas: nenhuma do app. O fluxo que assina não muda.

Como reverter: desfazer o commit.
