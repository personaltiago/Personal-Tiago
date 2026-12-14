package com.tiagolima.agendapersonal;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.UiAutomation;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.FixMethodOrder;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.runners.MethodSorters;

/**
 * Simulação do descanso (só roda no GitHub; não entra no APK; não muda o app).
 *
 * Cada cenário abre o app de verdade, inicia o descanso pela mesma ponte da página do professor
 * (window.Android.startWorkoutRest), espera o FIM do descanso e grava uma linha do tempo medida no próprio aparelho:
 *  - "registro": cada mensagem que o app grava em AlarmStore (last_delivery / last_delivery_at), por exemplo
 *    "Toque do descanso iniciado pela Agenda Personal." = pedido de reprodução iniciado (MediaPlayer);
 *  - "notificacao": cada notificação do app que aparece ou some (id 174405 = serviço do toque do descanso);
 *  - "plano": quando o plano 'workout-rest' é gravado ou apagado.
 * O teste NÃO decide aprovação: quem decide é simulacao/avaliar.py, com os critérios de simulacao/criterios.json.
 * Cada cenário grava <id>.json com "completo": true só no fim; se algo quebrar, grava o erro e "completo": false.
 */
@RunWith(AndroidJUnit4.class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
public class LockScreenRestSimulation {
    private static final String PKG = "com.tiagolima.agendapersonal";
    private static final String ALARM_PREFS = "agenda_personal_native_alarms";
    private static final int DESCANSO_S = 20;
    private final Instrumentation ins = InstrumentationRegistry.getInstrumentation();
    private final UiAutomation ui = ins.getUiAutomation();
    private final Context app = ins.getTargetContext();

    // ---------- cenários ----------
    @Test public void s01_telaLigada() throws Exception {
        new Cenario("s01-tela-ligada", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s02_telaBloqueada() throws Exception {
        new Cenario("s02-tela-bloqueada", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.bloquear();
            c.print("bloqueada");
            c.esperarAte(c.fim() + 10_000);
            c.print("depois-do-fim");
        });
    }

    @Test public void s03_segundoPlano() throws Exception {
        new Cenario("s03-segundo-plano", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.marca("home", sh("input keyevent KEYCODE_HOME"));
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s05_alarmesExatosNegados() throws Exception {
        new Cenario("s05-exatos-negados", "deny", true).rodar(c -> {
            c.marca("canScheduleExactAlarms", String.valueOf(podeAlarmeExato()));
            c.iniciar(DESCANSO_S);
            c.bloquear();
            c.esperarDisparoOuAte(c.fim() + 120_000);
            c.esperarAte(System.currentTimeMillis() + 8_000);
        });
    }

    @Test public void s07_notificacoesNegadas() throws Exception {
        new Cenario("s07-notificacoes-negadas", "allow", false).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.bloquear();
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s08_cancelamentoAntesDoFim() throws Exception {
        new Cenario("s08-cancelamento", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.esperarAte(c.inicio() + 8_000);
            c.marca("cancelar", c.js("String(window.Android.cancelWorkoutRest())"));
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s09_alteracaoDoTempoParaAntes() throws Exception {
        new Cenario("s09-alteracao-para-antes", "allow", true).rodar(c -> {
            c.iniciar(30);
            long antigo = c.fim();
            c.esperarAte(c.inicio() + 5_000);
            c.iniciar(15);   // o novo fim (≈ +20 s) fica antes do antigo (≈ +30 s)
            c.marca("fimAntigo", String.valueOf(antigo));
            c.esperarAte(Math.max(antigo, c.fim()) + 10_000);
        });
    }

    @Test public void s10_outroDescansoDepois() throws Exception {
        new Cenario("s10-outro-descanso-depois", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            long antigo = c.fim();
            c.esperarAte(c.inicio() + 5_000);
            c.iniciar(25);   // o novo fim (≈ +30 s) fica depois do antigo (≈ +20 s): o antigo não pode tocar
            c.marca("fimAntigo", String.valueOf(antigo));
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s11_doisDescansosSucessivos() throws Exception {
        new Cenario("s11-dois-sucessivos", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.esperarAte(c.fim() + 8_000);
            c.iniciar(DESCANSO_S);
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s12_retornoAoAppDepoisDoFim() throws Exception {
        new Cenario("s12-retorno-depois-do-fim", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S);
            c.marca("home", sh("input keyevent KEYCODE_HOME"));
            c.esperarAte(c.fim() + 8_000);
            c.reabrir();
            c.marca("statusDepoisDeReabrir", c.js("String(window.Android.getTimerOverlayStatus())"));
            c.marca("planoDepoisDeReabrir", String.valueOf(plano()));
            c.esperarAte(System.currentTimeMillis() + 5_000);
        });
    }

    @Test public void s13_bloqueioEDesbloqueioRepetidos() throws Exception {
        new Cenario("s13-bloqueio-repetido", "allow", true).rodar(c -> {
            c.iniciar(DESCANSO_S + 5);
            for (int i = 0; i < 4; i++) {
                c.bloquear();
                c.esperarAte(System.currentTimeMillis() + 2_000);
                c.desbloquear();
                c.esperarAte(System.currentTimeMillis() + 2_000);
            }
            c.bloquear();
            c.esperarAte(c.fim() + 10_000);
        });
    }

    @Test public void s24_somConfigurado() throws Exception {
        new Cenario("s24-som-configurado", "allow", true).rodar(c -> {
            Object canal = call("AudioSettings", "restChannelId", app);
            Object bundled = call("AudioSettings", "bundledRestSound", app);
            NotificationManager nm = app.getSystemService(NotificationManager.class);
            NotificationChannel ch = nm == null ? null : nm.getNotificationChannel(String.valueOf(canal));
            c.marca("canalDoDescanso", String.valueOf(canal));
            c.marca("somDoCanal", ch == null ? "canal ainda não criado" : String.valueOf(ch.getSound()));
            c.marca("somEmbutido", String.valueOf(bundled));
        });
    }

    // ---------- infraestrutura do cenário ----------
    interface Passos { void executar(Cenario c) throws Exception; }

    final class Cenario {
        final String id; final String alarmeExato; final boolean notificacoes;
        final JSONObject relatorio = new JSONObject();
        final JSONArray eventos = new JSONArray();
        final JSONArray inicios = new JSONArray();
        final File dir = new File(app.getExternalFilesDir(null), "simulacao");
        ActivityScenario<Activity> tela; WebView web;
        long inicio, fim;
        volatile boolean amostrando;
        Thread amostrador;

        Cenario(String id, String alarmeExato, boolean notificacoes) {
            this.id = id; this.alarmeExato = alarmeExato; this.notificacoes = notificacoes;
        }
        long inicio() { return inicio; }
        long fim() { return fim; }

        void rodar(Passos passos) throws Exception {
            dir.mkdirs();
            Bundle args = InstrumentationRegistry.getArguments();
            relatorio.put("cenario", id).put("commit", args.getString("commit", "desconhecido"))
                    .put("repeticao", args.getString("repeticao", "?")).put("android", Build.VERSION.RELEASE)
                    .put("sdk", Build.VERSION.SDK_INT).put("alarmesExatos", alarmeExato).put("notificacoes", notificacoes)
                    .put("completo", false);
            gravar();   // relatório parcial: se a instrumentação morrer, fica registrado como incompleto
            try {
                preparar();
                amostrador = new Thread(this::amostrar, "amostrador-" + id);
                amostrando = true;
                amostrador.start();
                abrir();
                passos.executar(this);
                relatorio.put("completo", true);
            } catch (Throwable erro) {
                relatorio.put("erro", String.valueOf(erro));
            } finally {
                amostrando = false;
                if (amostrador != null) amostrador.join(2_000);
                relatorio.put("eventos", eventos).put("descansos", inicios);
                try { call("AlarmScheduler", "cancelWorkoutRest", app); } catch (Throwable ignored) { }
                try { sh("input keyevent KEYCODE_WAKEUP"); sh("wm dismiss-keyguard"); } catch (Throwable ignored) { }
                if (tela != null) try { tela.close(); } catch (Throwable ignored) { }
                gravar();
                android.util.Log.i("AgendaSim", id + " completo=" + relatorio.optBoolean("completo"));
            }
        }

        void preparar() throws Exception {
            // As permissões são preparadas FORA do processo do app (simulacao/rodar.sh), antes de cada cenário: revogar
            // SCHEDULE_EXACT_ALARM ou POST_NOTIFICATIONS mata o processo do app, e a instrumentação roda nele.
            // Aqui só se confere que o ambiente é o que o cenário exige; se não for, o cenário fica incompleto (não aprova).
            boolean exatoEsperado = "allow".equals(alarmeExato);
            boolean notifAtual = app.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    == android.content.pm.PackageManager.PERMISSION_GRANTED;
            relatorio.put("ambienteExatoAtual", podeAlarmeExato()).put("ambienteNotificacaoAtual", notifAtual);
            if (podeAlarmeExato() != exatoEsperado || notifAtual != notificacoes) {
                throw new IllegalStateException("ambiente não preparado para " + id + ": exato=" + podeAlarmeExato()
                        + " (esperado " + exatoEsperado + "), notificações=" + notifAtual + " (esperado " + notificacoes + ")");
            }
            call("AlarmScheduler", "cancelWorkoutRest", app);
            call("AlarmStore", "recordDelivery", app, "(simulação: preparação de " + id + ")");
            relatorio.put("podeAlarmeExato", podeAlarmeExato());
            desbloquear();
        }

        void abrir() throws Exception {
            Intent launch = app.getPackageManager().getLaunchIntentForPackage(PKG);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            tela = ActivityScenario.launch(launch);
            Thread.sleep(12_000);   // a página do app carrega
            AtomicReference<WebView> achado = new AtomicReference<>();
            tela.onActivity(a -> achado.set(acharWebView(a)));
            web = achado.get();
            relatorio.put("webViewEncontrado", web != null);
            // Aluno fictício (o Android só aceita descanso de aluno da agenda), só neste emulador.
            relatorio.put("agendaPreparada", String.valueOf(call("AlarmStore", "saveSnapshot", app, new JSONObject(
                    "{\"workoutStudents\":[{\"id\":\"s\",\"name\":\"Aluno Simulação\"}],\"students\":[{\"id\":\"s\",\"name\":\"Aluno Simulação\"}]}"))));
        }

        void reabrir() throws Exception {
            if (tela != null) tela.close();
            tela = null;
            marca("reabrir", "");
            abrir();
        }

        void iniciar(int segundos) throws Exception {
            inicio = System.currentTimeMillis();
            fim = inicio + segundos * 1000L;
            String rest = new JSONObject().put("id", "sim-" + inicio).put("studentId", "s").put("planId", "p").put("dayId", "d")
                    .put("exerciseId", "e").put("student", "Aluno Simulação").put("exercise", "Exercício da simulação")
                    .put("seconds", segundos).put("endAt", fim).put("triggerAtMillis", fim).put("accent", "#9CC72C").toString();
            String resposta = js("String(window.Android.startWorkoutRest(" + JSONObject.quote(rest) + "))");
            inicios.put(new JSONObject().put("t", inicio).put("fim", fim).put("segundos", segundos).put("resposta", resposta));
            evento("iniciar", "segundos=" + segundos + " fim=" + fim + " resposta=" + resposta);
        }

        void bloquear() throws Exception { marca("bloquear", sh("input keyevent KEYCODE_SLEEP")); }

        void desbloquear() throws Exception {
            sh("input keyevent KEYCODE_WAKEUP");
            sh("wm dismiss-keyguard");
            evento("desbloquear", "");
        }

        void esperarAte(long quando) throws InterruptedException {
            long falta;
            while ((falta = quando - System.currentTimeMillis()) > 0) Thread.sleep(Math.min(falta, 500));
        }

        void esperarDisparoOuAte(long limite) throws Exception {
            while (System.currentTimeMillis() < limite) {
                synchronized (eventos) {
                    for (int i = 0; i < eventos.length(); i++) {
                        JSONObject e = eventos.getJSONObject(i);
                        if ("notificacao+".equals(e.getString("tipo")) && e.getString("detalhe").startsWith("174405")) return;
                    }
                }
                Thread.sleep(250);
            }
        }

        String js(String expressao) throws Exception {
            if (web == null) return "sem WebView";
            CountDownLatch pronto = new CountDownLatch(1);
            AtomicReference<String> valor = new AtomicReference<>("sem resposta");
            ins.runOnMainSync(() -> web.evaluateJavascript("(function(){try{return " + expressao + "}catch(e){return 'ERRO '+e}})()",
                    v -> { valor.set(v); pronto.countDown(); }));
            pronto.await(20, TimeUnit.SECONDS);
            return valor.get();
        }

        void marca(String nome, String detalhe) throws Exception { evento("marca:" + nome, detalhe == null ? "" : detalhe.trim()); }

        void print(String nome) throws Exception {
            Bitmap shot = ui.takeScreenshot();
            if (shot == null) { evento("print-falhou", nome); return; }
            // Reduzida (1/2) e em JPEG: evidência suficiente sem pesar no artefato.
            Bitmap menor = Bitmap.createScaledBitmap(shot, shot.getWidth() / 2, shot.getHeight() / 2, true);
            try (FileOutputStream out = new FileOutputStream(new File(dir, id + "-" + nome + ".jpg"))) {
                menor.compress(Bitmap.CompressFormat.JPEG, 70, out);
            }
            evento("print", nome);
        }

        void evento(String tipo, String detalhe) {
            try {
                synchronized (eventos) {
                    eventos.put(new JSONObject().put("t", System.currentTimeMillis()).put("tipo", tipo).put("detalhe", detalhe));
                }
            } catch (Exception ignored) { }
        }

        /** Amostra a cada 100 ms o que o app gravou/publicou. Só lê. */
        void amostrar() {
            SharedPreferences prefs = app.getSharedPreferences(ALARM_PREFS, Context.MODE_PRIVATE);
            NotificationManager nm = app.getSystemService(NotificationManager.class);
            long ultimoRegistro = prefs.getLong("last_delivery_at", 0L);
            Set<String> ativas = new HashSet<>();
            Boolean planoAntes = null;
            while (amostrando) {
                try {
                    long t = prefs.getLong("last_delivery_at", 0L);
                    if (t != ultimoRegistro) {
                        ultimoRegistro = t;
                        evento("registro", t + "|" + prefs.getString("last_delivery", ""));
                    }
                    Set<String> agora = new HashSet<>();
                    if (nm != null) for (StatusBarNotification n : nm.getActiveNotifications()) agora.add(n.getId() + "|" + n.getTag());
                    for (String n : agora) if (!ativas.contains(n)) evento("notificacao+", n);
                    for (String n : ativas) if (!agora.contains(n)) evento("notificacao-", n);
                    ativas = agora;
                    boolean temPlano = plano() != null;
                    if (planoAntes == null || temPlano != planoAntes) evento("plano", temPlano ? "gravado" : "ausente");
                    planoAntes = temPlano;
                    Thread.sleep(100);
                } catch (InterruptedException e) {
                    return;
                } catch (Throwable erro) {
                    evento("amostrador-erro", String.valueOf(erro));
                    try { Thread.sleep(100); } catch (InterruptedException e) { return; }
                }
            }
        }

        void gravar() throws Exception {
            try (FileOutputStream out = new FileOutputStream(new File(dir, id + ".json"))) {
                out.write(relatorio.toString(2).getBytes(StandardCharsets.UTF_8));
            }
        }
    }

    // ---------- utilidades (só leitura do app, por reflexão) ----------
    private Object plano() { return call("AlarmStore", "plan", app, "workout-rest"); }

    private boolean podeAlarmeExato() {
        android.app.AlarmManager am = app.getSystemService(android.app.AlarmManager.class);
        return Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms());
    }

    /** Métodos package-private do app, por reflexão (o class loader do APK de teste não importa). Devolve null se o retorno for null. */
    private static Object call(String cls, String method, Object... args) {
        try {
            Class<?> c = Class.forName(PKG + "." + cls, true, InstrumentationRegistry.getInstrumentation().getTargetContext().getClassLoader());
            for (Method m : c.getDeclaredMethods()) {
                if (m.getName().equals(method) && m.getParameterTypes().length == args.length) {
                    m.setAccessible(true);
                    return m.invoke(null, args);
                }
            }
            return "método não encontrado: " + cls + "." + method;
        } catch (Exception e) { return "erro " + e; }
    }

    private static WebView acharWebView(Activity activity) {
        for (Class<?> c = activity.getClass(); c != null; c = c.getSuperclass()) {
            for (Field f : c.getDeclaredFields()) {
                if (WebView.class.isAssignableFrom(f.getType())) {
                    try { f.setAccessible(true); return (WebView) f.get(activity); } catch (Exception ignored) { }
                }
            }
        }
        return null;
    }

    private String sh(String command) throws Exception {
        ParcelFileDescriptor pfd = ui.executeShellCommand(command);
        StringBuilder out = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ParcelFileDescriptor.AutoCloseInputStream(pfd), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) out.append(line).append('\n');
        }
        return out.toString();
    }
}
