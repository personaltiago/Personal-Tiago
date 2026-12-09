# Ajuste de tela do aluno — ChatGPT — 09/12/2026

Pedido: aluno com câmera/recorte e barra de status sobrepostos ao cabeçalho; permitir ativar uma faixa preta acima da interface e desativar para manter o padrão. A foto do aluno não foi incluída no repositório.

## Implementação
Site do aluno: Perfil → Tela (a navegação real do aluno usa Perfil, não o menu Mais do professor). Botão acessível com aria-pressed e estado visível. Desligado por padrão; ligado reserva max(48px, env(safe-area-inset-top)) CSS px e desloca o topo das oito telas principais fixas, mantendo o rodapé no lugar. Fundo preto atrás do espaço reservado. Sem overlay sobre os botões, sem transform de todo o body, sem alteração de fonte, tema, treinos ou dados. Preferência local por origem/dispositivo, não por conta, com funcionamento em memória se localStorage estiver indisponível. O estado é lido na abertura e aplicado no toque, sem recarregar.

## Escopo e riscos
Só cópia do index.html gerada por site-aluno/montar.cjs, usando o mecanismo existente de inserção web. O pacote assinado e /api/bundle conservam os bytes de origem; professor/APK, regras Firebase, login, dados, alarmes e cronômetros não mudam. Não foi criado pacote concorrente: 1.12.364 já foi assinado e PR #218 registra a referência. Esta mudança de montagem não incrementa a sequência do pacote; após publicação autorizada, reabrir/recarregar o site instalado (aviso de atualização por sequência pode não aparecer). O hash indice da página gerada muda conforme o HTML, mas não forçamos atualização no treino. Se a estrutura do perfil mudar, a montagem falha em vez de produzir uma opção quebrada. Telas de entrada, modais e cadastro não foram alterados; validar em aparelho se precisam de ajuste separado. Nenhum acesso ao Firebase ou publicação neste PR.

## Testes
20/20 verificações estáticas e de comportamento simulado do módulo passaram nesta sessão, incluindo inserção no HTML real do pacote 1.12.364/470 e recuperação byte a byte do original ao retirar as inserções. Não foi executado Safari/iPhone físico nem Chrome físico, nem suíte integral. Teste disponível: node site-aluno/testar-ajuste-tela.cjs [pacote]. Revisão visual obrigatória: iPhone com notch/Dynamic Island, Android sem recorte, modo claro/escuro, toque na foto e sininho, retorno/scroll em cada tela, rodapé, fechar/reabrir, desligar e comparar com versão anterior, treino em andamento. 48 px é fallback escolhido na ausência de inset; medir e ajustar caso necessário. Não prometer correção visual antes do teste físico.

## Reversão
Aluno desativa Tela; alteração de site pode ser revertida por novo PR da montagem anterior, sem limpar dados. Publicação somente com autorização do Tiago. Não mesclar sem revisão e teste.