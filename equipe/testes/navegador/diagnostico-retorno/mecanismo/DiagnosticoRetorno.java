package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// Diagnóstico da volta ao app (D) sobre o estado do Xiaomi do Tiago, 1.12.393 = 390 + A (#341) + B (#344) + C (#346), com o
// UpdateAreaPatch REAL: numeração, a página igual à testada no Chromium, ordem indiferente com a C, reimportação recusada e
// desinstalação (tirar D volta exatamente à 393; tirar C com D instalado deixa A+B+D).
public final class DiagnosticoRetorno {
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
        JSONObject base = new JSONObject(Files.readString(Path.of(a[0])));
        JSONObject A = new JSONObject(Files.readString(Path.of(a[1]))), B = new JSONObject(Files.readString(Path.of(a[2])));
        JSONObject C = new JSONObject(Files.readString(Path.of(a[3]))), D = new JSONObject(Files.readString(Path.of(a[4])));
        String esperado = a[5];
        JSONObject abc = seq(base, A, B, C), abcd = seq(abc, D);
        System.out.println("o Xiaomi (A, B, C)   " + num(abc));
        System.out.println("+ diagnóstico        " + num(abcd) + "  professor " + sha(abcd.getJSONObject("files").getString("professor.html")).substring(0, 12));
        ok("A, B, C = 1.12.393/499 (o que o Tiago tem)", num(abc).equals("1.12.393/499"));
        ok("A, B, C + diagnóstico = 1.12.394/500", num(abcd).equals("1.12.394/500"));
        ok("professor.html com o diagnóstico = a página do teste no Chromium (diagnostico-retorno-chrome.cjs)", sha(abcd.getJSONObject("files").getString("professor.html")).equals(esperado));
        ok("só professor.html muda", sha(abcd.getJSONObject("files").getString("index.html")).equals(sha(abc.getJSONObject("files").getString("index.html")))
            && sha(abcd.getJSONObject("files").getString("avaliacoes.html")).equals(sha(abc.getJSONObject("files").getString("avaliacoes.html")))
            && sha(abcd.getJSONObject("files").getString("cadastro.html")).equals(sha(abc.getJSONObject("files").getString("cadastro.html"))));
        JSONObject[][] ordens = {{A, B, C, D}, {D, A, B, C}, {A, D, B, C}, {A, B, D, C}};
        for (JSONObject[] o : ordens) {
            JSONObject r = seq(base, o); StringBuilder n = new StringBuilder();
            for (JSONObject p : o) n.append(n.length() > 0 ? " > " : "").append(p.getString("id").replace("professor-", ""));
            ok("ordem " + n + ": mesmas páginas e 1.12.394/500", paginas(r).equals(paginas(abcd)) && num(r).equals("1.12.394/500"));
        }
        ok("diagnóstico sozinho sobre a 390 = 1.12.391/497", num(seq(base, D)).equals("1.12.391/497"));
        try { UpdateAreaPatch.apply(abcd, D, APP, LIMIT); ok("reimportar o diagnóstico recusado", false); }
        catch (Exception e) { ok("reimportar o diagnóstico recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        JSONObject semD = UpdateAreaPatch.remove(abcd, rec(abcd, D.getString("id")), UpdateAreaPatch.inverse(abc, D), APP, LIMIT);
        System.out.println("desinstala o diag.   " + num(semD));
        ok("desinstalar o diagnóstico volta exatamente às páginas da 1.12.393", paginas(semD).equals(paginas(abc)));
        JSONObject semC = UpdateAreaPatch.remove(abcd, rec(abcd, C.getString("id")), UpdateAreaPatch.inverse(seq(base, A, B), C), APP, LIMIT);
        ok("desinstalar a C com o diagnóstico instalado deixa A+B+diagnóstico", paginas(semC).equals(paginas(seq(base, A, B, D))));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
