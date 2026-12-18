# Backup protegido por senha (1.12.384)

```
node equipe/testes/navegador/backup-protegido-384/backup-protegido-chrome.cjs [pacote.agenda.json] [--sem-controle]
```

Página real do professor, botões reais da janela **Backup completo**, dados fictícios e rede isolada: o Chromium usa um proxy
inexistente e não resolve nomes, e só as páginas servidas pelo próprio teste respondem. O arquivo também é aberto fora do app,
com `node:crypto`, para confirmar o padrão anunciado:

| Item | Valor |
|---|---|
| Formato | `format: 2` |
| Derivação da chave | PBKDF2-HMAC-SHA-256, 600.000 iterações, sal de 16 bytes |
| Cifra | AES-256-GCM, IV de 12 bytes, tag de 128 bits, cabeçalho como dado autenticado |
| Compressão | gzip |
| Conteúdo | o backup `format: 1` de sempre |

Controle: no 1.12.382 o roteiro precisa reprovar, porque lá o arquivo é texto puro.
