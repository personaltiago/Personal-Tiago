package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Feedbacks sem pressa sobre a referência 1.12.395/501, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class FeedbackSemPressa {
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
        JSONObject video = f[6], diag = f[7], novo = f[8];
        JSONObject ref = seq(f[0], f[1], f[2], f[3], f[4], f[5]);
        ok("referência = 1.12.395/501; com a correção = 1.12.396/502", num(ref).equals("1.12.395/501") && num(seq(ref, novo)).equals("1.12.396/502"));
        JSONObject[][] aparelhos = {{}, {video}, {diag}, {video, diag}};
        String[] nomes = {"referência", "referência + #342", "referência + diagnóstico novo", "referência + #342 + diagnóstico novo"};
        for (int i = 0; i < aparelhos.length; i++) {
            JSONObject antes = seq(ref, aparelhos[i]), com = seq(antes, novo);
            ok(nomes[i] + ": sequência sobe 1 e só professor.html muda", com.getInt("sequence") == antes.getInt("sequence") + 1
                && sha(com.getJSONObject("files").getString("index.html")).equals(sha(antes.getJSONObject("files").getString("index.html")))
                && !sha(com.getJSONObject("files").getString("professor.html")).equals(sha(antes.getJSONObject("files").getString("professor.html"))));
            ok(nomes[i] + ": desinstalar devolve exatamente as páginas de antes",
                paginas(UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(antes, novo), APP, LIMIT)).equals(paginas(antes)));
        }
        ok("a ordem com o diagnóstico novo não importa", paginas(seq(ref, diag, novo)).equals(paginas(seq(ref, novo, diag))));
        try { seq(ref, novo, novo); ok("reimportar recusado", false); }
        catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
