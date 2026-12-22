#!/usr/bin/env bash
# Roda dentro do emulador do GitHub (Android 14): aviso de troca de treino. Falha o job se algum cenário falhar. Não publica nada.
set -u
P=com.tiagolima.agendapersonal; R=$P.test/androidx.test.runner.AndroidJUnitRunner; FALHAS=0
ok() { if [ "$2" = 1 ]; then echo "OK     $1"; else echo "FALHOU $1"; FALHAS=$((FALHAS + 1)); fi; }
alarme() { adb shell dumpsys alarm | grep -c "AVISO_TROCA" || true; }
na_barra() { adb shell dumpsys notification --noredact | grep -A60 "pkg=$P" | grep -F "$1" | head -1; }
esperar() { for _ in $(seq 1 "$2"); do [ -n "$(na_barra "$1")" ] && return 0; sleep 2; done; return 1; }

adb install -r -g "$APP_APK"; adb install -r -g "$TEST_APK"
echo "Android $(adb shell getprop ro.build.version.release)"
adb root; sleep 5; adb wait-for-device
adb shell appops set $P SCHEDULE_EXACT_ALARM allow
adb shell settings put global auto_time 0
adb logcat -c
adb shell am instrument -w -r -e class "$P.AvisoTrocaSimulation" "$R" | tee /tmp/troca.txt
grep -q "^OK (4 tests)" /tmp/troca.txt; ok "instrumentação: teste, WhatsApp, ponte, toque e marcação (4)" $((1 - $?))

echo "===== Atualizar o app por cima, com ele fechado"
ok "alarme marcado para amanhã" $(( $(alarme) > 0 ))
adb install -r -g "$APP_APK"; sleep 8
ok "depois de atualizar o app, o alarme continua marcado" $(( $(alarme) > 0 ))

echo "===== 9h de amanhã, com o app fechado"
adb shell am kill $P; adb shell input keyevent KEYCODE_HOME; adb shell input keyevent KEYCODE_SLEEP; sleep 2
[ -z "$(na_barra 'alunos para trocar o treino')" ]; ok "antes das 9h não há aviso" $((1 - $?))
AMANHA=$(adb shell "date -d @\$((\$(date +%s) + 86400)) +%m%d" | tr -d '\r'); ANO=$(adb shell "date -d @\$((\$(date +%s) + 86400)) +%Y" | tr -d '\r')
adb shell "date ${AMANHA}0859${ANO}.40"; adb shell am broadcast -a android.intent.action.TIME_SET >/dev/null; adb shell date
esperar "2 alunos para trocar o treino" 45; ok "às 9h o aviso aparece, com o app fechado e a tela apagada" $((1 - $?))
adb shell date; na_barra "2 alunos para trocar o treino"; na_barra "Bia Teste"
[ -n "$(na_barra 'Bia Teste e Caio Teste')" ]; ok "um aviso só, com os dois nomes" $((1 - $?))

echo "===== SIMULAÇÃO: $FALHAS falha(s)"
if [ "$FALHAS" -ne 0 ] || grep -q "FAILURES!!!\|Process crashed" /tmp/troca.txt; then
  adb shell dumpsys alarm | grep -B2 -A8 "AVISO_TROCA" | head -40
  adb logcat -d -v time | grep -E "AndroidRuntime|agendapersonal|FATAL" | tail -100
  echo "SIMULAÇÃO REPROVADA"; exit 1
fi
echo "SIMULAÇÃO APROVADA"
