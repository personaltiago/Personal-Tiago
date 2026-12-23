# Horário ocupado quando o aluno paga — 22/12/2026 (Claude)

## Pedido
Autorização do Tiago ("ORGANIZAÇÃO E CORREÇÃO DE HORÁRIOS", itens 2 a 5): conferir se o horário está ocupado antes de devolver as aulas de
quem paga; mostrar todos os choques, com dias e horários; permitir outro horário ou manter os dois, com confirmação; nunca perder, duplicar
nem condicionar o pagamento. PR em rascunho. **Sem mesclar, assinar, publicar ou gerar APK.**

## O defeito, reproduzido na 1.12.408
A mensalidade vence e as aulas saem da agenda (1.12.363): o horário fica livre. Se outro aluno entra nele, o pagamento avança o vencimento e as
aulas do primeiro voltam por cima: dois alunos no mesmo horário, dois despertadores, nenhum aviso. É o CONTROLE da cena 1.

## Como fica
| Situação | Resultado |
|---|---|
| Venceu | Aulas em pausa e horário livre, como hoje |
| Pagou, horário livre | Tudo volta, sem aviso. O que é gravado é idêntico ao da versão sem a correção |
| Pagou, horário ocupado | Pagamento gravado primeiro. Voltam os dias livres; os dias em choque ficam fora da agenda, sem despertador. O aviso lista todos, com dia, horário, aluno e minutos em comum |
| "Outro horário" | Dia e hora, com até 6 horários livres sugeridos. As aulas passadas continuam na agenda |
| "Manter os dois" | Confirmação com nomes e horários. Os dois ficam na agenda e no celular. Vale enquanto nenhum dos dois horários mudar, inclusive no mês seguinte |
| Fechou sem decidir | Nada volta em silêncio. Lembrete com "Resolver" no Painel e no perfil do aluno |
| O outro aluno mudou de horário ou saiu | A aula volta sozinha, com recado |
| Dois vencidos no mesmo horário | Fica com ele quem pagou primeiro; o aviso é do segundo |

![Aviso, Outro horário, lembrete no Painel e linha no perfil](2026-12-22-claude-horario-ocupado-previa.webp)

_Dados fictícios, tema Roxo Profundo 3D. Conferido também no Metal 3D TL e em 320, 360 e 390 px._

## Decisões
- **O código do pagamento não muda.** `commitFinanceChange` é só envolvido: grava, devolve o mesmo resultado, e a conferência vem depois. Um erro na
  conferência fica contido e não alcança o pagamento.
- **Um ponto só de conferência:** o começo de `syncNativeAlarms()`. Por ele passam a baixa manual, o Pix com comprovante, o vencimento corrigido no
  cadastro, a reativação de quem foi arquivado por falta de pagamento, a sincronização e a abertura do app. O Android já recebe a agenda conferida.
- **Mecanismo da reativação de arquivados:** foi reaproveitada a regra (`candidateConflict`, a mesma do formulário de aula e da reposição), não a tela.
  A tela mostra só o primeiro choque de cada aula, e cancelar nela impede a ação. Um pagamento não pode ficar preso a isso.
- **"Outro horário" começa na semana do primeiro choque**, para nenhuma semana perder nem dobrar aula. Data avulsa de uma série vira reposição, como na
  tela de reposição.

## Dados
- `state.lessonReturns = {hold, shared, past}`: chaves com ids, dias e horários, sem nomes. Vai junto com a agenda na sincronização e no backup.
- `agendaHorarioVolta_v1` (só no aparelho): quem estava em pausa, para reconhecer a volta mesmo se o app fechar no meio.
- Nenhum pagamento, comprovante, aluno ou histórico é reescrito. Aula só muda quando o professor escolhe "Outro horário".
- A área do aluno não tem aulas: o app do aluno não muda. Firebase, regras e formato da conta não mudam.

## Testes (dados fictícios, relógio fixo, Chromium)
| Pedido | Onde |
|---|---|
| Pagamento normal e atrasado, horário livre | tela 2: cinco casos comparados com a versão sem a correção; dados, agenda, alarmes e recado iguais |
| Horário ocupado | tela 1, com CONTROLE |
| Horários parcialmente sobrepostos | tela 3: 15 min em comum conta, aula encostada não |
| Múltiplos dias, aulas e alunos | tela 4: cinco choques num aviso só |
| Atendimento compartilhado | tela 5: cancelar não muda nada; a decisão vale no mês seguinte |
| Outro horário | telas 6 a 9: série, único dia, choque futuro, data avulsa |
| Fechar o aviso | tela 10: seis formas de fechar e reabrir o app; pagamento, agenda e celular iguais |
| Interrupção | tela 11: app morto logo depois do pagamento, no meio da escolha e sem espaço para gravar |
| Sincronização entre aparelhos | dez cenas com a sincronização real do app e uma conta fictícia que usa o validador da ponte: um paga e o outro resolve, sem internet nas duas ordens, os dois resolvem juntos, horários diferentes, aparelho sem a correção, resposta perdida, backup restaurado |
| Pagamentos, aulas e alarmes sem duplicar | em todas: o que o Android recebe é comparado com a agenda visível |

### Resultados com o arquivo final (SHA-256 `42ebf788172c18b783b043c48b64df753857cc6b8e33aa5e193a4d7448500e50`, 47.919 bytes)
| Prova | Resultado |
|---|---|
| Telas, 18 cenas (`horario-ocupado-chrome.cjs`) | 125 de 125 verificações |
| Dois aparelhos, 10 cenas (`dois-aparelhos-chrome.cjs`) | 65 de 65 |
| Agendas sorteadas (`sorteio-chrome.cjs`, sementes 21, 22, 24 e 31) | 1.200 agendas e 2.692 choques conferidos por força bruta, dia a dia: nenhum esquecido, nenhum inventado, nenhuma semana com aula perdida ou dobrada, celular igual à tela |
| Teste do teste (`defeitos-propositais.cjs`) | 32 de 32 defeitos colocados de propósito foram reprovados |
| Mecanismo real em Java (`mecanismo/rodar.py`) | 19 de 19: instala na 1.12.390, antes e depois da #365 e na referência; desinstalar devolve as páginas originais |
| Testes obrigatórios do projeto | verificador, autoteste (45 casos), mecanismo real (136), testes oficiais (18 de 18), funcionalidades e inicialização do aluno: aprovados |
| O que o CI roda neste PR | credenciais, backup (16 casos) e fumaça no navegador: aprovados aqui; a fumaça também com a correção aplicada, o que o CI não faz por padrão |

Com 90 alunos e 143 aulas, redesenhar o app passou de 37 para 41 a 43 ms, e montar a agenda do Android, de 13,5 para 16,7 ms (medianas, no computador de teste).
No celular não foi medido.

### Defeitos da própria correção achados pelos testes e corrigidos
1. Ao abrir, a conferência saía antes da hora (o app ainda verificava se havia backup pela metade) e não se repetia. Quem pagou e fechou o app no meio
   não era percebido. Agora repete no fim dessa verificação.
2. Com um backup restaurado e ainda não reunido com a conta, a conferência ficava desligada. Agora o pagamento feito nesse período é conferido.
3. Repor uma data e depois mudar o mesmo dia da série dava um código aleatório à aula cancelada. Dois aparelhos sem internet fazendo as mesmas mudanças
   ficavam com ela repetida depois de sincronizar. Agora o código sai igual nos dois.

## Limites e riscos
- **Xiaomi não testado.** Nenhum teste foi feito em aparelho.
- Aparelho do professor sem a correção continua mostrando os dois no mesmo horário. Instalar nos dois.
- Choques que já existem hoje na agenda não são mexidos. Só entram na conferência quando um dos dois alunos vencer e pagar.
- "Manter os dois" deixa dois despertadores no mesmo horário, um por aluno, como já acontece hoje.
- Ao abrir o app com algo pendente, o Android recebe a agenda antiga por um instante e a conferida logo depois.
- O aviso diário de vencidos continua dizendo que as aulas voltam com o pagamento (texto de outro bloco, não alterado).
- Aluno arquivado à mão segue o fluxo atual, com o choque na confirmação de reativar.

### Achados fora do pedido, que já existiam e não foram alterados
- Se dois aparelhos sem internet derem baixa no mesmo mês, ficam dois pagamentos no histórico (o vencimento avança uma vez só). Medido na versão atual, sem a
  correção. Corrigir mexe no Financeiro e pede autorização própria.
- No tema Metal 3D TL, a 390 px, a etiqueta "Presencial" aparece cortada em "Próximas aulas".
- O CI pula sem avisar o teste das marcas de exclusão: `testar-backup-dados.yml` procura um arquivo 1.12.386 que não está mais na raiz. Rodado à mão, o teste
  passa (13 de 13) com `MARCAS_CONTROLE` apontando para uma versão sem as marcas; sem isso, reprova 1 de 13 porque o controle padrão virou a referência atual.

## Instalar e reverter (depois de aprovada e assinada)
- Mais → Atualizações → “Importar pacote completo” (o botão “Atualizações por área” não aceita este arquivo). Não precisa de APK novo e não depende de nenhuma outra correção.
- **Reverter:** desinstalar só esta. As páginas voltam exatamente ao que eram. **Resolver antes os horários pendentes:** sem a correção, uma aula ainda
  pendente volta por cima da outra, como hoje. Aulas mudadas por "Outro horário" continuam no horário novo; as datas antigas do dia que mudou deixam de
  aparecer na agenda passada, mas os dados ficam guardados e voltam se a correção for reinstalada.

## Arquivos
- `AgendaPersonal-Agenda-Horario-Ocupado-Pagamento-Para-Revisar.agenda.json` (a correção) e `tools/horario-ocupado/` (fonte e gerador).
- Só `professor.html`: `ap-student-lesson-priority` e `ap-student-lesson-priority-css`, com acréscimo no fim. O que já havia nos blocos fica igual.
- `equipe/testes/navegador/horario-ocupado/` (telas, dois aparelhos, sorteio, defeitos propositais e mecanismo) e o registro em `equipe/canonico/`.
