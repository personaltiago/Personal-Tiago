// Modelo, fora do Android, do custo de AlarmStore.deliveredDates por sincronização (hoje) contra uma leitura com índice (proposta D, APK).
// Hipóteses: 30 aulas com 2 dias por semana, 30 alunos com mensalidade e 3 consultas cada, 2 chaves por aviso de aula entregue.
// Uso: javac -d /tmp ModeloPreferenciasAlarmes.java && java -cp /tmp ModeloPreferenciasAlarmes
import java.util.*;
// Modelo do custo de AlarmStore.deliveredDates: SharedPreferencesImpl.getAll() devolve new HashMap<>(mMap) a cada chamada.
public class ModeloPreferenciasAlarmes {
  static Set<String> delivered(Map<String,Object> prefs, String id) {
    Set<String> r = new HashSet<>(); String p = "delivered_" + id + "|";
    for (Map.Entry<String,?> e : new HashMap<>(prefs).entrySet()) if (e.getKey().startsWith(p) && Boolean.TRUE.equals(e.getValue())) r.add(e.getKey().substring(p.length()));
    return r;
  }
  public static void main(String[] a) {
    int aulas = 30, alunos = 30;
    for (int semanas : new int[]{0, 26, 52, 104}) {
      Map<String,Object> prefs = new HashMap<>();
      for (int i = 0; i < 90; i++) prefs.put("plan_" + i, "{\"kind\":\"lesson\",\"alarmKey\":\"l" + i + "\"}");
      prefs.put("agenda_snapshot", "x".repeat(25000));
      for (int w = 0; w < semanas; w++) for (int l = 0; l < aulas; l++) for (int d = 0; d < 2; d++) {
        String k = "l" + l + "|2025-" + w + "-" + d; prefs.put("delivered_" + k, true); prefs.put("delivered_signature_" + k, "07:00|15"); }
      for (int w = 0; w < semanas / 4; w++) for (int s = 0; s < alunos; s++) { prefs.put("delivered_payment:s" + s + "|m" + w + "|due", true); prefs.put("delivered_payment:s" + s + "|m" + w + "|before", true); }
      long melhor = Long.MAX_VALUE; int achou = 0;
      for (int rep = 0; rep < 15; rep++) {
        long t = System.nanoTime();
        for (int l = 0; l < aulas; l++) achou += delivered(prefs, "l" + l).size();
        for (int s = 0; s < alunos; s++) for (int k = 0; k < 3; k++) achou += delivered(prefs, "payment:s" + s).size();
        melhor = Math.min(melhor, System.nanoTime() - t);
      }
      // A alternativa D: uma leitura e um índice por prefixo.
      long melhorD = Long.MAX_VALUE;
      for (int rep = 0; rep < 15; rep++) {
        long t = System.nanoTime(); Map<String,Set<String>> idx = new HashMap<>();
        for (Map.Entry<String,?> e : new HashMap<>(prefs).entrySet()) { String k = e.getKey(); if (!k.startsWith("delivered_") || k.startsWith("delivered_signature_") || !Boolean.TRUE.equals(e.getValue())) continue;
          int bar = k.indexOf('|'); idx.computeIfAbsent(k.substring(10, bar), x -> new HashSet<>()).add(k.substring(bar + 1)); }
        for (int l = 0; l < aulas; l++) achou += idx.getOrDefault("l" + l, Set.of()).size();
        for (int s = 0; s < alunos; s++) for (int k = 0; k < 3; k++) achou += idx.getOrDefault("payment:s" + s, Set.of()).size();
        melhorD = Math.min(melhorD, System.nanoTime() - t);
      }
      System.out.printf("%3d semanas de uso: %6d chaves | hoje %6.1f ms por sincronização | D %5.2f ms%n", semanas, prefs.size(), melhor / 1e6, melhorD / 1e6);
    }
  }
}
