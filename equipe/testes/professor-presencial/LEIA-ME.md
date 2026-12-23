# Protótipo do modo presencial do professor (21/12/2026)

Relatório: [`equipe/relatorios/2026-12-21-claude-prototipo-professor-presencial.md`](../../relatorios/2026-12-21-claude-prototipo-professor-presencial.md).

Nada aqui é pacote nem é assinado. Os testes não usam o Firebase real: emulador oficial, regras reais e dados fictícios.

| Arquivo | Para quê |
|---|---|
| `../../../tools/professor-presencial/modo-presencial.js` | O modo presencial: nada gravado, só treinos e presenciais, ficha sem edição, telas escondidas sem redesenho. |
| `../../../tools/professor-presencial/montar.cjs` | Monta a página: `professor.html` da referência do manifesto (pacote completo + complementos, SHA-256 conferidos) + o modo. `--saida` fora do repositório. |
| `presencial-chrome.cjs` | Chromium: 14 conferências no protótipo e controle (referência sem o modo) que tem de reprovar em 8. |
| `../../../tools/professor-presencial/montar-site.cjs` | Página publicada (canal `presencial`): ligada à conta, ícone roxo. |
| `../../../tools/professor-presencial/conta-presencial.js` | Entrada, recorte do que é recebido, quem não pagou (sai de Ativos, fica em Inativos com o motivo) e limite do que é enviado à conta. |
| `../../../tools/professor-presencial/descanso-presencial.js` | Cartão e aviso do descanso na tela bloqueada. |
| `conta-chrome.cjs` | Chromium + emulador: 147 conferências (entrada, pagamento, treino, sair logo depois de finalizar, aula, toque, feedback, junção, abertura, voltar). `--controle` tira o limite de envio e o dia pago: treino, junção e pagamento têm de reprovar. |
| `nuvem-falsa.cjs` | A conta de mentira (login simulado, agenda fictícia). O emulador é baixado por `firebase/security/run-emulator.cjs`. |
| `medir-presencial.cjs` | Chromium com CPU 4×: abertura, volta do bloqueio (ficha aberta e treino ativo), iniciar treino e marcar série, no APK (ponte e conta falsas), na referência no navegador e no protótipo. `--json` grava o resultado. |
| `resultados/rodada-1.json`, `rodada-2.json` | Duas rodadas da medição (21/12/2026). |

Rode da raiz. Não rode nada junto com `medir-presencial.cjs`: os números se contaminam.

```
node equipe/testes/professor-presencial/presencial-chrome.cjs
node equipe/testes/professor-presencial/conta-chrome.cjs
node equipe/testes/professor-presencial/medir-presencial.cjs --json /tmp/medicao.json
node tools/professor-presencial/montar.cjs --saida /tmp/professor-presencial.html
```
