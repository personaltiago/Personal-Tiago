package com.tiagolima.agendapersonal;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * Aviso de troca de treino (Android 1.217). Pedido do Tiago em 22/12/2026: ser avisado no celular quando o aluno completa o prazo
 * com a mesma ficha, com o botão do WhatsApp. Quem sabe as datas é o conteúdo (Painel, "Trocar treino"): ele manda a lista inteira
 * e aqui fica um único alarme, às 9h do próximo prazo. O aviso sai com o app fechado. Vários alunos no mesmo dia viram um aviso só.
 *
 * Componente próprio, com canal, alarme e receptor próprios: não usa nem muda os alarmes de aula, de mensalidade e do descanso.
 * Nada é enviado ao aluno: o botão abre a conversa com o texto pronto e quem envia é o professor.
 */
final class AvisosTroca {
    static final int VERSAO = 1;
    static final String CANAL = "troca_treino";
    static final String ACAO = "com.tiagolima.agendapersonal.AVISO_TROCA";
    static final String EXTRA_QUANDO = "agenda_troca_quando";
    static final String EXTRA_TESTE = "agenda_troca_teste";
    static final String EXTRA_ABRIR = "agenda_troca_abrir";
    static final int NOTIFICACAO = 4301;
    static final int COR = 0xFF568900;
    static final LocalTime HORA = LocalTime.of(9, 0);
    /** Aviso que não saiu na hora (celular desligado às 9h) sai ao ligar, até este horário; depois, só no dia seguinte. */
    static final LocalTime ATE = LocalTime.of(21, 0);
    static final long ATRASADO_MS = 60_000L;
    static final long TESTE_MS = 10_000L;
    private static final String PREFS = "agenda_avisos_troca_v1";
    private static final String LISTA = "lista", QUANDO = "quando", AVISADOS = "avisados", NA_TELA = "na_tela", TESTE = "teste";
    private static final int LIMITE_JSON = 600_000, LIMITE_ALUNOS = 500, CODIGO_ALARME = 4311, CODIGO_TESTE = 4312, CODIGO_TOQUE = 4313,
            CODIGO_WHATSAPP = 4314;

    private AvisosTroca() {}

    /** Um prazo: o aluno, o dia e o que o botão do WhatsApp leva. */
    static final class Aviso {
        final String id, nome, texto, fone, mensagem;
        final LocalDate data;

        Aviso(String id, String nome, LocalDate data, String texto, String fone, String mensagem) {
            this.id = id;
            this.nome = nome;
            this.data = data;
            this.texto = texto;
            this.fone = fone;
            this.mensagem = mensagem;
        }

        /** O mesmo aluno volta a avisar no prazo seguinte, porque a data muda. */
        String chave() { return id + "|" + data; }
    }

    private static SharedPreferences prefs(Context context) { return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static String texto(JSONObject objeto, String campo, int limite) {
        Object valor = objeto.opt(campo);
        if (!(valor instanceof String)) return "";
        String texto = ((String) valor).replaceAll("[\\u0000-\\u0009\\u000b-\\u001f\\u007f]", " ").trim();
        int pontos = texto.codePointCount(0, texto.length());
        return pontos <= limite ? texto : texto.substring(0, texto.offsetByCodePoints(0, limite)).trim();
    }

    /** Lê a lista do conteúdo. Null se o pedido inteiro for inválido; um aluno com dado inválido é só ignorado. */
    static List<Aviso> ler(String json) {
        if (json == null || json.length() > LIMITE_JSON) return null;
        try {
            JSONObject pedido = new JSONObject(json);
            JSONArray itens = pedido.optJSONArray("avisos");
            if (pedido.optInt("versao") != VERSAO || itens == null) return null;
            List<Aviso> lista = new ArrayList<>();
            Set<String> ids = new HashSet<>();
            for (int i = 0; i < itens.length() && lista.size() < LIMITE_ALUNOS; i++) {
                JSONObject item = itens.optJSONObject(i);
                if (item == null) continue;
                String id = texto(item, "id", 128), nome = texto(item, "nome", 80).replace('\n', ' ');
                LocalDate data;
                try { data = LocalDate.parse(texto(item, "data", 10)); } catch (RuntimeException invalida) { continue; }
                if (id.isEmpty() || !ids.add(id)) continue;
                lista.add(new Aviso(id, nome.isEmpty() ? "Aluno" : nome, data, texto(item, "texto", 160), texto(item, "fone", 40),
                        texto(item, "mensagem", 1500)));
            }
            return lista;
        } catch (Exception invalido) {
            return null;
        }
    }

    private static List<Aviso> guardados(Context context) {
        List<Aviso> lista = ler(prefs(context).getString(LISTA, ""));
        return lista == null ? new ArrayList<>() : lista;
    }

    private static Set<String> avisados(Context context) {
        Set<String> chaves = new HashSet<>();
        try {
            JSONArray salvos = new JSONArray(prefs(context).getString(AVISADOS, "[]"));
            for (int i = 0; i < salvos.length(); i++) chaves.add(salvos.getString(i));
        } catch (Exception vazio) { /* começa sem nenhum avisado */ }
        return chaves;
    }

    /** Quem já foi avisado fica lembrado por um ano, mesmo se sair da lista por um tempo (aluno arquivado, conta carregando). */
    private static boolean recente(String chave) {
        try { return LocalDate.parse(chave.substring(chave.length() - 10)).isAfter(LocalDate.now().minusDays(400)); }
        catch (RuntimeException invalida) { return false; }
    }

    /** O conteúdo manda a lista inteira ao abrir e ao sair do app. A lista nova substitui a anterior. */
    static synchronized boolean sincronizar(Context context, String json) {
        List<Aviso> lista = ler(json);
        if (lista == null) return false;
        Set<String> atuais = new HashSet<>();
        for (Aviso aviso : lista) atuais.add(aviso.chave());
        JSONArray lembrar = new JSONArray();
        for (String chave : avisados(context)) if (recente(chave)) lembrar.put(chave);
        if (!prefs(context).edit().putString(LISTA, json).putString(AVISADOS, lembrar.toString()).commit()) return false;
        tirarResolvidos(context, atuais);
        criarCanal(context);
        return marcar(context, System.currentTimeMillis());
    }

    /** Depois de "Já falei" ou de uma ficha nova, o aviso daquele aluno que ainda estiver na barra some. */
    private static void tirarResolvidos(Context context, Set<String> atuais) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        try {
            JSONObject naTela = new JSONObject(prefs(context).getString(NA_TELA, "{}")), ficam = new JSONObject();
            for (Iterator<String> nomes = naTela.keys(); nomes.hasNext(); ) {
                String nome = nomes.next();
                JSONArray chaves = naTela.getJSONArray(nome);
                boolean pendente = false;
                for (int i = 0; i < chaves.length(); i++) pendente |= atuais.contains(chaves.getString(i));
                if (pendente) ficam.put(nome, chaves);
                else if (manager != null) manager.cancel(nome, NOTIFICACAO);
            }
            prefs(context).edit().putString(NA_TELA, ficam.toString()).commit();
        } catch (Exception ignorado) { /* sem o registro, o aviso fica até a pessoa tirar */ }
    }

    /** Quando avisar: 9h do primeiro prazo ainda não avisado. Zero se não houver nenhum. "anterior" é o horário que já estava marcado. */
    static long proximo(List<Aviso> lista, Set<String> avisados, long anterior, long agora, ZoneId zona) {
        LocalDate menor = null;
        for (Aviso aviso : lista)
            if (!avisados.contains(aviso.chave()) && (menor == null || aviso.data.isBefore(menor))) menor = aviso.data;
        if (menor == null) return 0;
        long noDia = menor.atTime(HORA).atZone(zona).toInstant().toEpochMilli();
        if (noDia > agora) return noDia;
        if (anterior > agora && anterior - agora <= ATRASADO_MS) return anterior; // o aviso atrasado já vai sair
        ZonedDateTime local = Instant.ofEpochMilli(agora).atZone(zona);
        boolean naoSaiu = anterior > 0 && anterior <= agora;
        if (naoSaiu && !local.toLocalTime().isBefore(HORA) && local.toLocalTime().isBefore(ATE)) return agora + ATRASADO_MS;
        LocalDate dia = local.toLocalTime().isBefore(HORA) ? local.toLocalDate() : local.toLocalDate().plusDays(1);
        return dia.atTime(HORA).atZone(zona).toInstant().toEpochMilli();
    }

    private static boolean marcar(Context context, long agora) {
        long quando = proximo(guardados(context), avisados(context), prefs(context).getLong(QUANDO, 0), agora, ZoneId.systemDefault());
        if (quando == 0) {
            desmarcar(context);
            return prefs(context).edit().remove(QUANDO).commit();
        }
        if (!prefs(context).edit().putLong(QUANDO, quando).commit()) return false;
        return programar(context, false, quando);
    }

    /** Ao ligar o celular, atualizar o app ou mudar o relógio, o Android esquece o alarme: marca de novo. */
    static synchronized void restaurar(Context context) {
        if (prefs(context).contains(LISTA)) marcar(context, System.currentTimeMillis());
    }

    private static Intent disparo(Context context, boolean teste) {
        return new Intent(context, AvisoTrocaReceiver.class).setAction(ACAO)
                .setData(Uri.parse("agenda-personal://troca/" + (teste ? "teste" : "agenda")));
    }

    private static boolean exato(AlarmManager alarmes) { return Build.VERSION.SDK_INT < 31 || alarmes.canScheduleExactAlarms(); }

    private static boolean programar(Context context, boolean teste, long quando) {
        AlarmManager alarmes = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmes == null) return false;
        PendingIntent pendente = PendingIntent.getBroadcast(context, teste ? CODIGO_TESTE : CODIGO_ALARME,
                disparo(context, teste).putExtra(EXTRA_TESTE, teste ? "sim" : "").putExtra(EXTRA_QUANDO, quando),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try {
            if (exato(alarmes)) {
                alarmes.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente);
                return true;
            }
        } catch (RuntimeException semAlarmeExato) { /* segue com tolerância */ }
        try {
            // Sem "Alarmes e lembretes" o aviso pode sair alguns minutos depois das 9h.
            alarmes.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente);
            return true;
        } catch (RuntimeException recusado) {
            return false;
        }
    }

    private static void desmarcar(Context context) {
        PendingIntent pendente = PendingIntent.getBroadcast(context, CODIGO_ALARME, disparo(context, false),
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pendente == null) return;
        AlarmManager alarmes = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmes != null) alarmes.cancel(pendente);
        pendente.cancel();
    }

    /** Aviso de teste em 10 s, pelo mesmo caminho do aviso de verdade: dá tempo de fechar o app e bloquear a tela. */
    static synchronized boolean testar(Context context) {
        criarCanal(context);
        long quando = System.currentTimeMillis() + TESTE_MS;
        return prefs(context).edit().putLong(TESTE, quando).commit() && programar(context, true, quando);
    }

    /** Chamado pelo alarme. Só vale o alarme que continua marcado. */
    static synchronized boolean disparar(Context context, boolean teste, long quando) {
        SharedPreferences p = prefs(context);
        if (quando <= 0 || p.getLong(teste ? TESTE : QUANDO, -1L) != quando) return false;
        p.edit().remove(teste ? TESTE : QUANDO).commit();
        if (teste) return publicar(context, "teste", "Teste do aviso",
                "É assim que o prazo de troca de treino aparece, mesmo com o app fechado.", "", "");
        long agora = System.currentTimeMillis();
        LocalDate hoje = Instant.ofEpochMilli(agora).atZone(ZoneId.systemDefault()).toLocalDate();
        Set<String> avisados = avisados(context);
        List<Aviso> vencidos = new ArrayList<>();
        for (Aviso aviso : guardados(context)) if (!aviso.data.isAfter(hoje) && !avisados.contains(aviso.chave())) vencidos.add(aviso);
        boolean mostrou = !vencidos.isEmpty() && mostrar(context, hoje, vencidos);
        if (mostrou) {
            JSONArray salvos = new JSONArray();
            for (String chave : avisados) salvos.put(chave);
            for (Aviso aviso : vencidos) salvos.put(aviso.chave());
            p.edit().putString(AVISADOS, salvos.toString()).commit();
        }
        marcar(context, agora); // com as notificações bloqueadas, tenta de novo às 9h do dia seguinte
        return mostrou;
    }

    static String nomes(List<Aviso> avisos) {
        StringBuilder texto = new StringBuilder();
        int mostrar = avisos.size() > 6 ? 5 : avisos.size();
        for (int i = 0; i < mostrar; i++)
            texto.append(i == 0 ? "" : i == avisos.size() - 1 ? " e " : ", ").append(avisos.get(i).nome);
        if (mostrar < avisos.size()) texto.append(" e mais ").append(avisos.size() - mostrar);
        return texto.toString();
    }

    private static boolean mostrar(Context context, LocalDate dia, List<Aviso> avisos) {
        if (!liberado(context)) return false;
        // Um aviso por dia: o de amanhã não apaga o de hoje.
        String nome = "troca:" + dia;
        Aviso unico = avisos.size() == 1 ? avisos.get(0) : null;
        boolean ok = unico != null
                ? publicar(context, nome, "Trocar o treino de " + unico.nome, unico.texto, unico.fone, unico.mensagem)
                : publicar(context, nome, avisos.size() + " alunos para trocar o treino", nomes(avisos) + ".", "", "");
        if (ok) {
            try {
                JSONObject naTela = new JSONObject(prefs(context).getString(NA_TELA, "{}"));
                JSONArray chaves = new JSONArray();
                for (Aviso aviso : avisos) chaves.put(aviso.chave());
                prefs(context).edit().putString(NA_TELA, naTela.put(nome, chaves).toString()).commit();
            } catch (Exception ignorado) { /* só deixa de tirar o aviso sozinho */ }
        }
        return ok;
    }

    static void criarCanal(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel canal = new NotificationChannel(CANAL, "Troca de treino", NotificationManager.IMPORTANCE_HIGH);
        canal.setDescription("Avisa às 9h do dia em que o aluno completa o prazo com a mesma ficha.");
        canal.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        canal.enableVibration(true);
        manager.createNotificationChannel(canal);
    }

    private static boolean liberado(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || !manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            return false;
        criarCanal(context);
        NotificationChannel canal = manager.getNotificationChannel(CANAL);
        return canal != null && canal.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /** O toque abre a lista "Troca de treino" no app; o botão abre a conversa do WhatsApp com a mensagem pronta. */
    private static boolean publicar(Context context, String nome, String titulo, String texto, String fone, String mensagem) {
        criarCanal(context);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return false;
        Intent abrir = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .setData(Uri.parse("agenda-personal://troca/" + nome.replace(':', '/')))
                .putExtra(EXTRA_ABRIR, "lista");
        PendingIntent toque = PendingIntent.getActivity(context, CODIGO_TOQUE, abrir,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Na tela bloqueada, sem o nome do aluno.
        Notification publico = new Notification.Builder(context, CANAL)
                .setSmallIcon(R.drawable.ic_stat_troca).setColor(COR)
                .setContentTitle("Troca de treino").setContentText("Toque para ver os alunos no prazo.")
                .build();
        Notification.Builder aviso = new Notification.Builder(context, CANAL)
                .setSmallIcon(R.drawable.ic_stat_troca).setColor(COR)
                .setContentTitle(titulo).setContentText(texto)
                .setStyle(new Notification.BigTextStyle().bigText(texto))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(toque).setAutoCancel(true)
                .setShowWhen(true).setWhen(System.currentTimeMillis())
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(publico);
        String numero = numero(fone);
        if (!numero.isEmpty()) {
            Intent conversa = new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + numero + "?text=" + Uri.encode(mensagem)))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            aviso.addAction(new Notification.Action.Builder(null, "Chamar no WhatsApp", PendingIntent.getActivity(context, CODIGO_WHATSAPP,
                    conversa, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
        }
        try {
            manager.notify(nome, NOTIFICACAO, aviso.build());
            return true;
        } catch (RuntimeException recusado) {
            return false;
        }
    }

    /** Mesma regra do resto do app: 10 ou 11 dígitos são um número do Brasil sem o 55. */
    static String numero(String fone) {
        String digitos = fone == null ? "" : fone.replaceAll("\\D", "");
        return digitos.length() == 10 || digitos.length() == 11 ? "55" + digitos : digitos;
    }

    /**
     * Verdadeiro quando o app foi aberto pelo toque neste aviso. Tira o extra para não repetir. Quem sai com "voltar" e reabre pelos
     * aplicativos recentes recebe do Android o mesmo pedido de antes: isso não é um toque novo.
     */
    static boolean abertura(Intent intent) {
        if (intent == null || !"lista".equals(intent.getStringExtra(EXTRA_ABRIR))) return false;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        intent.removeExtra(EXTRA_ABRIR);
        return true;
    }

    /** Estado para a lista "Troca de treino": o que falta para o aviso aparecer e quando sai o próximo. */
    static synchronized String status(Context context) {
        JSONObject status = new JSONObject();
        try {
            criarCanal(context);
            AlarmManager alarmes = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            status.put("versao", VERSAO);
            status.put("liberado", liberado(context));
            status.put("exato", alarmes != null && exato(alarmes));
            status.put("quando", prefs(context).getLong(QUANDO, 0));
            status.put("alunos", guardados(context).size());
        } catch (Exception falha) {
            return "{\"versao\":" + VERSAO + ",\"erro\":\"status-indisponivel\"}";
        }
        return status.toString();
    }

    /** Abre as notificações do app no Android: dali se libera o app e o canal "Troca de treino". */
    static void abrirConfiguracoes(Activity activity) {
        try {
            activity.startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName()));
        } catch (RuntimeException semTela) { /* o conteúdo já mostra que está bloqueado */ }
    }
}
