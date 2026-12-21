# Conferência • cinco registros por conta

O pacote 1.12.390/496 parte da 1.12.389/495. Dentro das páginas, só o bloco ap-release-center em index.html muda. O bloco está fora das permissões de correção por área. O hash esperado do JSON completo sem assinatura é `eb897904a8a26f04e75d8a910600beae9c9ec2cc36cc7f787f3d4e0ca5e6d84f`.

Após a confirmação da inicialização do conteúdo, a primeira observação de cada conta de professor grava a versão em uso e mantém até quatro registros anteriores. A gravação substitui o histórico de uma vez, sem apagar a chave antes. Uma falha de escrita preserva o histórico anterior e a próxima observação tenta de novo. O botão de expansão sai. Permanecem os detalhes das cinco instalações. O catálogo de recursos por área continua separado.

Na sequência mostrada pelo professor, ao instalar a 390 ficam 390, 389, 388, 382 e 381. A versão 380 deixa de constar. Essa exclusão de registros não é desfeita ao restaurar a versão anterior. Voltar a um pacote antigo também volta ao comportamento de histórico daquele pacote. O código não apaga arquivos de Downloads, as cópias de recuperação do APK nem dados da agenda. Cinco registros não significam cinco pacotes restauráveis.

## Reprodução

Da raiz, com Node, Playwright, Chromium e os pré-requisitos do projeto, execute em uma cópia de trabalho. O teste funciona diretamente com o gerador ou com o pacote da raiz, exigindo o mesmo hash. O gerador se recusa a sobrescrever o arquivo.

```sh
python3 -I tools/montar-zip-android.py
node equipe/testes/navegador/historico-390/conferencia.cjs
arquivo=AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json
test -e "$arquivo" || node tools/gerar-390.cjs
node equipe/testes/regressao/verificar-pacote.cjs --modo pr "$arquivo"
python3 -I equipe/testes/regressao/mecanismo-real.py --candidato "$arquivo"
python3 -I equipe/testes/testes-oficiais-android.py "$arquivo"
```

## Resultados locais

No Chromium 158, com contas fictícias e sem rede, a 389 manteve os 100 registros do controle. A candidata gravou cinco, preservou a ativa após retorno a uma versão antiga, manteve os cinco após recarga e retirou o mais antigo na próxima instalação. Foram verificados isolamento de contas, execução como aluno, recusa de conteúdo não verificado, inicialização pendente, observações repetidas, erro de armazenamento, recuperação da gravação e proteção da agenda fictícia.

O mecanismo Java aprovou 298 verificações, incluindo a revisão sobre a 389 com 15 correções preservadas e nenhuma perdida. Passaram 18 testes oficiais e 46 casos do verificador. O inventário de funcionalidades registrou dois avisos preexistentes sobre guardar a agenda no telefone, sem falhas. Não houve teste físico, medição de espaço liberado no Xiaomi nem publicação.
