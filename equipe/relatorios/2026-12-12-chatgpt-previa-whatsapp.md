# Prévia compacta do link de instalação — 12/12/2026

Pedido: diminuir a foto do link compartilhado no WhatsApp, sem alterar o aplicativo.

## Alteração
Somente sete tags de metadados Open Graph/Twitter em `instalar.html`: imagem de icon-512.png para icon-180.png, dimensões declaradas de 512 para 180, título reduzido para Agenda Personal. Descrição original preservada. Reutiliza o ícone PNG existente, cuja dimensão real foi conferida no cabeçalho IHDR (180 × 180). Não cria ou redesenha imagem.

## Verificação
Comparação de texto confirma exatamente sete linhas alteradas, todas de metadados sociais; corpo HTML byte a byte igual. CSS, links de instalação, endereço público, APK, pacotes, Firebase e dados intactos. Commit 0d5d1474f178d645fe8b3c705b44fdeba09efbb1.

## Limites
A renderização é decidida pelo WhatsApp: a imagem de 180 px pode produzir miniatura compacta ou não aparecer, dependendo do cliente e cache. Não foi testado no WhatsApp físico. Testar novo compartilhamento após publicação, usando nova mensagem e, se necessário, URL com parâmetro de consulta. Mensagens antigas não são atualizadas retroativamente. Não alterar a rota do iPhone nesta tarefa; seu endereço antigo observado é assunto separado.

## Reversão
Reverter as sete linhas por PR, caso a miniatura não seja satisfatória. Sem alteração na main ou publicação por este assistente.
