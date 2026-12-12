# Ferramentas de montagem e comparação — ChatGPT — 12/12/2026

Base main 71ee6f7b959bfbbdb7131342ab80c7d92ae6784e; recupera as correções de ferramentas do #228 (870c74e), sem a documentação já separada no #234. App, pacotes, versão, Firebase e assinadores inalterados.

Montador: aceita backup_rules.xml legítimo e bloqueia backups de dados; avisa alterações não commitadas; rejeita ZIPs com duplicidade, links, caminhos inválidos e colisões de arquivo/pasta antes da leitura/importação; mantém pasta anterior até concluir troca. Comparador: rejeita mesmo arquivo (inclusive hardlink), APK ausente, badging/manifesto/certificado ausente, entradas duplicadas, falta de manifesto/DEX; aceita rótulos minSdkVersion e sdkVersion, exige leitura real de SDK. Compara bytes, não pressupõe equivalência.

Fixtures: nomes válidos/inválidos, backup, link, duplicidade, CRLF/binários, montagem repetida e arquivo não rastreado, rejeição de importação antes de alterar fonte, ZIP rastreado, assinatura versus alterações de recursos/DEX/manifesto/SDK/permissão e APK ausente/inválido. CI pendente. Workflow temporário compara APK A do ZIP histórico d3870a3 (hash conferido) e B do código atual, com chave descartável e sem publicar; guarda relatórios, não APKs. Se a comparação mostrar divergência, investigar sem mudar o aplicativo. Antes de qualquer merge, retirar o workflow histórico ou torná-lo manual, conforme revisão. Sem declaração de teste físico ou equivalência atual até CI. [A] Preparação e testes, merge só pelo Tiago. Reversão: fechar PR ou revert por PR.

Revisão adicional antes da avaliação: rejeita também versão do pacote ou targetSdk presentes com valor vazio; fixtures específicas. Não houve nova tentativa para ocultar falha.
