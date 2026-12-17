#!/usr/bin/env bash
# Roda dentro do emulador do GitHub (reactivecircus/android-emulator-runner). Não publica nada.
# Escreve $OUT/infra.json com o estado de cada etapa de infraestrutura (instalação, instrumentação, coleta) e TERMINA COM
# ERRO se alguma delas falhar. Quem decide aprovado/reprovado é simulacao/avaliar.py (critérios em simulacao/criterios.json).
# Uso: OUT=<pasta> APP_APK=<apk> TEST_APK=<apk> COMMIT=<sha> REPETICAO=<n> bash simulacao/rodar.sh
set -u
OUT="${OUT:?}"; mkdir -p "$OUT"
PKG=com.tiagolima.agendapersonal
falhou=0
json() { python3 -I -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$1"; }

adb install -r -g "$APP_APK" > "$OUT/instalacao-app.txt" 2>&1; inst_app=$?
grep -q "^Success" "$OUT/instalacao-app.txt" || { [ $inst_app -eq 0 ] && inst_app=97; }
adb install -r -g "$TEST_APK" > "$OUT/instalacao-teste.txt" 2>&1; inst_teste=$?
grep -q "^Success" "$OUT/instalacao-teste.txt" || { [ $inst_teste -eq 0 ] && inst_teste=97; }
[ $inst_app -ne 0 ] || [ $inst_teste -ne 0 ] && falhou=1

android="$(adb shell getprop ro.build.version.release | tr -d '\r')"
adb shell locksettings set-disabled false >/dev/null 2>&1 || true   # sem senha: o teclado-padrão de bloqueio basta
adb shell settings put secure lock_screen_show_notifications 1
adb shell settings put secure lock_screen_allow_private_notifications 1
adb shell rm -rf "/sdcard/Android/data/$PKG/files/simulacao" >/dev/null 2>&1   # nunca reaproveitar resultado antigo
adb logcat -c

# Um cenário por chamada de instrumentação. As permissões (alarme exato, notificações) são preparadas AQUI, fora do processo do
# app, porque revogá-las mata o processo do app e a instrumentação roda dentro dele (foi o que derrubou as 3 repetições de 10/12).
# Formato: método:alarme-exato(allow|deny):notificações(grant|revoke)
CENARIOS="s01_telaLigada:allow:grant s02_telaBloqueada:allow:grant s03_segundoPlano:allow:grant
s05_alarmesExatosNegados:deny:grant s07_notificacoesNegadas:allow:revoke s08_cancelamentoAntesDoFim:allow:grant
s09_alteracaoDoTempoParaAntes:allow:grant s10_outroDescansoDepois:allow:grant s11_doisDescansosSucessivos:allow:grant
s12_retornoAoAppDepoisDoFim:allow:grant s13_bloqueioEDesbloqueioRepetidos:allow:grant s24_somConfigurado:allow:grant
s14_aumentoDoPrazoMesmoDescanso:allow:grant s15_reducaoDoPrazoMesmoDescanso:allow:grant s16_novoDescansoOutroAlunoEExercicio:allow:grant
s17_solicitacaoIdenticaRepetida:allow:grant s18_alteracoesSucessivasDoPrazo:allow:grant s19_cancelamentoSeguidoDeNovoDescanso:allow:grant
s20_solicitacaoInvalidaDuranteDescansoValido:allow:grant s21_reagendamentoComTelaBloqueada:allow:grant
s22_reagendamentoSegundoPlanoERetorno:allow:grant s26_reagendamentoComAlarmesExatosNegados:deny:grant
s27_reagendamentoComNotificacoesNegadas:allow:revoke"
instr="nao-executada"; problemas=""
if [ $falhou -eq 0 ]; then
  for item in $CENARIOS; do
    metodo="${item%%:*}"; resto="${item#*:}"; alarme="${resto%%:*}"; notif="${resto#*:}"
    adb shell pm "$notif" "$PKG" android.permission.POST_NOTIFICATIONS >/dev/null 2>&1
    adb shell appops set "$PKG" SCHEDULE_EXACT_ALARM "$alarme" >/dev/null 2>&1
    adb shell appops set "$PKG" USE_EXACT_ALARM "$alarme" >/dev/null 2>&1
    sleep "${PAUSA_S:-3}"   # o sistema pode reiniciar o processo do app ao mudar a permissão; deixa assentar antes de instrumentar
    timeout 12m adb shell am instrument -w -r -e class "$PKG.LockScreenRestSimulation#$metodo" \
      -e commit "$COMMIT" -e repeticao "$REPETICAO" \
      "$PKG.test/androidx.test.runner.AndroidJUnitRunner" > "$OUT/instrumentacao-$metodo.txt" 2>&1
    rc=$?
    if [ $rc -eq 124 ]; then r="tempo esgotado (12 min)"
    elif grep -q "INSTRUMENTATION_RESULT: shortMsg=" "$OUT/instrumentacao-$metodo.txt"; then
      r="$(grep -m1 'INSTRUMENTATION_RESULT: shortMsg=' "$OUT/instrumentacao-$metodo.txt" | cut -d= -f2-)"
    elif grep -qE "^OK \([0-9]+ tests?\)" "$OUT/instrumentacao-$metodo.txt"; then r="ok"
    elif grep -q "FAILURES!!!" "$OUT/instrumentacao-$metodo.txt"; then r="testes com erro (FAILURES)"
    else r="saída inesperada (código $rc)"; fi
    if [ "$r" != ok ]; then
      problemas="$problemas $metodo: $r;"; falhou=1
      # Diagnóstico no próprio log do job (o artefato nem sempre é acessível): por que o processo caiu neste cenário.
      echo "::group::diagnóstico $metodo ($r)"
      tail -n 40 "$OUT/instrumentacao-$metodo.txt" 2>/dev/null || true
      adb logcat -d -v time 2>/dev/null | grep -E "AndroidRuntime|FATAL|Process: $PKG|ActivityManager.*($PKG|Killing|died)|appops|lowmemorykiller" | tail -n 80 || true
      echo "::endgroup::"
    fi
  done
  if [ -z "$problemas" ]; then instr="ok"; else instr="falhas:$problemas"; fi
fi

coleta="ok"
adb pull "/sdcard/Android/data/$PKG/files/simulacao/." "$OUT/" > "$OUT/coleta.txt" 2>&1 || { coleta="adb pull falhou"; falhou=1; }
ls "$OUT"/s*.json >/dev/null 2>&1 || { [ "$coleta" = ok ] && coleta="nenhum relatório de cenário coletado"; falhou=1; }
adb logcat -d -v time | grep -E "AgendaSim|AndroidRuntime|FATAL|$PKG|AlarmManager.*$PKG" | tail -600 > "$OUT/logcat.txt" 2>/dev/null || true
adb shell dumpsys alarm | grep -A3 "$PKG" | head -80 > "$OUT/alarmes.txt" 2>/dev/null || true

cat > "$OUT/infra.json" <<EOF
{"commit": $(json "$COMMIT"), "repeticao": $(json "$REPETICAO"), "android": $(json "$android"),
 "emulador": $(json "${EMULADOR:-}"), "compilacao": "ok", "instalacao_app": $inst_app, "instalacao_teste": $inst_teste,
 "apk_sha256": $(json "$(sha256sum "$APP_APK" | cut -c1-64)"), "apk_teste_sha256": $(json "$(sha256sum "$TEST_APK" | cut -c1-64)"),
 "instrumentacao": $(json "$instr"), "coleta": $(json "$coleta")}
EOF
cat "$OUT/infra.json"
exit $falhou
