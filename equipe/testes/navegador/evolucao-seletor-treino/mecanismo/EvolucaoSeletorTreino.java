package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Seletor de treino da Evolução, sobre a referência 1.12.396/502 (com a #354), com o UpdateAreaPatch REAL. Ver rodar.py.
public final class EvolucaoSeletorTreino {
    static final String APP = "com.tiagolima.agendapersonal";
    static final int LIMIT = 32 * 1024 * 1024;
    static int falhas = 0;
    static String sha(String s) throws Exception {
        StringBuilder b = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x));
        return b.toString();
    }
    static String num(JSONObject r) { return r.getString("version") + "/" + r.getInt("sequence"); }
    static String paginas(JSONObject r) throws Exception {
        StringBuilder b = new StringBuilder();
        for (String p : new String[]{"index.html", "professor.html", "avaliacoes.html", "cadastro.html"}) b.append(sha(r.getJSONObject("files").optString(p)));
        return b.toString();
    }
    static JSONObject rec(JSONObject r, String id) {
        JSONArray h = r.getJSONArray("modularUpdates"); JSONObject f = null;
        for (int i = 0; i < h.length(); i++) if (id.equals(h.getJSONObject(i).optString("id")) && !h.getJSONObject(i).optBoolean("removed")) f = h.getJSONObject(i);
        return f;
    }
    static void ok(String nome, boolean c) { System.out.println((c ? "OK     " : "FALHOU ") + nome); if (!c) falhas++; }
    static JSONObject seq(JSONObject base, JSONObject... ps) throws Exception { JSONObject r = base; for (JSONObject p : ps) r = UpdateAreaPatch.apply(r, p, APP, LIMIT); return r; }
    public static void main(String[] a) throws Exception {
        JSONObject[] f = new JSONObject[a.length];
        for (int i = 0; i < a.length; i++) f[i] = new JSONObject(Files.readString(Path.of(a[i])));
        JSONObject video = f[6], diag = f[7], feed = f[8], troca = f[9], novo = f[10];
        JSONObject r395 = seq(f[0], f[1], f[2], f[3], f[4], f[5]);
        ok("referência com a #354 = 1.12.396/502; com a correção = 1.12.397/503", num(seq(r395, troca)).equals("1.12.396/502") && num(seq(r395, troca, novo)).equals("1.12.397/503"));
        JSONObject[][] aparelhos = {{troca}, {video, troca}, {video, diag, feed, troca}, {troca, feed, diag}};
        for (JSONObject[] ap : aparelhos) {
            JSONObject antes = seq(r395, ap), com = seq(antes, novo);
            boolean so = com.getInt("sequence") == antes.getInt("sequence") + 1;
            for (String p : new String[]{"professor.html", "avaliacoes.html", "cadastro.html"}) so &= com.getJSONObject("files").getString(p).equals(antes.getJSONObject("files").getString(p));
            ok(ap.length + " correção(ões) antes: sobe 1 e muda só index.html", so && !com.getJSONObject("files").getString("index.html").equals(antes.getJSONObject("files").getString("index.html")));
            ok(ap.length + " correção(ões) antes: desinstalar devolve exatamente as páginas de antes",
                paginas(UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(antes, novo), APP, LIMIT)).equals(paginas(antes)));
        }
        try { seq(r395, novo); ok("sem a #354: recusada", false); }
        catch (Exception e) { ok("sem a #354: recusada: " + e.getMessage(), true); }
        try { seq(r395, troca, novo, novo); ok("reimportar recusado", false); }
        catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
