package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Ícones sem travar a tela, sobre a referência (1.12.403/509) e sobre o aparelho do Tiago (1.12.401/507), com o UpdateAreaPatch REAL. Ver rodar.py.
public final class IconesSemReleitura {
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
        JSONObject novo = f[12], aparelho = f[0];
        for (int i = 1; i <= 10; i++) aparelho = UpdateAreaPatch.apply(aparelho, f[i], APP, LIMIT);
        JSONObject referencia = seq(f[11], f[13]); aparelho = seq(aparelho, f[13]);
        ok("aparelho do Tiago = 1.12.401/507, com o conteúdo da referência 1.12.403/509", num(aparelho).equals("1.12.401/507") && num(referencia).equals("1.12.403/509") && paginas(aparelho).equals(paginas(referencia)));
        for (JSONObject antes : new JSONObject[]{referencia, aparelho, seq(aparelho, f[14])}) {
            JSONObject com = seq(antes, novo);
            boolean so = com.getInt("sequence") == antes.getInt("sequence") + 1;
            for (String p : new String[]{"index.html", "avaliacoes.html", "cadastro.html"}) so &= com.getJSONObject("files").getString(p).equals(antes.getJSONObject("files").getString(p));
            ok(num(antes) + " -> " + num(com) + ": muda só professor.html", so && !com.getJSONObject("files").getString("professor.html").equals(antes.getJSONObject("files").getString("professor.html")));
            ok(num(antes) + ": desinstalar devolve exatamente as páginas de antes",
                paginas(UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(antes, novo), APP, LIMIT)).equals(paginas(antes)));
            try { seq(com, novo); ok("reimportar recusado", false); }
            catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        }
        JSONObject troca = f[14], x = seq(aparelho, novo, troca), y = seq(aparelho, troca, novo);
        ok("com a troca de treino padrão, as duas ordens dão as mesmas páginas (" + num(x) + ")", paginas(x).equals(paginas(y)) && num(x).equals(num(y)) && num(x).equals("1.12.403/509"));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
