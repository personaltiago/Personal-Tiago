#!/usr/bin/env bash
# Publica os avisos no celular do professor e o aviso do fim do descanso do aluno (Cloud Functions for Firebase, grupo "avisos").
# Rodar no Cloud Shell do console do Firebase, que já entra logado na conta do Tiago (dona do projeto).
# Comando único para colar no Cloud Shell:
#   git clone --depth 1 --filter=blob:none --sparse https://github.com/personaltiago/Personal-Tiago.git ap && cd ap && git sparse-checkout set firebase && bash firebase/publicar.sh
# Só publica as funções do grupo "avisos": não mexe nas regras do Firestore, nos dados dos alunos nem em outras funções.
# Precisa do plano Blaze. Se der "aguarde alguns minutos e tente de novo" na primeira vez, é só rodar o comando de novo.
set -euo pipefail
PROJETO=agenda-personal-bdb58
cd "$(dirname "$0")"

echo "1/5 Descobrindo a região do banco (o gatilho de cadastro precisa ficar nela)..."
LOCAL=$(gcloud firestore databases describe --database='(default)' --project "$PROJETO" --format='value(locationId)')
case "$LOCAL" in
  nam5) REGIAO=us-central1 ;;
  eur3) REGIAO=europe-west1 ;;
  "") echo "Não consegui ler a região do banco. Confira se este é o projeto $PROJETO." >&2; exit 1 ;;
  *) REGIAO="$LOCAL" ;;
esac
echo "    banco em $LOCAL: gatilho em $REGIAO"
printf '{"firestore":"%s"}\n' "$REGIAO" > functions/regiao.json

echo "2/5 Ligando as notificações, a fila de horário (Cloud Tasks) e o cofre de chaves (Secret Manager)..."
gcloud services enable fcm.googleapis.com cloudtasks.googleapis.com secretmanager.googleapis.com --project "$PROJETO"

echo "3/5 Instalando as bibliotecas..."
npm --prefix functions ci --omit=dev --no-audit --no-fund

echo "4/5 Chaves do aviso do descanso: criadas só na primeira vez; a privada fica no Secret Manager, nunca no GitHub..."
if gcloud secrets describe DESCANSO_PUSH_CHAVES --project "$PROJETO" >/dev/null 2>&1; then
  echo "    já existem: mantidas (trocar as chaves obrigaria cada aluno a ativar o aviso de novo)"
else
  ARQ=$(mktemp)
  node -e "process.stdout.write(JSON.stringify(require('./functions/node_modules/web-push').generateVAPIDKeys()))" > "$ARQ"
  npx -y firebase-tools@latest functions:secrets:set DESCANSO_PUSH_CHAVES --data-file "$ARQ" --project "$PROJETO" --force
  shred -u "$ARQ" 2>/dev/null || rm -f "$ARQ"
fi

echo "5/5 Publicando (leva uns minutos)..."
npx -y firebase-tools@latest deploy --only functions:avisos --project "$PROJETO" --force

echo "Pronto: publicados avisoNovoCadastro, registrarAparelho, testarAviso, descansoAluno e descansoAlunoFim."
