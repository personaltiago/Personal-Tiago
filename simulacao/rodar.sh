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

instr="nao-executada"
if [ $falhou -eq 0 ]; then
  timeout 40m adb shell am instrument -w -r -e commit "$COMMIT" -e repeticao "$REPETICAO" \
    "$PKG.test/androidx.test.runner.AndroidJUnitRunner" > "$OUT/instrumentacao.txt" 2>&1
  rc=$?
  if [ $rc -eq 124 ]; then instr="tempo esgotado (40 min)"
  elif grep -q "INSTRUMENTATION_RESULT: shortMsg=" "$OUT/instrumentacao.txt"; then
    instr="$(grep -m1 'INSTRUMENTATION_RESULT: shortMsg=' "$OUT/instrumentacao.txt" | cut -d= -f2-)"
  elif grep -qE "^OK \([0-9]+ tests?\)" "$OUT/instrumentacao.txt"; then instr="ok"
  elif grep -q "^FAILURES!!!" "$OUT/instrumentacao.txt"; then instr="testes com erro (FAILURES)"
  else instr="saída inesperada (código $rc)"; fi
  [ "$instr" = ok ] || falhou=1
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
