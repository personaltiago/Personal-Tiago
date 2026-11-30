# Encerramento da auditoria

## Implementado / verificado localmente

- [x] Validação do cadastro e erros seguros.
- [x] CSP com hashes e bloqueio de script inline injetado no Chromium.
- [x] Regras de autorização versionadas e testes negativos no emulador Firestore.
- [x] Testes dos avisos existentes preservados.
- [x] Ferramenta opcional para proteger/restaurar JSON exportado.
- [x] Scanner de credenciais de alta confiança sem imprimir valores.
- [x] CI sem segredos e documentação de permissões/rollback.
- [x] Minutas de privacidade/termos identificadas como tal.
- [x] API web analisada integralmente; proposta em PR separado.

- [x] Revisão estática da cópia Android disponível e dos prints: player oficial, sem downloader identificado; interface exibe título/canal, Shorts, compartilhar/link original e controles próprios. `controls=0` fica como verificação pendente, sem violação confirmada.
- [x] Ponte Android: revisão estática de navegação local/quadro e WebViews separados do YouTube; teste dinâmico externo ainda pendente.
- [ ] Reconciliar o ZIP Android exato da `main` com a referência canônica antes de alterar fonte ou pacote.
- [ ] Testar na fonte canônica se legendas/configurações do YouTube e a abertura da experiência completa estão acessíveis. Só alterar se houver recurso padrão bloqueado; manter a interface simples e preservar anúncios, marca e link original.
- [ ] Projetar criptografia local/backups com gestão de chave e migração reversível; o espelho nativo e o localStorage examinados estão em texto legível.
- [ ] Completar o runner Android em ambiente com Chromium/Playwright compatível e executar testes negativos de ponte/players.

## Necessário para encerrar em produção

- [ ] Implementar uma central funcional de Privacidade e Segurança dentro das áreas do professor e do aluno; as páginas atuais são minutas informativas e não executam solicitações.

- [x] Ler integralmente as regras publicadas e comparar os caminhos autorizados (usuarios e treino atual; demais negados).
- [x] Publicação da política `firebase/firestore.rules` registrada em 28/11/2026; texto do console comparado com a versão testada (evidência em `equipe/ESTADO.md`).
- [ ] Reconfirmar a regra ativa e homologar fluxos sintéticos antes de qualquer nova publicação.
- [x] Conferir política de senha, enumeração, cota de inscrição, provedores e domínios no console Auth.
- [ ] Concluir IAM, MFA da conta proprietária e recuperação de conta; decidir a política de senhas futuras.
- [ ] Registrar/configurar App Check ou proteção antiabuso compatível nos clientes.
- [ ] Configurar rate limit de infraestrutura / proteção antes da autenticação.
- [ ] Exigir checks e revisão de proprietário nas regras efetivas do GitHub.
- [ ] Decidir se a assinatura automática deve ganhar etapa manual; não alterada neste trabalho.
- [ ] Confirmar controlador/contato, bases legais, retenção, menores e fornecedores.
- [ ] Completar procedimento de acesso/exclusão abrangendo nuvem, históricos e backups. Regra definida por Tiago Lima: fotos e avaliações começam a contar um mês a partir de `archivedAt`, inclusive no arquivamento automático por mensalidade vencida. A reativação dentro do prazo cancela a limpeza.
- [ ] Validar direitos de uso das imagens e condições comerciais aplicáveis.
- [ ] Auditar APK instalado, histórico de segredos, todas as telas e acessibilidade completa se incluídos no escopo final.

Não converter pendências em concluído apenas porque o código foi mesclado. Registrar PR, revisão, implantação e evidência de teste separadamente.
