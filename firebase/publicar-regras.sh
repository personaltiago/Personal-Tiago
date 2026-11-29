#!/usr/bin/env bash
# Publica só as regras do Firestore (firebase/firestore.rules). Não mexe em funções, hosting
# nem em qualquer outro recurso do projeto.
# Rodar no Cloud Shell do console do Firebase, que já entra logado na conta do Tiago (dono do projeto).
# O próprio comando de deploy valida a sintaxe das regras antes de ativá-las: se houver erro,
# ele para aí e nada é publicado.
# Comando único para colar no Cloud Shell:
#   git clone --depth 1 --filter=blob:none --sparse https://github.com/personaltiago/Personal-Tiago.git ap && cd ap && git sparse-checkout set firebase && bash firebase/publicar-regras.sh
set -euo pipefail
PROJETO=agenda-personal-bdb58
cd "$(dirname "$0")"

echo "Publicando as regras do Firestore (valida a sintaxe antes de ativar)..."
npx -y firebase-tools@latest deploy --only firestore:rules --project "$PROJETO"

echo "Pronto: regras do Firestore publicadas."
