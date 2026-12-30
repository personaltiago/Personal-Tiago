package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Prazo dos arquivados sobre a 1.12.421 e a 1.12.423, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class PrazoArquivados {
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
        JSONObject novo = f[2];
        for (JSONObject antes : new JSONObject[]{f[0], f[1]}) {
            JSONObject com = seq(antes, novo);
            boolean so = com.getInt("sequence") == antes.getInt("sequence") + 1;
            for (String p : new String[]{"index.html", "avaliacoes.html", "cadastro.html"}) so &= com.getJSONObject("files").getString(p).equals(antes.getJSONObject("files").getString(p));
            ok(num(antes) + " -> " + num(com) + ": muda só professor.html", so && !com.getJSONObject("files").getString("professor.html").equals(antes.getJSONObject("files").getString("professor.html")));
            ok(num(antes) + ": desinstalar devolve exatamente as páginas de antes",
                paginas(UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(antes, novo), APP, LIMIT)).equals(paginas(antes)));
            try { seq(com, novo); ok("reimportar recusado", false); }
            catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        }
        try { JSONObject x = new JSONObject(novo.toString()); JSONObject c = x.getJSONArray("changes").getJSONObject(1); c.put("content", c.getString("content") + " "); seq(f[0], x); ok("conteúdo alterado: recusado", false); }
        catch (Exception e) { ok("conteúdo alterado: recusado: " + e.getMessage(), true); }
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
