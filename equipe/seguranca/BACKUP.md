# Procedimento de backup semanal (AP-007)

Objetivo: ter uma cópia dos dados fora do Firebase, protegida por senha, que permita voltar atrás se um erro, bug, perda do aparelho ou problema na conta apagar ou corromper a agenda. Não cria credencial nova e não mexe em nenhum serviço.

Base: `backup-seguro.html` (criptografia AES-256-GCM, processada no próprio aparelho, sem enviar a senha a lugar nenhum). O nome exato do botão de exportar no aplicativo deve ser conferido pelo Tiago na primeira vez (esta página não o descreve) e anotado abaixo.

## Toda semana (cerca de 2 minutos)
1. No aplicativo do professor, exporte o backup (anote aqui o caminho exato do menu: ______________).
2. Abra `backup-seguro.html`, escolha "Proteger", selecione o arquivo exportado, digite uma senha forte e confirme.
3. Baixe o arquivo protegido e guarde em um lugar fora do celular (Drive pessoal ou computador).
4. Apague o arquivo exportado SEM proteção (ele contém dados legíveis dos alunos).
5. A senha fica em lugar diferente do arquivo (gerenciador de senhas). Senha perdida = backup perdido.

Mantenha as 4 últimas semanas e mais uma cópia mensal. Não apague cópias antigas antes de confirmar a nova.

## Teste de restauração (uma vez agora e a cada 3 meses)
Nunca teste com dados reais de alunos em produção.
1. Gere um backup de um aparelho ou conta de teste com alunos fictícios.
2. Proteja o arquivo, depois abra-o em `backup-seguro.html` no modo de restauração com a senha.
3. Confira que o JSON recuperado abre e tem a mesma quantidade de alunos, treinos e avaliações do original.
4. Só então considere o procedimento válido. Registre data e resultado abaixo.

## Se precisar restaurar de verdade
Não importe por cima da agenda atual sem antes exportar e proteger uma cópia do estado atual. Importe o JSON recuperado pelo fluxo existente do aplicativo e confira alunos, financeiro e avaliações antes de sincronizar.

## Registro
| Data | Backup feito | Restauração testada | Observações |
|------|--------------|---------------------|-------------|
|      |              |                     |             |

## Limites
Cobre só o que o aplicativo exporta. Não é backup automático e depende de a pessoa fazer. Fotos e sons podem não estar incluídos na exportação: conferir no primeiro teste. Metas de perda aceitável (RPO) e de tempo de volta (RTO): sugeridas 7 dias e 1 dia; decisão do Tiago.
