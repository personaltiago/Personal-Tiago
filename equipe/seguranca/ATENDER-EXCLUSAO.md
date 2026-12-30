# Atender um pedido de exclusão

Passo a passo para o Tiago, quando um aluno pede pelo Perfil → “Excluir conta” ou direto no WhatsApp. Conferido no código do app 1.12.418 em 29/12/2026, sem executar em conta real. Não é orientação jurídica: prazo de resposta, guarda de pagamentos e pedido de menor de idade dependem da revisão de um advogado e do contador.

**Nunca** pôr nome, e-mail, telefone ou identificador de aluno neste repositório, em PR ou no chat com uma IA.

## Passo a passo
1. **Responder** no WhatsApp que recebeu.
2. **Confirmar quem pediu**: o número da conversa tem de ser o do cadastro. Dois alunos podem ter o mesmo nome. Sendo menor de idade, falar com o responsável.
3. **Anotar antes de excluir**, em lugar privado: e-mail de login e data do pedido. Depois da exclusão o app não mostra mais o e-mail, e ele é preciso no passo 6.
4. **Conferir os pagamentos.** Os recebidos e os comprovantes ficam no app, com o nome do aluno. Cobrança em aberto é apagada.
5. **Excluir no app do professor**, com internet e a agenda sincronizada: “Excluir aluno definitivamente” → digitar EXCLUIR. **Arquivar não é excluir.** Esperar o app dizer que terminou.
6. **Depois de 30 dias, apagar o login** (abaixo). Antes disso, o celular do aluno ainda pode precisar dele para limpar o que guardou.
7. **Apagar as cópias fora do app**: fotos na galeria, arquivos e fichas exportados, conversa do WhatsApp quando não for mais preciso guardar. As respostas da anamnese, com dados de saúde, ficam nessa conversa.
8. **Avisar o aluno**: o que foi apagado, o que ficou (pagamentos) e por quê.

## O que a exclusão do app alcança
| Onde | O que acontece |
|---|---|
| Cadastro, fichas, treinos feitos, feedbacks, foto, evolução e pet no Firebase | apagados e conferidos antes de concluir. O pet só com o app do professor na 1.12.426 ou mais nova |
| Agenda, avaliações e fotos no aparelho do professor | apagadas; aula em dupla continua, sem ele |
| Cópia da agenda na conta do professor | conferida e refeita sem o aluno |
| Celular do aluno | limpo quando ele abrir o app com internet |
| Backup antigo restaurado depois | o aluno excluído não volta |
| **Pagamentos recebidos e comprovantes** | **ficam, com o nome** |
| **Login (e-mail) no Firebase Authentication** | **fica**; passo 6 |
| **Arquivos de backup já salvos** | **ficam, com os dados do aluno dentro**; o app só impede que ele volte ao restaurar |
| **WhatsApp, galeria e arquivos exportados** | **ficam**; passo 7 |
| Servidor antigo do ChatGPT | apagado pelo Tiago em 30/12/2026, com os projetos antigos de anamnese e avaliação |

Perfil de avaliação com o mesmo nome, mas sem ligação com o aluno, também fica: o app avisa.

## Apagar o login (passo 6)
Antes, confirmar que a pessoa **não se cadastrou de novo**: ela apareceria em Alunos ou em “Alunos para aprovar”. Se voltou, não apagar.

- **Caminho recomendado:** `firebase/admin/apagar-conta-aluno.cjs`, no Cloud Shell. Ele confere a exclusão, o prazo e o cadastro novo, e recusa o login do professor. O uso está no começo do arquivo; pede o UID, que aparece em Authentication → Usuários ao buscar o e-mail.
- **Pelo painel** (Authentication → Usuários → buscar o e-mail → excluir conta) também funciona, mas sem nenhuma dessas travas. Conferir o e-mail duas vezes: **não existe desfazer**, e a conta do professor está na mesma lista.

## Backups
Um arquivo de backup feito antes da exclusão continua com os dados. Depois de excluir, fazer um backup novo e, conferido que ele foi salvo, apagar os antigos que não forem mais necessários.

Detalhes técnicos e testes: `equipe/exclusao-aluno/PLANO.md`.
