# Site do aluno sem internet, mensalidade pela hora do servidor e senha forte no cadastro (29/12/2026, Claude)

![Modo avião com o treino na tela, treino feito sem internet no histórico e a regra da senha no cadastro](2026-12-29-claude-site-sem-internet.webp)

Rascunho. Nada foi mesclado, publicado, assinado nem mudado no Firebase. Nenhum pacote novo: a referência continua 1.12.418/524.

## O que o Tiago pediu
“Começa resolvendo os bo do mais difícil ou mais fácil”, sobre a lista de pendências de segurança e lançamento que ele recebeu em 28/12. Entendi como autorização para começar pelos itens que dependem de código, na ordem que eu achasse melhor, e deixar pronto para ele aprovar.

## O que muda
**No site do aluno** (`site-aluno/`, sem mexer no pacote assinado)
- **Abre sem internet** (`sem-internet.cjs`). O app instalado abre com o treino guardado e o aviso “Treino salvo neste aparelho. Aguardando conexão.”. O treino feito assim chega ao professor quando a rede volta, uma vez só. Vale também para sinal fraco e para quando só o banco está fora do ar, casos em que o aluno conectado caía na tela de login.
- **Cota grátis do banco esgotada não derruba mais ninguém** (mesmo arquivo). Hoje, quem abre cai no login com “Quota exceeded.”, em inglês, e **quem está no meio do treino é tirado da conta**. Agora o aluno continua com o treino e o aviso; o app volta a perguntar a cada minuto, e o treino feito nesse tempo chega depois. Achado na releitura do código e reproduzido na bancada.
- **Mensalidade pela hora do servidor** (`hora-certa.cjs`). O vencimento deixa de depender da data do celular. Corrige os dois erros: liberar quem está em atraso e bloquear quem está em dia.
- **Sai o desvio para o servidor do ChatGPT** (`ap-site-aluno-api`). Não era mais alcançado: a ponte do pacote atende todas as rotas no Firebase desde o 1.12.334.

**No cadastro** (`cadastro-aluno.html` e `seguranca-cadastro.js`, iguais aqui e no `agenda-personal-distribuicao`)
- Conta nova exige 8 ou mais caracteres, com maiúscula e minúscula, a mesma política que já está no Firebase. A regra fica escrita embaixo do campo. Quem já tem conta continua entrando com a senha que usa, mesmo mais curta.

## Por que um PR só
As três mudanças do site entram na mesma montagem (`montar.cjs`) e vão ao ar na mesma publicação. O cadastro está junto porque os testes que o protegem ficam neste repositório e as duas cópias precisam continuar iguais. Além disso, esta sessão só pode enviar para uma branch por repositório. Cada assunto tem o próprio commit e pode sair sem levar os outros: ver “Reverter”, no fim.

## O que não muda
Pacote, APK, regras do Firestore, descanso, cronômetros, alarmes, notificações, dados de alunos, mascotes e a tela de entrada. O atraso marcado pelo professor e o aluno arquivado continuam bloqueando, com ou sem internet. O `indice` do `versao.json` é o mesmo do que está no ar: ninguém recebe aviso falso de “Nova versão”.

## Testes
Dados e login fictícios. Site montado como na publicação, SDK do Firebase de verdade e banco no emulador oficial, com as regras do projeto.

| Teste | Resultado |
|---|---|
| Sem internet e cota esgotada, no Chrome: 20 situações, três delas de controle (o site sem a correção tem de reprovar) | 40 de 40 |
| Hora do servidor, no Chrome: 16 situações, com controle | 27 de 27 |
| Sem internet no motor do Safari (WebKitGTK 2.52.6): entrar, cortar a rede, treinar, fechar, abrir, voltar a rede | 9 de 9 |
| Cadastro publicado, com o SDK 13.4.0 e as regras do banco: senha fraca, senha boa, conta antiga, senha errada | 6 de 6 |
| Segurança do repositório: unitários; página de cadastro no Chromium com a CSP real; CSP conferida | 51 de 51; aprovado; aprovado |
| Testes que o site já tinha: distribuição 13, descanso 29, aviso de versão 13, instalar 14, guia do iPhone 31, sem piscar 19 e no Safari, bloqueio por atraso 29, música, atualização da 1.12.402 e da 1.12.418 | todos aprovados |
| Obrigatórios que se aplicam: raiz (130 arquivos), autoteste do verificador (46 casos), funcionalidades (0 falhas, 2 avisos já conhecidos) | aprovados |

**Tempos medidos:** em modo avião, 0,3 s até o treino na tela; sinal que conecta e não responde, 6,8 s; site respondendo erro, 0,4 s. Com internet, a abertura foi de 1,20 s para 1,25 s com o processador quatro vezes mais lento (7 medidas cada); a página não é baixada de novo.

**Uma falha que não se repetiu:** com duas baterias disputando a máquina, uma entrada de teste passou de 20 s. Repetida em cerca de 300 entradas, não voltou; no site atual e no novo, 120 de 120, com o mesmo tempo. A causa não foi encontrada. A bancada agora mostra em que ponto parou, se acontecer de novo.

## Limites
- **Nenhum aparelho foi testado.** Falta um iPhone e um Android de verdade em modo avião.
- Para abrir sem internet, o aluno precisa ter entrado com “Manter conectado” marcado, que vem **desmarcado**, e aberto o app com internet uma vez depois da publicação. No iPhone até o iOS 16.3, duas vezes.
- Sem internet só existe o que já está no celular: vídeo, foto nova, mensagem e treino novo esperam a rede.
- Sem internet, o vencimento usa a data do celular, mas nunca antes da última hora que o servidor informou.
- O cadastro embutido no aplicativo (`cadastro.html` do pacote) ainda pede 6 caracteres. O link que o professor envia não passa por ele. Fica para a próxima versão de conteúdo.
- A cota esgotada foi simulada com a resposta que o SDK oficial entrega nesse caso (`resource-exhausted`), não no Firebase de verdade.
- **Não feito:** App Check e registro de erro no celular do aluno. Com a cota esgotada quem já estava conectado treina, mas cadastro novo e entrada de quem não estava conectado continuam parados até ela renovar, no dia seguinte.

## Vigia de queda: por que não está aqui
O plano era um fluxo com horário marcado. O histórico mostra que o horário do GitHub nunca disparou neste repositório: o `sincronizar-site-aluno.yml` ficou ligado 11h44, de 15 em 15 minutos, e só tem execuções manuais. Um vigia externo gratuito resolve melhor e não deixa código para manter. Endereços e o cuidado com a cota estão em `site-aluno/LEIA-ME.md`.

## Contato com a produção
Só leitura: cabeçalhos e arquivos públicos do site e do cadastro, política de senha, domínios autorizados e um documento público inexistente. Na primeira montagem da bancada, uma tentativa de login com e-mail inventado chegou ao Firebase e foi recusada (400), sem efeito; desde então um proxy local impede qualquer saída.

## Pôr no ar, nesta ordem
1. Mesclar o PR do `agenda-personal-distribuicao`: o cadastro vai ao ar em cerca de um minuto.
2. Mesclar este PR.
3. Actions → “Publicar site do aluno”, versão `1.12.418`, repetindo em “notas” o texto que já está no `/api/manifest`. Cada aluno baixa a página principal de novo, 2,3 MB, uma vez.
4. Firebase → Authentication → Configurações → Política de senha → modo que exige (“Require”), **sem** a troca forçada no login (“Force upgrade on sign-in”).

**Reverter**, um assunto de cada vez:
- **Sem internet** ou **hora do servidor:** `LIGADO = false` em `sem-internet.cjs` ou em `hora-certa.cjs`, e publicar de novo. Não usar `git revert` nesses dois: mexem em linhas vizinhas do `montar.cjs` e dá conflito. Não apagar o `/sw.js`: sem o `LIGADO = false`, os celulares ficariam com a cópia.
- **Desvio antigo** e **cadastro:** desfazer o commit do assunto. No cadastro, se a exigência já estiver ligada no Firebase, desligar antes. O desvio só volta a servir se aquele servidor ainda existir.
