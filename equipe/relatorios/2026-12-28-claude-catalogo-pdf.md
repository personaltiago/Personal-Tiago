# Baixar catálogo em PDF por grupo muscular — Claude — 28/12/2026

**Branch:** `claude/busy-feynman-98tex6`. **Correção:** `professor-catalogo-pdf` 1.0.0 (professor · exercícios), feita sobre a referência 1.12.413/519 e conferida de novo sobre a 1.12.414/520 e a 1.12.415/521 (bloco idêntico).

**Pedido do Tiago:** com a captura do botão “Baixar catálogo” marcado e o PDF “Agenda-Personal-Catalogo-por-Grupo” como modelo, que essa opção devolva o catálogo “desse jeito aqui organizado tudo certinho”.

## O que muda
O botão gerava um TXT. Passa a gerar o PDF do modelo, com o catálogo que está no aparelho na hora do toque e sem internet:
- capa com os grupos na ordem do corpo e a quantidade de cada um;
- lista de cada grupo, 20 por página, com abas;
- uma ficha por exercício: link, como fazer e observação;
- nomes, grupos, abas, rodapé e marcadores tocáveis; item em branco vira campo para preencher.

**Bloco:** só `ap-workout-export` (`professor.html`). Baixar a ficha do aluno e a frequência de treinos, no mesmo bloco, ficam idênticas.

## O que se perde
O TXT trazia ID, origem, campos alterados, categoria e grupos adicionais. O modelo não traz, e o PDF também não.

## Decisões além do modelo
- Texto que não cabe diminui de 14,2 até 11,8; se ainda não couber, continua em outra página, sem corte.
- Grupo fora da lista do app entra antes de “Sem grupo muscular”.
- Emoji sai; símbolo sem desenho na fonte vira equivalente (→ vira `->`).
- Inter e Manrope vão embutidas, reduzidas ao português (licença OFL, em `tools/catalogo-pdf/`): cerca de 50 KB.

## Verificado [V]
- Contra o PDF do Tiago: 690 fichas com o mesmo grupo e nome; em 486 o texto também é igual, e nelas todas as posições e tamanhos coincidem. Nas outras 204 o conteúdo difere, porque o teste usa o catálogo original do app, sem as edições do Tiago.
- `equipe/testes/navegador/catalogo-pdf/catalogo-pdf-chrome.cjs`: 33 de 33, com exercício criado e editado pelo formulário entrando no PDF (714 exercícios, 763 páginas, 1,77 MB, menos de 1 s no computador).
- Obrigatórios: verificador aprovado; 46 de 46 casos; mecanismo real 143; oficiais 18 de 18 (pacote de teste, referência + correção); funcionalidades aprovadas; raiz conferida.
- Ajuste no teste do mecanismo real (`RegressaoHarness.java`): na etapa “1.12.288 + correções da main”, ele exigia a 02 intacta e reprovou no CI, porque esta correção a continua. Passa a aceitar também “evoluída”, regra que o teste já usa depois do candidato. Sem candidato: 302 verificações, aprovado. Controle sem instalar a 02: reprovado, como deve ser.

## Hipóteses [H]
Xiaomi não testado: tempo de montagem, gravação em Downloads/Agenda Personal e preenchimento dos campos no leitor de PDF do aparelho.

## Dependência de versão
Instalar uma correção soma 1 à versão do aparelho. Instalar a 1.12.415 (pet) antes e esta depois. O próximo pacote completo precisa levar esta correção dentro, senão a retira. Sobre a 1.12.415, o conteúdo montado fica em 23,76 MiB (limite: 24).

## Como reverter
Atualizações por área → desinstalar “Baixar catálogo em PDF por grupo”. Volta o TXT; nenhum dado muda.

---

# Complemento: alongamento e mobilidade separados (`professor-catalogo-pdf-secoes`)
**Pedido do Tiago (28/12/2026):** “alongamento e mobilidade tem q ficar separados também”, classificados por grupo muscular.

- **O que muda:** o PDF tem três partes: Exercícios (599), Alongamento (60) e Mobilidade (55) no catálogo original. Cada capa tem abas com os totais e só os grupos daquela parte. “Todos os grupos” volta para a capa da parte; a ficha diz, por exemplo, “ALONGAMENTO / PEITO”.
- **Critério:** a categoria do exercício. Vazia, decide o nome que começa com “Alongamento” ou “Mobilidade”. Categoria escolhida ganha do nome. Musculação, Funcional, Cardio e sem categoria ficam em Exercícios.
- **O que se perde:** nada; os mesmos exercícios, em outra ordem.
- **Dependência:** exige a #393 instalada.
- **Verificado [V]:** Chromium 85 de 85 e testes obrigatórios.
- **Ajuste em `testar-verificador.cjs`:** a 02 (TXT) foi continuada pela #393; reimportá-la passa a ter de ser recusada, como já valia para a 01, e o controle “presente” usa a #393. 46 de 46. **[H]:** Xiaomi.
- **Reverter:** desinstalar só esta; volta o PDF da #393.
