package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// As duas correções (A = ficha mais rápida, #341; B = áreas dos alunos) sobre a 1.12.390/496 com o UpdateAreaPatch REAL do app:
// as duas ordens, a numeração, a reimportação recusada e a desinstalação de cada uma. Rodado por rodar.py nesta pasta.
public final class DuasCorrecoes {
    static final String APP = "com.tiagolima.agendapersonal";
    static final int LIMIT = 32 * 1024 * 1024;
    static int falhas = 0;
    static String sha(String s) throws Exception {
        StringBuilder b = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x));
        return b.toString();
    }
    static String num(JSONObject r) { return r.getString("version") + "/" + r.getInt("sequence"); }
    static String prof(JSONObject r) throws Exception { return sha(r.getJSONObject("files").getString("professor.html")).substring(0, 12); }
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
    public static void main(String[] a) throws Exception {
        JSONObject base = new JSONObject(Files.readString(Path.of(a[0])));
        JSONObject A = new JSONObject(Files.readString(Path.of(a[1]))), B = new JSONObject(Files.readString(Path.of(a[2])));
        System.out.println("instalado            " + num(base) + "  professor " + prof(base));
        JSONObject a1 = UpdateAreaPatch.apply(base, A, APP, LIMIT), ab = UpdateAreaPatch.apply(a1, B, APP, LIMIT);
        System.out.println("A                    " + num(a1) + "  professor " + prof(a1));
        System.out.println("A depois B           " + num(ab) + "  professor " + prof(ab));
        JSONObject b1 = UpdateAreaPatch.apply(base, B, APP, LIMIT), ba = UpdateAreaPatch.apply(b1, A, APP, LIMIT);
        System.out.println("B                    " + num(b1) + "  professor " + prof(b1));
        System.out.println("B depois A           " + num(ba) + "  professor " + prof(ba));
        ok("as duas ordens dão as mesmas páginas", paginas(ab).equals(paginas(ba)));
        ok("A depois B = 1.12.392/498", num(ab).equals("1.12.392/498"));
        for (JSONObject r : new JSONObject[]{ab, ba}) for (JSONObject p : new JSONObject[]{A, B}) {
            try { UpdateAreaPatch.apply(r, p, APP, LIMIT); ok("reimportar recusado", false); }
            catch (Exception e) { ok("reimportar " + p.getString("id") + " recusado: " + e.getMessage(), e.getMessage().contains("já está presente")); }
        }
        // Desinstalar só A (com B instalada) deve deixar exatamente B sobre a base; e vice-versa.
        JSONObject semA = UpdateAreaPatch.remove(ab, rec(ab, A.getString("id")), UpdateAreaPatch.inverse(base, A), APP, LIMIT);
        System.out.println("A+B, desinstala A    " + num(semA) + "  professor " + prof(semA));
        ok("desinstalar A deixa só B", paginas(semA).equals(paginas(b1)));
        JSONObject semB = UpdateAreaPatch.remove(ab, rec(ab, B.getString("id")), UpdateAreaPatch.inverse(a1, B), APP, LIMIT);
        System.out.println("A+B, desinstala B    " + num(semB) + "  professor " + prof(semB));
        ok("desinstalar B deixa só A", paginas(semB).equals(paginas(a1)));
        JSONObject nada = UpdateAreaPatch.remove(semB, rec(semB, A.getString("id")), UpdateAreaPatch.inverse(base, A), APP, LIMIT);
        System.out.println("desinstala as duas   " + num(nada) + "  professor " + prof(nada));
        ok("desinstalar as duas volta às páginas da 1.12.390", paginas(nada).equals(paginas(base)));
        if (falhas > 0) { System.out.println("REPROVADO " + falhas); System.exit(1); }
        System.out.println("APROVADO");
    }
}
