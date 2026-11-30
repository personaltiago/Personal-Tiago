# Ensaio de cobrança por inadimplência

Pedido do Tiago, 30/11/2026. Integra o financeiro existente. Os testes usam dados fictícios. A montagem local não publica, assina nem instala conteúdo.

## Quando aparece

A tela “Mensalidade pendente” exige três condições simultâneas.

- Aluno arquivado com archiveReason igual a payment-overdue ou payment-auto.
- Financeiro ativo, com dueDate válido.
- Data de vencimento anterior ao dia atual.

Em dia, vencendo hoje ou atrasado ainda ativo, a tela de cobrança fica oculta. Arquivamento manual continua mostrando a suspensão de acesso, sem atribuir inadimplência.

Valor e data vêm de student.monthlyValue e student.dueDate. Histórico e resultados mensais continuam no financeiro existente.

## Recebimento e confirmação

Financeiro → Configurar Pix e WhatsApp salva state.receiving pelo commitWorkoutChange existente. A configuração participa do backup e da sincronização. A área de cada aluno recebe seus próprios dados de cobrança e a chave nova também passa à sua área de pagamentos.

A chave e o WhatsApp da imagem não foram usados como configuração real. Sem configuração, a tela informa que o professor precisa disponibilizar os dados.

“Já paguei” abre o WhatsApp com aluno, valor e referência. O aluno anexa e envia o comprovante. Abrir o WhatsApp não registra pagamento nem libera acesso.

A baixa pelo commitFinanceChange, inclusive Marcar pago e conferência Pix, reativa somente quem estava arquivado por inadimplência, quitou a mensalidade e ficou com o próximo vencimento hoje ou no futuro. Outro vencimento atrasado mantém a suspensão. Recebimento avulso e arquivamento manual não reativam automaticamente.

## Bloqueio e sincronização

Reativação, baixa e vencimento usam a mesma gravação financeira. A fila existente publica, em um writeBatch, usuarios/{uid}.agendaAccess e usuarios/{uid}/treinos/atual.

A regra proposta do Firestore recusa a ficha quando agendaAccess.blocked é verdadeiro. O aluno lê o próprio perfil mínimo de cobrança e não consegue alterar o bloqueio. A assinatura do perfil apaga o cache da ficha ao receber a suspensão e reinicia a assinatura do treino após liberação.

O complemento web altera approvedStudent em web-app/worker/index.js na branch chatgpt/ensaio-cobranca-web. Bloqueia APIs de evolução, foto, feedback e áudio. Ambas as partes precisam ser revisadas antes da ativação integrada.

## Base e alcance

- Main inicial conferida por Git/API, 42c9f2315b296a1a2f0efef105de4986eee6f709.
- Páginas da base 1.12.320/426, SHA-256 d61bdc4b646f0ca48ecab75c9d81572abb83dabf69eb652851f937f54bea0400.
- Assinatura da base documentada no PR #71, execução 46143991725. A main ainda registra referência 1.12.316. O gerador preserva a base 320 e declara suas mudanças na autorização de ensaio.
- Montagem local provisória 1.12.321/427. Não distribuída. Reconfirmar número e referência antes de promover a entrega.
- Pacote completo necessário porque ap-student-accounts e os blocos novos excedem a lista de componentes permitidos no UpdateAreaPatch para pagamentos.

Blocos novos ap-charge-model nas duas páginas, ap-charge-teacher no professor, ap-charge-student e ap-charge-css no aluno. Bloco alterado ap-student-accounts. Avaliações e cadastro são idênticos à base 320. Os outros blocos da base são preservados.

## Testes executados

- Modelo de cobrança, 4 grupos aprovados.
- Chrome 142, interface em 320, 393 e 430 px, cópia Pix, WhatsApp, estados condicionais e confirmação simulada.
- Chrome com professor.html completo, configuração real, baixa com reativação e ausência de reativação manual, parcial ou com outro vencimento atrasado.
- Chrome com ap-student-accounts real e SDK sintético, lote atômico, falha/repetição, exclusão do cache e nova assinatura após liberação.
- Emulador oficial Firestore, 14 grupos aprovados. Bloqueio de ficha, cobrança própria disponível, isolamento entre alunos, auto-liberação recusada e liberação pelo professor.
- Verificador modo PR aprovado, autoteste 46/46, mecanismo real 210 e presença de funcionalidades aprovados, com 2 avisos preexistentes.
- Testes oficiais, 16/18 na base 320 e no ensaio. Mesmas falhas nos dois, verify_availability.cjs dependente da data (tratado no PR #77) e verify_native_store.cjs por ausência do Chromium esperado pela versão de Playwright do teste. Sem alterar ou enfraquecer esses testes.
- Serviço web, suíte de segurança anterior e 7 rotas recusando aluno bloqueado aprovadas.

Sem teste em Xiaomi ou iPhone/Safari real. O Chrome usa dados sintéticos e ponte Android simulada. O emulador testa regras localmente. Regras, conteúdo e serviço de produção ainda exigem homologação e implantação coordenada. A sincronização exige internet.

## Executar

Da raiz, com dependências de firebase/security instaladas e Chromium disponível.

    node --test ensaios/cobranca/model.test.cjs
    node ensaios/cobranca/build.cjs /tmp/agenda-cobranca-ensaio
    node ensaios/cobranca/preview.cjs /tmp/agenda-cobranca-ensaio/AgendaPersonal-Ensaio-Cobranca.html
    CHROME=/caminho/do/chromium node ensaios/cobranca/browser.test.cjs /tmp/agenda-cobranca-ensaio
    CHROME=/caminho/do/chromium node ensaios/cobranca/accounts.test.cjs /tmp/agenda-cobranca-ensaio
    node firebase/security/run-emulator.cjs

Antes da implantação, revisar regras e serviço web, atualizar referência/número provisório e homologar o ciclo arquivamento → pagamento → desbloqueio nos aparelhos.

Reversão nesta etapa consiste em descartar o rascunho. Uma futura implantação exige preservar a política anterior e promover clientes, serviço e regras coordenadamente. Um cliente antigo que não publica agendaAccess deixaria de atualizar o bloqueio já gravado.
