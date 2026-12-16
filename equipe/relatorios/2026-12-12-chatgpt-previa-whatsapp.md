# Prévia compacta do link de instalação — 12/12/2026

Pedido: diminuir a foto do link compartilhado no WhatsApp, sem alterar o aplicativo.

## Alteração
Somente cinco tags de metadados Open Graph/Twitter em `instalar.html`: imagem de icon-512.png para icon-180.png, dimensões declaradas de 512 para 180. Título completo e descrição original preservados conforme referência do usuário. Reutiliza o ícone PNG existente, cuja dimensão real foi conferida no cabeçalho IHDR (180 × 180). Não cria ou redesenha imagem.

## Verificação
Comparação de texto confirma exatamente cinco linhas alteradas, todas de metadados sociais; corpo HTML byte a byte igual. CSS, links de instalação, endereço público, APK, pacotes, Firebase e dados intactos. Ajuste de título no commit f1f84e2bbd0c0533f87b4248b99d9e877f2084c9.

## Limites
A renderização é decidida pelo WhatsApp: a imagem de 180 px pode produzir miniatura compacta ou não aparecer, dependendo do cliente e cache. Não foi testado no WhatsApp físico. Testar novo compartilhamento após publicação, usando nova mensagem e, se necessário, URL com parâmetro de consulta. Mensagens antigas não são atualizadas retroativamente. Não alterar a rota do iPhone nesta tarefa; seu endereço antigo observado é assunto separado.

## Reversão
Reverter as cinco linhas por PR, caso a miniatura não seja satisfatória. Sem alteração na main ou publicação por este assistente.


## Validação e autorização — 16/12/2026
O usuário mostrou captura real do WhatsApp com a miniatura de 180 px à esquerda e título completo, usando página temporária. Autorizou a publicação e solicitou assegurar a instalação dos alunos. A página de teste foi retirada da branch antes do merge. Verificada a documentação atual de site-aluno: APK exclusivo do professor; alunos Android e iPhone usam Firebase Hosting. Corrigidos os dois destinos da página de instalação para https://agenda-personal-bdb58.web.app/ e o texto Android para instalação web pelo Chrome. Preservados layout, logomarca, título e descrição. A publicação do site do aluno 1.12.376 foi comprovada pelo workflow 49805028825. Não houve instalação física dos dois sistemas nem verificação HTTP independente (consulta indisponível). Não altera APK, pacote assinado, Firebase ou dados. Reverter os metadados e destinos por PR, se necessário.
