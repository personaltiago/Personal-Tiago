package com.tiagolima.agendapersonal;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

// "Marcar pago" na hora, com o UpdateAreaPatch REAL. Ver rodar.py.
public final class BaixaNaHora {
    static final String APP = "com.tiagolima.agendapersonal";
    static final int LIMIT = 32 * 1024 * 1024;
    static final String[] PAGINAS = {"index.html", "professor.html", "avaliacoes.html", "cadastro.html"};
    static int falhas = 0, feitas = 0;
    static void ok(String nome, boolean c) { feitas++; System.out.println((c ? "OK     " : "FALHOU ") + nome); if (!c) falhas++; }
    static String num(JSONObject r) { return r.getString("version") + "/" + r.getInt("sequence"); }
    static String paginas(JSONObject r) throws Exception {
        MessageDigest m = MessageDigest.getInstance("SHA-256"); StringBuilder b = new StringBuilder();
        for (String p : PAGINAS) { m.reset(); for (byte x : m.digest(r.getJSONObject("files").optString(p).getBytes(StandardCharsets.UTF_8))) b.append(String.format("%02x", x)); }
        return b.toString();
    }
    static JSONObject registro(JSONObject r, String id) {
        JSONArray h = r.getJSONArray("modularUpdates"); JSONObject f = null;
        for (int i = 0; i < h.length(); i++) if (id.equals(h.getJSONObject(i).optString("id")) && !h.getJSONObject(i).optBoolean("removed")) f = h.getJSONObject(i);
        return f;
    }
    static String recusa(JSONObject antes, JSONObject p) { try { UpdateAreaPatch.apply(antes, p, APP, LIMIT); return ""; } catch (Exception e) { return String.valueOf(e.getMessage()); } }

    // Argumentos: a correção e, depois, os pacotes completos sobre os quais ela é instalada.
    public static void main(String[] a) throws Exception {
        JSONObject nova = new JSONObject(Files.readString(Path.of(a[0]))); String id = nova.getString("id");
        for (int i = 1; i < a.length; i++) {
            JSONObject antes = new JSONObject(Files.readString(Path.of(a[i]))), com = UpdateAreaPatch.apply(antes, nova, APP, LIMIT); String nome = num(antes) + " -> " + num(com);
            boolean so = com.getInt("sequence") == antes.getInt("sequence") + 1;
            for (String p : PAGINAS) so &= p.equals("professor.html") != com.getJSONObject("files").optString(p).equals(antes.getJSONObject("files").optString(p));
            ok(nome + ": instala e muda só professor.html", so);
            ok(nome + ": aparece em Atualizações como uma correção que dá para desinstalar", registro(com, id) != null);
            ok(nome + ": importar de novo é recusado", recusa(com, nova).contains("já está presente"));
            JSONObject sem = UpdateAreaPatch.remove(com, registro(com, id), UpdateAreaPatch.inverse(antes, nova), APP, LIMIT);
            ok(nome + ": desinstalar devolve exatamente as páginas de antes", paginas(sem).equals(paginas(antes)) && registro(sem, id) == null);
            ok(nome + ": depois de desinstalar, dá para instalar de novo", paginas(UpdateAreaPatch.apply(sem, nova, APP, LIMIT)).equals(paginas(com)));
            // Alguém mudou o bloco do pagamento: o app recusa e nada muda.
            JSONObject outro = new JSONObject(antes.toString()); String h = outro.getJSONObject("files").getString("professor.html"), marca = "<script id=\"ap-pix-receipt\">";
            if (h.indexOf(marca) < 0 || h.indexOf(marca) != h.lastIndexOf(marca)) throw new IllegalStateException("o bloco deveria existir uma vez");
            outro.getJSONObject("files").put("professor.html", h.replace(marca, marca + "/* outra mudança */")); String p0 = paginas(outro), motivo = recusa(outro, nova);
            ok(num(antes) + " com o bloco diferente: recusada, sem tocar nas páginas (" + motivo + ")", !motivo.isEmpty() && paginas(outro).equals(p0));
        }
        System.out.println(falhas > 0 ? "REPROVADO " + falhas + " de " + feitas : "APROVADO " + feitas + " verificações"); if (falhas > 0) System.exit(1);
    }
}
