#!/usr/bin/env bash
# Simula a remoção dos pacotes históricos da raiz (limpeza de 17/12/2026, opção B) SEM tocar no GitHub nem na main: tudo acontece num
# repositório temporário criado a partir deste clone. Uso (da raiz): bash equipe/testes/limpeza/simular-remocao.sh [--mecanismo-real]
# Confere (PRE-LIMPEZA.md, condições 3, 4 e 5):
#  1. clone RASO (--depth 1, como o CI) sem os pacotes: os 8 testes obrigatórios passam, buscando o que falta no commit fixo;
#  2. clone COMPLETO sem os pacotes: os 8 testes passam, achando no histórico;
#  3. recuperação: os N pacotes vêm do commit fixo com o SHA-256 da lista;
#  4. assinatura: um commit só de remoções não seleciona nada para assinar (o mesmo trecho do assinar-atualizacoes-agenda.yml);
#     um commit que remove E traz um pacote novo seleciona o novo (por isso o PR de remoção não pode trazer .agenda.json novo).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../../.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/simular-remocao.XXXXXX")"
trap 'rm -rf "$T"' EXIT
LISTA="$RAIZ/equipe/canonico/pacotes-historicos.json"
FIXO="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["commit"])' "$LISTA")"
mapfile -t ARQS < <(python3 -c 'import json,sys;[print(x["arquivo"]) for x in json.load(open(sys.argv[1]))["arquivos"]]' "$LISTA")
falhas=0
ok(){ echo "OK $*"; }
falhou(){ echo "FALHOU $*"; falhas=$((falhas+1)); }

# Origem temporária com o commit atual (HEAD deste clone) e o commit fixo. Commits feitos sem checkout (índice temporário).
git -C "$RAIZ" cat-file -e "$FIXO^{commit}" 2>/dev/null || git -C "$RAIZ" fetch -q --no-tags --depth=1 origin "$FIXO"
git clone -q --bare "$RAIZ" "$T/origem.git"
git -C "$T/origem.git" fetch -q "$RAIZ" "$(git -C "$RAIZ" rev-parse HEAD)" "$FIXO"
git -C "$T/origem.git" config uploadpack.allowAnySHA1InWant true   # o GitHub aceita buscar commit alcançável pelo SHA
BASE="$(git -C "$RAIZ" rev-parse HEAD)"
commit_sem(){ # $1 = nome do ramo; $2 (opcional) = arquivo novo a acrescentar
  local idx="$T/idx.$1"; GIT_INDEX_FILE="$idx" git -C "$T/origem.git" read-tree "$BASE"
  GIT_INDEX_FILE="$idx" git -C "$T/origem.git" rm -q --cached -- "${ARQS[@]}"
  if [[ -n "${2:-}" ]]; then local b; b="$(git -C "$T/origem.git" hash-object -w "$2")"; GIT_INDEX_FILE="$idx" git -C "$T/origem.git" update-index --add --cacheinfo 100644 "$b" "$(basename "$2")"; fi
  local tree c; tree="$(GIT_INDEX_FILE="$idx" git -C "$T/origem.git" write-tree)"
  c="$(GIT_AUTHOR_NAME=simulacao GIT_AUTHOR_EMAIL=simulacao@example.invalid GIT_COMMITTER_NAME=simulacao GIT_COMMITTER_EMAIL=simulacao@example.invalid git -C "$T/origem.git" commit-tree "$tree" -p "$BASE" -m "simulação: remover ${#ARQS[@]} pacotes históricos")"
  git -C "$T/origem.git" update-ref "refs/heads/$1" "$c"
}
commit_sem simulacao
[[ -z "$(git -C "$T/origem.git" diff --name-only --diff-filter=AM "$BASE" simulacao -- '*.agenda.json')" ]] && ok "o commit de remoção não adiciona nem altera nenhum .agenda.json" || falhou "o commit de remoção traz .agenda.json novo ou alterado"

obrigatorios(){ # roda os 8 testes obrigatórios na pasta $1
  ( cd "$1"
    python3 -I tools/montar-zip-android.py >/dev/null
    node equipe/testes/regressao/testar-verificador.cjs >/dev/null
    python3 -I equipe/testes/verificar_funcionalidades.py >/dev/null
    node equipe/canonico/gerar-manifesto.cjs --conferir >/dev/null
    node equipe/canonico/relatorio.cjs --conferir >/dev/null
    node equipe/canonico/conferir-raiz.cjs >/dev/null
    node --test equipe/seguranca/testes/segredos.test.cjs >/dev/null
    node tools/verificar-segredos.cjs >/dev/null )
}

# 1. Clone raso, como o actions/checkout do CI.
git clone -q --depth 1 --branch simulacao "file://$T/origem.git" "$T/raso"
n_raiz="$(cd "$T/raso" && ls -1 *.agenda.json | wc -l)"
[[ "$(git -C "$T/raso" rev-parse --is-shallow-repository)" == true ]] && ! git -C "$T/raso" cat-file -e "$FIXO^{commit}" 2>/dev/null && ok "clone raso sem os ${#ARQS[@]} pacotes ($n_raiz ficam na raiz) e sem o commit fixo" || falhou "o clone raso não está no estado esperado"
if obrigatorios "$T/raso"; then ok "clone raso: 8 testes obrigatórios passaram"; else falhou "clone raso: algum teste obrigatório reprovou"; fi
git -C "$T/raso" cat-file -e "$FIXO^{commit}" 2>/dev/null && ok "clone raso: o que faltava veio do commit fixo (buscado pelo SHA)" || falhou "clone raso: o commit fixo não foi buscado"
if [[ "${1:-}" == --mecanismo-real ]]; then
  ( cd "$T/raso" && python3 -I equipe/testes/regressao/mecanismo-real.py >/dev/null ) && ok "clone raso: mecanismo-real aprovado" || falhou "clone raso: mecanismo-real reprovou"
fi

# 2. Clone completo (com histórico).
git clone -q --branch simulacao "$T/origem.git" "$T/completo"
if obrigatorios "$T/completo"; then ok "clone completo: 8 testes obrigatórios passaram"; else falhou "clone completo: algum teste obrigatório reprovou"; fi

# 3. Recuperação de cada pacote pelo commit fixo, num clone raso novo.
git clone -q --depth 1 --branch simulacao "file://$T/origem.git" "$T/recuperar"
( cd "$T/recuperar" && node equipe/canonico/conferir-pacotes-historicos.cjs --conteudo >/dev/null ) && ok "recuperação: ${#ARQS[@]}/${#ARQS[@]} pacotes do commit fixo com o SHA-256 da lista" || falhou "recuperação: algum pacote não confere"

# 4. Assinatura: o trecho de seleção do workflow, sem mudar nada, com BEFORE = commit anterior ao push.
selecao(){ # $1 = pasta do clone (raso, no commit do push)
  local saida="$T/saida.$RANDOM" rt="$T/rt.$RANDOM"; mkdir -p "$rt"; : > "$saida"
  git -C "$1" fetch -q --no-tags --depth=1 origin "$BASE"
  python3 -c 'import sys,re,textwrap;y=open(sys.argv[1],encoding="utf-8").read();m=re.search(r"python3 - <<.PY.\n(.*?)\n\s*PY\n",y,re.S);print(textwrap.dedent(m.group(1)))' "$RAIZ/.github/workflows/assinar-atualizacoes-agenda.yml" > "$T/selecao.py"
  ( cd "$1" && GITHUB_EVENT_NAME=push BEFORE="$BASE" RUNNER_TEMP="$rt" GITHUB_OUTPUT="$saida" python3 -I "$T/selecao.py" ) > "$T/selecao.txt" 2>&1 || true
  if grep -q 'assinar=true' "$saida"; then cat "$rt/agenda-sign/files.json"; else echo "NADA: $(tail -1 "$T/selecao.txt")"; fi
}
r="$(selecao "$T/raso")"
[[ "$r" == "NADA: Nenhum pacote novo ou alterado." ]] && ok "assinatura: push só de remoções não seleciona nada ($r)" || falhou "assinatura: push só de remoções selecionou: $r"
python3 - "$RAIZ" "$T/AgendaPersonal-9.9.999-Simulacao-Nao-Assinar.agenda.json" <<'PY'
import json,sys,pathlib
m=json.load(open(pathlib.Path(sys.argv[1])/'equipe/canonico/manifesto.json'))
p=json.load(open(pathlib.Path(sys.argv[1])/m['referencia']['arquivo']));p['notes']='SIMULAÇÃO: nunca assinar.'
open(sys.argv[2],'w').write(json.dumps(p))
PY
commit_sem misto "$T/AgendaPersonal-9.9.999-Simulacao-Nao-Assinar.agenda.json"
git clone -q --depth 1 --branch misto "file://$T/origem.git" "$T/misto"
( cd "$T/misto" && python3 -I tools/montar-zip-android.py >/dev/null )
r="$(selecao "$T/misto")"
[[ "$r" == '["AgendaPersonal-9.9.999-Simulacao-Nao-Assinar.agenda.json"]' ]] && ok "assinatura: push com remoções E um pacote novo seleciona o novo (risco confirmado: o PR de remoção não pode trazer .agenda.json)" || falhou "assinatura: caso misto inesperado: $r"

echo "$([[ $falhas == 0 ]] && echo 'RESULTADO: APROVADO' || echo "RESULTADO: REPROVADO ($falhas)")"
exit $((falhas > 0))
