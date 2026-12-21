package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.*;
import org.json.JSONArray;
import org.json.JSONObject;

// A (#341, ficha), B (#344, áreas dos alunos) e C (foco no treino presencial) sobre a 1.12.390/496 com o UpdateAreaPatch REAL: as 6 ordens, numeração, reimportação
// recusada, desinstalação de cada uma com as outras instaladas.
public final class TresCorrecoes {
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
        JSONObject A = new JSONObject(Files.readString(Path.of(a[1]))), B = new JSONObject(Files.readString(Path.of(a[2]))), C = new JSONObject(Files.readString(Path.of(a[3])));
        String esperado392c = a[4];
        JSONObject ab = seq(base, A, B), abc = seq(ab, C);
        System.out.println("instalado 390        " + num(base));
        System.out.println("A, B (o Xiaomi)      " + num(ab));
        System.out.println("A, B, C              " + num(abc) + "  professor " + sha(abc.getJSONObject("files").getString("professor.html")).substring(0, 12));
        ok("A, B, C = 1.12.393/499", num(abc).equals("1.12.393/499"));
        ok("professor.html de A+B+C = a página dos testes do Chromium (foco-no-treino.cjs)", sha(abc.getJSONObject("files").getString("professor.html")).equals(esperado392c));
        JSONObject[][] ordens = {{A, B, C}, {A, C, B}, {B, A, C}, {B, C, A}, {C, A, B}, {C, B, A}};
        for (JSONObject[] o : ordens) { JSONObject r = seq(base, o); ok("ordem " + o[0].getString("id").replace("professor-", "") + " > " + o[1].getString("id").replace("professor-", "") + " > " + o[2].getString("id").replace("professor-", "") + ": mesmas páginas e 1.12.393/499", paginas(r).equals(paginas(abc)) && num(r).equals("1.12.393/499")); }
        JSONObject c1 = seq(base, C);
        ok("C sozinha sobre a 390 = 1.12.391/497", num(c1).equals("1.12.391/497"));
        for (JSONObject p : new JSONObject[]{A, B, C}) {
            try { UpdateAreaPatch.apply(abc, p, APP, LIMIT); ok("reimportar recusado", false); }
            catch (Exception e) { ok("reimportar " + p.getString("id") + " recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        }
        JSONObject semC = UpdateAreaPatch.remove(abc, rec(abc, C.getString("id")), UpdateAreaPatch.inverse(ab, C), APP, LIMIT);
        System.out.println("A+B+C, desinstala C  " + num(semC));
        ok("desinstalar C deixa exatamente A+B (as páginas de hoje do Xiaomi)", paginas(semC).equals(paginas(ab)));
        JSONObject semA = UpdateAreaPatch.remove(abc, rec(abc, A.getString("id")), UpdateAreaPatch.inverse(base, A), APP, LIMIT);
        ok("desinstalar A (com B e C) deixa B+C", paginas(semA).equals(paginas(seq(base, B, C))));
        JSONObject semB = UpdateAreaPatch.remove(abc, rec(abc, B.getString("id")), UpdateAreaPatch.inverse(seq(base, A), B), APP, LIMIT);
        ok("desinstalar B (com A e C) deixa A+C", paginas(semB).equals(paginas(seq(base, A, C))));
        JSONObject nada = UpdateAreaPatch.remove(semC, rec(semC, B.getString("id")), UpdateAreaPatch.inverse(seq(base, A), B), APP, LIMIT);
        nada = UpdateAreaPatch.remove(nada, rec(nada, A.getString("id")), UpdateAreaPatch.inverse(base, A), APP, LIMIT);
        System.out.println("desinstala as três   " + num(nada));
        ok("desinstalar as três volta às páginas da 1.12.390", paginas(nada).equals(paginas(base)));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
