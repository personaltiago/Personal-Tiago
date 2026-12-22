package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

// Horário ocupado na volta do aluno, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class HorarioOcupado {
    static final String APP = "com.tiagolima.agendapersonal";
    static final int LIMIT = 32 * 1024 * 1024;
    static final String[] PAGINAS = {"index.html", "professor.html", "avaliacoes.html", "cadastro.html"};
    static int falhas = 0, feitas = 0;
    static String sha(String s) throws Exception {
        StringBuilder b = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x));
        return b.toString();
    }
    static String num(JSONObject r) { return r.getString("version") + "/" + r.getInt("sequence"); }
    static String paginas(JSONObject r) throws Exception { StringBuilder b = new StringBuilder(); for (String p : PAGINAS) b.append(sha(r.getJSONObject("files").optString(p))); return b.toString(); }
    static JSONObject rec(JSONObject r, String id) {
        JSONArray h = r.getJSONArray("modularUpdates"); JSONObject f = null;
        for (int i = 0; i < h.length(); i++) if (id.equals(h.getJSONObject(i).optString("id")) && !h.getJSONObject(i).optBoolean("removed")) f = h.getJSONObject(i);
        return f;
    }
    static void ok(String nome, boolean c) { feitas++; System.out.println((c ? "OK     " : "FALHOU ") + nome); if (!c) falhas++; }
    static JSONObject seq(JSONObject base, JSONObject... ps) throws Exception { JSONObject r = base; for (JSONObject p : ps) r = UpdateAreaPatch.apply(r, p, APP, LIMIT); return r; }
    static String recusa(JSONObject base, JSONObject p) { try { seq(base, p); return ""; } catch (Exception e) { return String.valueOf(e.getMessage()); } }
    static JSONObject sair(JSONObject com, JSONObject antes, JSONObject p) throws Exception { return UpdateAreaPatch.remove(com, rec(com, p.getString("id")), UpdateAreaPatch.inverse(antes, p), APP, LIMIT); }

    public static void main(String[] a) throws Exception {
        List<JSONObject> f = new ArrayList<>(); for (String x : a) f.add(new JSONObject(Files.readString(Path.of(x))));
        JSONObject puro = f.get(0), v402 = f.get(1), aviso = f.get(f.size() - 2), nova = f.get(f.size() - 1), aparelho = puro;
        for (int i = 2; i < f.size() - 2; i++) aparelho = seq(aparelho, f.get(i)); // as correções por área, na ordem, sem a #365
        JSONObject referencia = v402; for (int i = 12; i < f.size() - 1; i++) referencia = seq(referencia, f.get(i));
        ok("referência = 1.12.408/514", num(referencia).equals("1.12.408/514"));
        ok("aparelho com todas as correções = mesmas páginas da referência", paginas(seq(aparelho, aviso)).equals(paginas(referencia)));
        for (Object[] caso : new Object[][]{{"1.12.390 pura", puro}, {"aparelho sem a #365", aparelho}, {"aparelho com a #365", seq(aparelho, aviso)}, {"referência", referencia}}) {
            JSONObject antes = (JSONObject) caso[1], com = seq(antes, nova); String nome = caso[0] + " " + num(antes) + " -> " + num(com);
            boolean so = com.getInt("sequence") == antes.getInt("sequence") + 1 && !com.getJSONObject("files").getString("professor.html").equals(antes.getJSONObject("files").getString("professor.html"));
            for (String p : PAGINAS) if (!p.equals("professor.html")) so &= com.getJSONObject("files").optString(p).equals(antes.getJSONObject("files").optString(p));
            ok(nome + ": muda só professor.html", so);
            ok(nome + ": desinstalar devolve exatamente as páginas de antes", paginas(sair(com, antes, nova)).equals(paginas(antes)));
            ok(nome + ": importar de novo é recusado", recusa(com, nova).contains("já está presente"));
        }
        ok("a #365 antes ou depois: mesmas páginas", paginas(seq(aparelho, aviso, nova)).equals(paginas(seq(aparelho, nova, aviso))));
        JSONObject junto = seq(aparelho, aviso, nova);
        ok("tirar só esta mantém a #365", paginas(sair(junto, seq(aparelho, aviso), nova)).equals(paginas(seq(aparelho, aviso))));
        ok("tirar só a #365 mantém esta", paginas(sair(seq(aparelho, nova, aviso), seq(aparelho, nova), aviso)).equals(paginas(seq(aparelho, nova))));
        // Bloco diferente do esperado (alguém mudou a ordem dos alunos): o app recusa e nada muda.
        JSONObject outro = new JSONObject(referencia.toString()); String h = outro.getJSONObject("files").getString("professor.html"), marca = "<script id=\"ap-student-lesson-priority\">";
        ok("o bloco existe uma vez", h.indexOf(marca) > 0 && h.indexOf(marca) == h.lastIndexOf(marca));
        outro.getJSONObject("files").put("professor.html", h.replace(marca, marca + "/* outra mudança */")); String antes = paginas(outro), motivo = recusa(outro, nova);
        ok("bloco diferente: recusada, sem tocar nas páginas (" + motivo + ")", !motivo.isEmpty() && paginas(outro).equals(antes));
        System.out.println(falhas > 0 ? "REPROVADO " + falhas + " de " + feitas : "APROVADO " + feitas + " verificações"); if (falhas > 0) System.exit(1);
    }
}
