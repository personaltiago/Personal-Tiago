# equipe/pacotes-antigos

Pacotes completos antigos (`AgendaPersonal-1.12.xxx-….agenda.json`) que saíram da raiz da `main` em 08/12/2026, a pedido do Tiago.

- **São só histórico.** Nenhum deles é a referência nem o canônico. Toda atualização nova parte da referência
  (`equipe/canonico/manifesto.json` → `referencia`), que continua na raiz, junto com o canônico (o instalado no aparelho do Tiago).
- **Não são insumo de assinatura.** O fluxo de assinatura só dispara com `*.agenda.json` na raiz. Os pacotes assinados ficam nas Releases `conteudo-*`.
- **O manifesto ainda lê todos.** `equipe/canonico/gerar-manifesto.cjs` confere o SHA-256 de cada passo da cadeia e usa o conteúdo deles para o
  histórico de blocos (reconhecer reversões). Por isso o conteúdo não foi apagado: `equipe/testes/arquivos-da-main.cjs` procura aqui, logo depois da raiz.
- **Não coloque aqui um pacote novo para assinar.** Pacote novo vai para a raiz (o CI exige que seja classificado em `gerar-manifesto.cjs`).
- **Testes de navegador antigos** (`equipe/testes/navegador/<assunto>-<versão>/`) leem o pacote pela raiz. Para rodar um deles, copie o pacote daqui para a raiz
  (sem commitar) ou passe o caminho dele.
- Todos os arquivos continuam no histórico do Git.
