package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Evolução separa o exercício trocado, sobre a referência 1.12.395/501, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class EvolucaoSeparaTroca {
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
        JSONObject video = f[6], diag = f[7], feed = f[8], novo = f[9];
        JSONObject ref = seq(f[0], f[1], f[2], f[3], f[4], f[5]);
        ok("referência = 1.12.395/501; com a correção = 1.12.396/502", num(ref).equals("1.12.395/501") && num(seq(ref, novo)).equals("1.12.396/502"));
        JSONObject[][] aparelhos = {{}, {video}, {feed}, {video, diag, feed}};
        String[] nomes = {"referência", "referência + #342", "referência + feedbacks #353", "referência + #342 + diagnóstico #352 + feedbacks #353"};
        for (int i = 0; i < aparelhos.length; i++) {
            JSONObject antes = seq(ref, aparelhos[i]), com = seq(antes, novo);
            ok(nomes[i] + ": sequência sobe 1; mudam só index.html e professor.html", com.getInt("sequence") == antes.getInt("sequence") + 1
                && sha(com.getJSONObject("files").getString("avaliacoes.html")).equals(sha(antes.getJSONObject("files").getString("avaliacoes.html")))
                && sha(com.getJSONObject("files").getString("cadastro.html")).equals(sha(antes.getJSONObject("files").getString("cadastro.html")))
                && !sha(com.getJSONObject("files").getString("index.html")).equals(sha(antes.getJSONObject("files").getString("index.html")))
                && !sha(com.getJSONObject("files").getString("professor.html")).equals(sha(antes.getJSONObject("files").getString("professor.html"))));
            ok(nomes[i] + ": desinstalar devolve exatamente as páginas de antes",
                paginas(UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(antes, novo), APP, LIMIT)).equals(paginas(antes)));
        }
        ok("a ordem com os feedbacks #353 não importa", paginas(seq(ref, feed, novo)).equals(paginas(seq(ref, novo, feed))));
        try { seq(ref, novo, novo); ok("reimportar recusado", false); }
        catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
