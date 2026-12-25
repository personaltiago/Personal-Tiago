# Comparar as regras ativas do Firestore pelo Cloud Shell

Para o Tiago. Diz se as regras que estão **no ar** no Firebase são as mesmas do `firebase/firestore.rules` da `main`.
O comando **só lê** a política ativa: não lê cadastros de alunos, não publica nada e não altera regra nem configuração.
Você nunca precisa copiar senha, token ou código de login para ninguém. A saída mostra só dois SHA-256 e o resultado,
e pode ser enviada ao Claude ou ao ChatGPT.

## Passo a passo (cerca de 2 minutos)

No celular, <https://shell.cloud.google.com/?project=agenda-personal-bdb58&show=terminal> abre direto o terminal, no lugar dos passos 1 e 2.

1. No computador, entre em <https://console.cloud.google.com> com a conta dona do projeto e escolha o projeto
   `agenda-personal-bdb58`.
2. Clique no ícone **Ativar Cloud Shell** (`>_`, no canto superior direito). Se aparecer "Autorizar o Cloud Shell",
   clique em **Autorizar**: é o próprio Google pedindo permissão à sua conta; nada sai de lá.
3. Cole o bloco inteiro abaixo e aperte Enter:

```sh
cd ~ && rm -rf conferir-regras && mkdir conferir-regras && cd conferir-regras
git clone --depth 1 --filter=blob:none --no-checkout https://github.com/personaltiago/Personal-Tiago.git
cd Personal-Tiago
git sparse-checkout set --no-cone /firebase/ /equipe/seguranca/
git checkout
git log -1 --format='revisao %H %cd'
gcloud config set project agenda-personal-bdb58
export GOOGLE_CLOUD_PROJECT=agenda-personal-bdb58
npm ci --ignore-scripts --prefix firebase/functions --silent
node equipe/seguranca/conferir-firestore.cjs --projeto agenda-personal-bdb58; echo "saida=$?"
```

O bloco baixa só as pastas `firebase/` e `equipe/seguranca/` (menos de 1 MB, sem os pacotes do app) e instala o SDK
que o projeto já usa, sem rodar scripts de instalação.

4. Copie e envie **só estas linhas** da saída: `revisao …`, `agenda-personal-bdb58 / (default) em …`,
   `SHA-256 local …`, `SHA-256 publicado …`, a frase do resultado e `saida=…`.
   **Não envie** nada que o Google mostrar sobre login ou autorização.

## Como ler o resultado

| saida | Significado |
| --- | --- |
| 0 | As regras no ar são idênticas, byte a byte, às da `main`. |
| 1 | As regras no ar são outras. Compare o `SHA-256 publicado` com a tabela abaixo. Não publique nada sem revisão. |
| 2 | Inconclusivo: projeto errado, sem permissão de leitura ou SDK não instalado. Nada foi lido nem alterado. |

Versões conhecidas de `firebase/firestore.rules` (SHA-256 do arquivo em cada commit):

| SHA-256 | Versão |
| --- | --- |
| `a7d9aff2a662c134b763553674375eaa7326baab6d9b5bbfe2b8af43247dbc20` | `main` desde 17/12 (1.12.382, #319): o aluno corrige o próprio cadastro. Conferida no ar em 24/12/2026. |
| `accf96843094060eb796b0748883f4a8d076328a355f1b7ed883ffc21b12cacc` | Exclusão definitiva do aluno (08/12, #208), sem a correção do cadastro pelo aluno. |
| `0dcb0ee04968c7902be88c82592dae8632ed3e35110ed6c73f46ee1df515faf4` | Sons do treino pelo Firestore (1.12.339, 02/12), sem as regras da exclusão. |
| `bca125f8de658c80c447844a2e3826395f86e1b37dd950d8bc050e9115034a7d` | Foto do aluno pelo Firestore (1.12.338, 02/12). |
| `27845bb36dba6c59d24004ba8e6aabc96bac14d0a94a4c2a5d4b5eef431c2001` | Etapa 1 (ramo `claude/sair-chatgpt-etapa1`, publicada em 02/12 às 14:46). |
| `0828de9289abbeb3291960747642a371eda0a4ff5903f77b81be35779226bdd9` | Publicada em 28/11 (PR #72). |

Se o SHA publicado não estiver na tabela, as regras foram editadas fora do repositório (por exemplo, direto no console).

## Se der `saida=2`

- Confira se o projeto escolhido no topo do console é `agenda-personal-bdb58` e rode o bloco de novo.
- Se continuar, rode `gcloud auth application-default login` **dentro do próprio Cloud Shell** e siga o que aparecer
  ali mesmo. O código que o Google mostrar é só para essa tela: nunca o envie a ninguém. Depois rode de novo só a
  última linha do bloco (`node equipe/seguranca/conferir-firestore.cjs …`).

## Limites

Compara um único arquivo de regras do banco `(default)`. Não confere Authentication, App Check, IAM nem os dados dos
alunos. Não substitui o teste no aparelho. Para apagar a pasta baixada depois: `rm -rf ~/conferir-regras`.
