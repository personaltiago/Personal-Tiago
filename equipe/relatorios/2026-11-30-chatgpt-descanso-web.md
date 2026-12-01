# Descanso web — ChatGPT — 30/11/2026

## Descanso web dos alunos — 30/11/2026 (ChatGPT)

Pedido expresso do Tiago para corrigir contagem, toque atrasado ao sair/voltar e avisos do descanso no site. Base web `983e027`; publicação anterior do Sites 49 (`abc7722`). Conteúdo público conferido 1.12.323/429, SHA-256 `acffd9da4c1fff1421262a39abd64123546429e44d0e831a8c10e4813bf74917`; continua intacto.

Defeito reproduzido no bloco original: `audio.play(rest)` só era chamado quando o JavaScript voltava a rodar. Adaptador só na cópia web do aluno: áudio finito já com o sinal final programado, atualização imediata da contagem ao retornar, supressão de toque vencido, Media Session e notificação silenciosa opcional com horário final. Não equivale a alarme nativo nem garante cartão/som no celular bloqueado; teste físico ainda pendente. Nenhuma mudança no APK, assinatura, Firebase, login ou dados.

Build/validate aprovados; 15 suítes Node aprovadas com dados fictícios, mais áudio web selecionado e regressão reproduzida no 1.12.323. Chromium: início, contagem, término e cancelamento. Verificador de funcionalidades desta branch: aprovado, 0 falhas e 2 avisos existentes; autoteste: 16/16. Relatório, limites e reprodução em `web-app/docs/descanso-web.md`. Worker WEB_ASSETS é gerado por `npm run build`; o GitHub conserva o Worker gerado anterior até esse build (as fontes e os testes estão neste PR); Sites recebe artefato reconstruído. Cache web v10, sem nova versão de conteúdo. Reversão: publicação 49 do Sites, sem apagar/restaurar dados. PR contra `chatgpt/app-web`, sem merge na main.

Detalhes: [relatório técnico](../../web-app/docs/descanso-web.md).
