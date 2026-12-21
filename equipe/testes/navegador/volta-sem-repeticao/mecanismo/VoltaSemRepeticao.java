package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// "Volta ao app sem repetição" (E) sobre o estado do Xiaomi do Tiago, 1.12.394 = 390 + A (#341) + B (#344) + C (#346) + D (diagnóstico,
// #347), com o UpdateAreaPatch REAL: numeração, a página igual à testada no Chromium, ordem indiferente, reimportação recusada e
// desinstalação (tirar E volta exatamente à 394; tirar o diagnóstico com E instalado deixa A+B+C+E).
public final class VoltaSemRepeticao {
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
        JSONObject E = new JSONObject(Files.readString(Path.of(a[5])));
        String esperado = a[6];
        JSONObject abcd = seq(base, A, B, C, D), tudo = seq(abcd, E);
        System.out.println("A, B, C, D           " + num(abcd));
        System.out.println("+ volta sem repetição " + num(tudo) + "  professor " + sha(tudo.getJSONObject("files").getString("professor.html")).substring(0, 12));
        ok("A, B, C, D = 1.12.394/500 (referência do manifesto)", num(abcd).equals("1.12.394/500"));
        ok("+ volta sem repetição = 1.12.395/501", num(tudo).equals("1.12.395/501"));
        ok("professor.html = a página do teste no Chromium (volta-sem-repeticao-chrome.cjs)", sha(tudo.getJSONObject("files").getString("professor.html")).equals(esperado));
        ok("só professor.html muda", sha(tudo.getJSONObject("files").getString("index.html")).equals(sha(abcd.getJSONObject("files").getString("index.html")))
            && sha(tudo.getJSONObject("files").getString("avaliacoes.html")).equals(sha(abcd.getJSONObject("files").getString("avaliacoes.html")))
            && sha(tudo.getJSONObject("files").getString("cadastro.html")).equals(sha(abcd.getJSONObject("files").getString("cadastro.html"))));
        JSONObject[][] ordens = {{A, B, C, D, E}, {E, A, B, C, D}, {A, B, E, C, D}, {A, B, C, E, D}};
        for (JSONObject[] o : ordens) {
            JSONObject r = seq(base, o); StringBuilder n = new StringBuilder();
            for (JSONObject p : o) n.append(n.length() > 0 ? " > " : "").append(p.getString("id").replace("professor-", ""));
            ok("ordem " + n + ": mesmas páginas e 1.12.395/501", paginas(r).equals(paginas(tudo)) && num(r).equals("1.12.395/501"));
        }
        ok("sozinha sobre a 390 = 1.12.391/497", num(seq(base, E)).equals("1.12.391/497"));
        try { UpdateAreaPatch.apply(tudo, E, APP, LIMIT); ok("reimportar recusado", false); }
        catch (Exception e) { ok("reimportar recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        JSONObject semE = UpdateAreaPatch.remove(tudo, rec(tudo, E.getString("id")), UpdateAreaPatch.inverse(abcd, E), APP, LIMIT);
        System.out.println("desinstala            " + num(semE));
        ok("desinstalar volta exatamente às páginas da 1.12.394", paginas(semE).equals(paginas(abcd)));
        JSONObject semD = UpdateAreaPatch.remove(tudo, rec(tudo, D.getString("id")), UpdateAreaPatch.inverse(seq(base, A, B, C), D), APP, LIMIT);
        ok("desinstalar o diagnóstico com esta instalada deixa A+B+C+esta", paginas(semD).equals(paginas(seq(base, A, B, C, E))));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
