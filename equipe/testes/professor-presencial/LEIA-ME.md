# Protótipo do modo presencial do professor (21/12/2026)

Relatório: [`equipe/relatorios/2026-12-21-claude-prototipo-professor-presencial.md`](../../relatorios/2026-12-21-claude-prototipo-professor-presencial.md).

Só protótipo: nada aqui é pacote, nada é assinado nem publicado, e o Firebase real não é usado. Dados fictícios.

| Arquivo | Para quê |
|---|---|
| `../../../tools/professor-presencial/modo-presencial.js` | O modo presencial: nada gravado, só treinos e presenciais, ficha sem edição, telas escondidas sem redesenho. |
| `../../../tools/professor-presencial/montar.cjs` | Monta a página: `professor.html` da referência do manifesto (pacote completo + complementos, SHA-256 conferidos) + o modo. `--saida` fora do repositório. |
| `presencial-chrome.cjs` | Chromium: 14 conferências no protótipo e controle (referência sem o modo) que tem de reprovar em 8. |
| `../../../tools/professor-presencial/montar-site.cjs` | Versão de teste publicada: alunos de exemplo, ícone roxo, Cores, Relatório e Recomeçar. |
| `site-chrome.cjs` | Chromium: 11 conferências na versão de teste. |
| `medir-presencial.cjs` | Chromium com CPU 4×: abertura, volta do bloqueio (ficha aberta e treino ativo), iniciar treino e marcar série, no APK (ponte e conta falsas), na referência no navegador e no protótipo. `--json` grava o resultado. |
| `resultados/rodada-1.json`, `rodada-2.json` | Duas rodadas da medição (21/12/2026). |

Rode da raiz. Não rode dois testes de Chromium ao mesmo tempo: os números se contaminam.

```
node equipe/testes/professor-presencial/presencial-chrome.cjs
node equipe/testes/professor-presencial/medir-presencial.cjs --json /tmp/medicao.json
node tools/professor-presencial/montar.cjs --saida /tmp/professor-presencial.html
```
