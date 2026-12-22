package com.tiagolima.agendapersonal;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.FixMethodOrder;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.runners.MethodSorters;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

/**
 * Aviso de troca de treino (Android 1.217) no emulador do GitHub (Android 14). Só roda no GitHub; não vai para o APK. Dados fictícios.
 * Confere o caminho real do Android: alarme, receptor, notificação com a tela apagada, botão do WhatsApp, toque que abre o app e a ponte
 * window.Android. O horário das 9h e a remarcação depois de atualizar o app são conferidos por rodar-aviso-troca.sh, com o app fechado.
 * Não confere a economia de bateria do Xiaomi, que o emulador não tem.
 */
@RunWith(AndroidJUnit4.class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
public class AvisoTrocaSimulation {
    private static final String PKG = "com.tiagolima.agendapersonal";
    private final Instrumentation ins = InstrumentationRegistry.getInstrumentation();
    private final Context app = ins.getTargetContext();
    private final NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);

    @Before public void preparar() throws Exception {
        sh("pm grant " + PKG + " android.permission.POST_NOTIFICATIONS");
        nm.cancelAll();
        sh("input keyevent KEYCODE_WAKEUP");
        sh("wm dismiss-keyguard");
    }

    @Test public void a_testeComTelaApagada() throws Exception {
        long pedido = System.currentTimeMillis();
        assertEquals(Boolean.TRUE, call("testar", app));
        sh("input keyevent KEYCODE_SLEEP");
        Thread.sleep(1200);
        assertFalse("a tela deveria estar apagada", ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).isInteractive());
        StatusBarNotification n = esperar("teste", 25000);
        sh("input keyevent KEYCODE_WAKEUP");
        assertNotNull("o aviso de teste não apareceu", n);
        assertEquals("troca_treino", n.getNotification().getChannelId());
        long espera = n.getPostTime() - pedido;
        assertTrue("deveria sair em cerca de 10 s: " + espera + " ms", espera >= 9500 && espera < 16000);
    }

    @Test public void b_avisoComWhatsApp() throws Exception {
        LocalDate hoje = LocalDate.now();
        assertEquals(Boolean.TRUE, call("sincronizar", app, "{\"versao\":1,\"avisos\":[" + item("a", "Ana Teste", hoje, "69 90000-0000") + "]}"));
        long quando = new JSONObject(String.valueOf(call("status", app))).getLong("quando");
        assertTrue("sem alarme marcado", quando > System.currentTimeMillis());
        assertEquals(Boolean.TRUE, call("disparar", app, false, quando));
        StatusBarNotification n = esperar("troca:" + hoje, 5000);
        assertNotNull(n);
        Notification x = n.getNotification();
        assertEquals("Trocar o treino de Ana Teste", x.extras.getString(Notification.EXTRA_TITLE));
        assertEquals("3 meses com a mesma ficha.", String.valueOf(x.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals(1, x.actions.length);
        assertEquals("Chamar no WhatsApp", String.valueOf(x.actions[0].title));
        assertTrue("o botão precisa abrir uma tela", x.actions[0].actionIntent.isActivity());
        assertFalse("nome na tela bloqueada", String.valueOf(x.publicVersion.extras).contains("Ana"));
        // "Já falei": o prazo anda e o aviso sai da barra.
        call("sincronizar", app, "{\"versao\":1,\"avisos\":[" + item("a", "Ana Teste", hoje.plusMonths(3), "") + "]}");
        Thread.sleep(1500);
        assertEquals("o aviso resolvido continua na barra", null, achar("troca:" + hoje));
    }

    @Test public void c_pelaPonteEToque() throws Exception {
        Intent launch = app.getPackageManager().getLaunchIntentForPackage(PKG);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        try (ActivityScenario<Activity> scenario = ActivityScenario.launch(launch)) {
            Thread.sleep(12000); // a página do app carrega
            AtomicReference<WebView> web = new AtomicReference<>();
            scenario.onActivity(activity -> web.set(findWebView(activity)));
            String js = "(function(){var a=window.Android,d=new Date();d.setDate(d.getDate()+20);var s=d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);"
                    + "return JSON.stringify({v:a.getSwapNoticeVersion(),ok:a.syncSwapNotices(JSON.stringify({versao:1,avisos:[{id:'p',nome:'Pela Ponte',data:s,texto:'3 meses com a mesma ficha.',fone:'',mensagem:''}]})),"
                    + "ruim:a.syncSwapNotices('x'),toque:a.takeSwapNoticeOpen(),estado:JSON.parse(a.getSwapNoticeStatus())})})()";
            JSONObject r = new JSONObject(new JSONObject("{\"v\":" + avaliar(web.get(), js) + "}").getString("v"));
            System.out.println("PONTE " + r);
            assertEquals(1, r.getInt("v"));
            assertTrue(r.getBoolean("ok"));
            assertFalse(r.getBoolean("ruim"));
            assertFalse("ninguém tocou no aviso ainda", r.getBoolean("toque"));
            assertTrue(r.getJSONObject("estado").getBoolean("liberado"));
            assertEquals(1, r.getJSONObject("estado").getInt("alunos"));
            // Toque num aviso de verdade, com o app aberto.
            assertEquals(Boolean.TRUE, call("testar", app));
            StatusBarNotification n = esperar("teste", 25000);
            assertNotNull(n);
            // Sinal que a tela do professor recebe (aqui, sem conta aberta, chega ao quadro vazio dela ou à página).
            avaliar(web.get(), "(function(){var f=document.getElementById('apPreviewTeacher');window.__sinal=0;((f&&f.contentWindow)||window).addEventListener('ap-swap-open',function(){window.__sinal++})})()");
            sh("cmd statusbar expand-notifications");
            n.getNotification().contentIntent.send();
            Thread.sleep(2500);
            sh("cmd statusbar collapse");
            assertEquals("o sinal do toque não chegou à página", "1", avaliar(web.get(), "window.__sinal"));
            assertEquals("o toque não chegou à ponte", "true", avaliar(web.get(), "window.Android.takeSwapNoticeOpen()"));
            assertEquals("o toque precisa valer uma vez só", "false", avaliar(web.get(), "window.Android.takeSwapNoticeOpen()"));
            devolverIntent(scenario, launch);
        }
    }

    /** App fechado: o toque no aviso abre a lista; sair com "voltar" e reabrir pelos recentes (o Android reenvia o mesmo pedido) não. */
    @Test public void d_abrirFechadoERecentes() throws Exception {
        assertEquals("toque com o app fechado", "true", abrirPeloAviso(0));
        assertEquals("reaberto pelos recentes", "false", abrirPeloAviso(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY));
    }

    private String abrirPeloAviso(int marca) throws Exception {
        Intent toque = new Intent().setClassName(PKG, PKG + ".MainActivity").setData(Uri.parse("agenda-personal://troca/teste"))
                .putExtra("agenda_troca_abrir", "lista").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK | marca);
        try (ActivityScenario<Activity> scenario = ActivityScenario.launch(toque)) {
            AtomicReference<WebView> web = new AtomicReference<>();
            AtomicReference<Integer> marcas = new AtomicReference<>(0);
            for (int i = 0; i < 40; i++) {
                scenario.onActivity(activity -> { web.set(findWebView(activity)); marcas.set(activity.getIntent().getFlags()); });
                if (web.get() != null && "true".equals(avaliar(web.get(), "!!(window.Android&&Android.takeSwapNoticeOpen)"))) break;
                Thread.sleep(500);
            }
            assertEquals("o Android precisa entregar a marca dos recentes", marca, marcas.get() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY);
            return avaliar(web.get(), "window.Android.takeSwapNoticeOpen()");
        }
    }

    /**
     * O toque troca o Intent da tela (onNewIntent + setIntent), e o ActivityScenario só acompanha a tela que ele abriu pelo Intent dela.
     * Sem devolver o original, ele não vê a tela fechar e reprova por engano.
     */
    private static void devolverIntent(ActivityScenario<Activity> scenario, Intent original) {
        scenario.onActivity(activity -> activity.setIntent(new Intent(original)));
    }

    /** Deixa um prazo de amanhã marcado para o rodar-aviso-troca.sh conferir com o app fechado. */
    @Test public void z_deixarMarcadoParaAmanha() throws Exception {
        LocalDate dia = LocalDate.now().plusDays(1);
        assertEquals(Boolean.TRUE, call("sincronizar", app, "{\"versao\":1,\"avisos\":[" + item("m", "Bia Teste", dia, "69 90000-0001") + "," + item("n", "Caio Teste", dia, "") + "]}"));
    }

    // ---------------------------------------------------------------- apoio

    private static String item(String id, String nome, LocalDate data, String fone) {
        return "{\"id\":\"" + id + "\",\"nome\":\"" + nome + "\",\"data\":\"" + data + "\",\"texto\":\"3 meses com a mesma ficha.\",\"fone\":\"" + fone + "\",\"mensagem\":\"Oi! Vamos trocar o treino?\"}";
    }

    private StatusBarNotification achar(String tag) {
        for (StatusBarNotification s : nm.getActiveNotifications()) if (tag.equals(s.getTag()) && s.getId() == 4301) return s;
        return null;
    }

    private StatusBarNotification esperar(String tag, long limite) throws Exception {
        long fim = System.currentTimeMillis() + limite;
        while (System.currentTimeMillis() < fim) {
            StatusBarNotification s = achar(tag);
            if (s != null) return s;
            Thread.sleep(200);
        }
        return null;
    }

    private static Object call(String method, Object... args) throws Exception {
        Class<?> c = Class.forName(PKG + ".AvisosTroca", true, InstrumentationRegistry.getInstrumentation().getTargetContext().getClassLoader());
        for (java.lang.reflect.Method m : c.getDeclaredMethods()) {
            if (m.getName().equals(method) && m.getParameterTypes().length == args.length) {
                m.setAccessible(true);
                return m.invoke(null, args);
            }
        }
        throw new AssertionError("método não encontrado: " + method);
    }

    private static WebView findWebView(Activity activity) {
        for (Class<?> c = activity.getClass(); c != null; c = c.getSuperclass()) {
            for (Field f : c.getDeclaredFields()) {
                if (WebView.class.isAssignableFrom(f.getType())) {
                    try { f.setAccessible(true); return (WebView) f.get(activity); } catch (Exception ignored) { }
                }
            }
        }
        return null;
    }

    private String avaliar(WebView web, String js) throws Exception {
        assertNotNull("sem WebView", web);
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> value = new AtomicReference<>("sem resposta");
        ins.runOnMainSync(() -> web.evaluateJavascript(js, v -> { value.set(v); done.countDown(); }));
        done.await(20, TimeUnit.SECONDS);
        return value.get();
    }

    private String sh(String command) throws Exception {
        ParcelFileDescriptor pfd = ins.getUiAutomation().executeShellCommand(command);
        StringBuilder out = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(new ParcelFileDescriptor.AutoCloseInputStream(pfd), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) out.append(line).append('\n');
        }
        return out.toString();
    }
}
