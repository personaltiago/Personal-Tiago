# Relatório Fiscal Anual — ChatGPT — 09/12/2026

**Branch:** chatgpt/relatorio-fiscal-revisao  
**Base:** main fb94d3a1535dcb49eb0697eb21a55d5c2650f15c; referência 1.12.363/469 (SHA-256 edd896bd74ea2031016f8dadd419372f3494ec05907ba66f8c56bba093914d92, conforme manifesto). Nenhuma versão ou sequência nova reservada. Não é pacote instalável.

**Pedido:** desenvolver no próprio repositório uma proposta funcional para avaliação do outro colaborador/contador, aproveitando pagamentos existentes, sem lançamento duplicado. Manter backup manual, acesso exclusivo ao professor e não coletar CPF no cadastro comum.

## Entrega de revisão
- `tools/relatorio-fiscal/modelo.js`: função pura de consolidação, valores em centavos inteiros, período pela data efetiva, categorias PF/PJ/exterior/não classificado, correções por replaces, identificação de IDs conflitantes e vencimentos repetidos, despesas/devoluções em contrato separado, CSV com proteção de fórmula.
- `tools/relatorio-fiscal/prototipo.html`: abrir localmente, dados exclusivamente fictícios, filtros ano/mês, gráfico, totais, fonte, movimentações, avisos, impressão/salvar PDF pelo navegador e CSV compatível com Excel. Não é XLSX nem PDF nativo.
- `tools/relatorio-fiscal/teste.cjs`: executar `node tools/relatorio-fiscal/teste.cjs`. O mesmo motor e a mesma suíte foram executados na sessão do ChatGPT: 21/21 verificações aprovadas (dados fictícios). Não foi executada a suíte integral do aplicativo, nem o navegador/Android/iPhone.

## Integração proposta (ainda não aplicada)
Usar estado financeiro existente exclusivamente em professor.html, junto de financeWallet, renderFinance e APFinanceWallet.replacedIds/APBilling.cents. Não alterar commitFinanceChange, ap-billing-model, alarmes, agenda, login, Firebase, exclusão definitiva ou sincronização. O protótipo é somente leitura; não cria fonte paralela de pagamentos nem persiste dados. Validar semântica exata de paidAt/paidDatePrecision e centavos com o modelo canônico antes de integrar; fuso usado na demonstração é America/Porto_Velho. Comparar os totais mensais com o Financeiro da referência. O motor exclui registros substituídos conforme replaces inclusive entre anos; se o contador precisar distinguir correção de erro de devolução real, registrar devolução separada sem alterar o recebimento original. Sinalizar colisões de ID, vencimentos repetidos, datas imprecisas/ausentes e fontes sem classificação; não fechar período com divergência. Avaliar ciclos/cadeias de replaces e valores extremos antes de produção. Não presumir que todo aluno é fonte PF; pagador pode ser terceiro. Campos de fonte, despesas e devoluções no protótipo são contratos a validar, não campos comprovadamente existentes em produção. Adaptar financeExpenses, financeReceiptLedger, dados de descontos, pagamentos parciais, estornos e preservação do histórico de aluno excluído, com migração compatível e reversível somente após aprovação. Não anexar fotos, saúde, telefone, backup ou dados reais ao relatório. Exportar detalhamento apenas após ação explícita do professor, sem envio automático. Validar que o compartilhamento não vaze dados e que o relatório use somente os campos necessários. Para o APK, avaliar download nativo e impressão; respeitar temas e tamanho de texto. Se a equipe optar por XLSX real, usar implementação validada sem dependência de CDN.

## Avaliação contábil
Relatório gerencial, não é Livro Caixa oficial, declaração, recibo fiscal ou cálculo de imposto. Confirmar PF/PJ e regime tributário do professor, documentação, distinção entre receitas, despesas dedutíveis e não dedutíveis, obrigações mensais e anuais. Não fixar alíquotas nem presumir isenção. As despesas exibidas não representam automaticamente deduções. CPF/CNPJ fiscal somente se necessário e mediante definição explícita do professor/contador; não incluir no cadastro geral. Ano-calendário é o ano dos recebimentos, diferente do exercício da declaração. Fontes oficiais para o contador:
- https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/carne-leao/carne-leao
- https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/carne-leao/deducoes

## Riscos e critérios de aceite antes de integrar
1. Validar regras de data, valores, correções, retenção, identificadores e classificação com a versão assinada atual.
2. Cobrir pagamentos fora do mês de vencimento, virada do ano, duplicados, pagamentos parciais, estornos reais, despesas, aluno arquivado/excluído, importação de backup e perda de conexão. Conferir reconciliação de extratos e mês não conferido.
3. Conferir leitura apenas do estado autorizado do professor e ausência do módulo em index.html/cadastro.html; testes de isolamento, XSS e injeção CSV; nenhuma transmissão nova.
4. Gerar pacote a partir da referência assinada vigente apenas depois da revisão, com autorização, hashes e manifesto conforme CLAUDE.md. Executar todos os testes obrigatórios de regressão, financeiro e navegador; testar PDF/exportação em dispositivo real. Não publicar nem assinar sem autorização.
5. Revisão de Claude: arquitetura, compatibilidade com APBilling e APFinanceWallet, risco de regressão, semântica do fluxo de exportação; revisão do contador: adequação das informações e do fluxo fiscal.

**Arquivos/blocos alterados:** somente novos arquivos isolados de revisão; nenhum bloco ap-* existente alterado. Nenhuma alteração de versão, APK, regras, dados ou publicação. Não se perde nenhuma funcionalidade.  
**Área de risco:** financeiro e privacidade, quando integrado.  
**Reversão:** fechar o PR de rascunho; não existe instalação ou alteração operacional a reverter. Se integrado no futuro, seguir fluxo de reversão da equipe.  
**Estado:** protótipo em revisão; não mesclar como implementação final.