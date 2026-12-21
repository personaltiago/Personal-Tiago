package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Diagnóstico do app sobre a referência 1.12.395/501, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class DiagnosticoApp {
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
        JSONObject velho = f[4], E = f[5], video = f[6], novo = f[7];
        JSONObject ref = seq(f[0], f[1], f[2], f[3], velho, E), com = seq(ref, novo);
        ok("referência = 1.12.395/501", num(ref).equals("1.12.395/501"));
        ok("+ diagnóstico do app = 1.12.396/502", num(com).equals("1.12.396/502"));
        ok("só professor.html muda", sha(com.getJSONObject("files").getString("index.html")).equals(sha(ref.getJSONObject("files").getString("index.html")))
            && !sha(com.getJSONObject("files").getString("professor.html")).equals(sha(ref.getJSONObject("files").getString("professor.html"))));
        boolean todas = true;
        for (int i : new int[]{1, 2, 3, 4, 5, 7}) todas &= rec(com, f[i].getString("id")) != null;
        ok("as seis correções aparecem na lista do app", todas);
        try { seq(com, novo); ok("reimportar recusado", false); }
        catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        try { UpdateAreaPatch.remove(com, rec(com, velho.getString("id")), UpdateAreaPatch.inverse(seq(f[0], f[1], f[2], f[3]), velho), APP, LIMIT); ok("tirar o antigo por baixo do novo é recusado", false); }
        catch (Exception e) { ok("tirar o antigo por baixo do novo é recusado: " + e.getMessage(), e.getMessage().contains("já modificou")); }
        JSONObject sem = UpdateAreaPatch.remove(com, rec(com, novo.getString("id")), UpdateAreaPatch.inverse(ref, novo), APP, LIMIT);
        ok("desinstalar devolve exatamente as páginas de antes", paginas(sem).equals(paginas(ref)));
        JSONObject limpo = UpdateAreaPatch.remove(sem, rec(sem, velho.getString("id")), UpdateAreaPatch.inverse(seq(f[0], f[1], f[2], f[3]), velho), APP, LIMIT);
        ok("depois, desinstalar o antigo deixa o app sem diagnóstico nenhum", paginas(limpo).equals(paginas(seq(f[0], f[1], f[2], f[3], E))));
        JSONObject aparelho = seq(f[0], f[1], f[2], f[3], velho, video, E), nele = seq(aparelho, novo);
        ok("com a #342 no meio o aparelho fica em 1.12.396/502 e o novo leva a 1.12.397/503", num(aparelho).equals("1.12.396/502") && num(nele).equals("1.12.397/503"));
        ok("com a #342, desinstalar devolve as páginas de antes", paginas(UpdateAreaPatch.remove(nele, rec(nele, novo.getString("id")), UpdateAreaPatch.inverse(aparelho, novo), APP, LIMIT)).equals(paginas(aparelho)));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
