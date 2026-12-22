#!/usr/bin/env bash
# Roda dentro do emulador do GitHub (Android 14): aviso de troca de treino. Falha o job se algum cenário falhar. Não publica nada.
set -u
P=com.tiagolima.agendapersonal; R=$P.test/androidx.test.runner.AndroidJUnitRunner; FALHAS=0
ok() { if [ "$2" = 1 ]; then echo "OK     $1"; else echo "FALHOU $1"; FALHAS=$((FALHAS + 1)); fi; }
# Horário do alarme PENDENTE, ou nada. O dumpsys também lista alarmes cancelados e estatísticas; só os pendentes têm "origWhen" logo abaixo.
alarme() { adb shell dumpsys alarm | tr -d '\r' | grep -A1 "^ *tag=\*walarm\*:$P.AVISO_TROCA" | grep -o "origWhen=[0-9-]* [0-9:]*" | cut -d= -f2 | sort -u; }
conferir_alarme() { local a; a="$(alarme)"; echo "       pendente: ${a:-nenhum}"; [ "$a" = "$2" ]; ok "$1" $((1 - $?)); }
na_barra() { adb shell dumpsys notification --noredact | grep -A60 "pkg=$P" | grep -F "$1" | head -1; }
esperar() { for _ in $(seq 1 "$2"); do [ -n "$(na_barra "$1")" ] && return 0; sleep 2; done; return 1; }

adb install -r -g "$APP_APK"; adb install -r -g "$TEST_APK"
echo "Android $(adb shell getprop ro.build.version.release)"
adb root; sleep 5; adb wait-for-device
adb shell appops set $P SCHEDULE_EXACT_ALARM allow
adb shell settings put global auto_time 0
adb logcat -c
adb shell am instrument -w -r -e class "$P.AvisoTrocaSimulation" "$R" | tee /tmp/troca.txt
grep -q "^OK (5 tests)" /tmp/troca.txt; ok "instrumentação: teste, WhatsApp, ponte, toque, recentes e marcação (5)" $((1 - $?))
NOVE="$(adb shell "date -d @\$((\$(date +%s) + 86400)) +%Y-%m-%d" | tr -d '\r') 09:00:00"

echo "===== Atualizar o app por cima, com ele fechado"
conferir_alarme "CONTROLE: a instrumentação para o app à força, e o Android apaga os alarmes" ""
adb install -r -g "$APP_APK"; sleep 8
conferir_alarme "depois de atualizar o app, o alarme volta sozinho para as 9h" "$NOVE"

echo "===== Ligar o celular: o Android esquece os alarmes e avisa o app"
adb shell am force-stop $P; sleep 2
conferir_alarme "CONTROLE: parado, sem alarme" ""
adb shell am broadcast --include-stopped-packages -a android.intent.action.BOOT_COMPLETED -p $P >/dev/null; sleep 6
conferir_alarme "ao ligar, o alarme volta sozinho" "$NOVE"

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
