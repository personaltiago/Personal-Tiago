"""Aviso de troca de treino (Android 1.217, pedido do Tiago em 22/12/2026): às 9h do dia em que o aluno completa o prazo com a mesma ficha.

Parte A confere as ligações no projeto: ponte com o conteúdo, receptor não exportado que remarca ao ligar o celular, ícone, e que o
componente não depende dos alarmes de aula, mensalidade e descanso (os arquivos protegidos são conferidos em verify_avisos_relogio.py).
Parte B compila as classes REAIS AvisosTroca e AvisoTrocaReceiver com Android de mentira (o mesmo de verify_avisos_relogio.py) e confere
horário, atraso com o celular desligado, um aviso só por dia, botão do WhatsApp, repetição, bloqueio e teste.
Não é teste em aparelho: a chegada com o app fechado num Xiaomi só se confirma no Xiaomi.
"""
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import tempfile

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / 'app/src/main/java/com/tiagolima/agendapersonal'


def static_checks():
    gradle = (PROJECT / 'app/build.gradle').read_text()
    versao = re.search(r"versionName '1\.(\d+)'", gradle)
    assert versao and int(versao.group(1)) >= 217, 'O aviso de troca de treino precisa do Android 1.217 ou mais novo.'
    manifest = (PROJECT / 'app/src/main/AndroidManifest.xml').read_text()
    receptor = re.search(r'<receiver\s+android:name="\.AvisoTrocaReceiver"\s+android:exported="(\w+)">(.*?)</receiver>', manifest, re.S)
    assert receptor and receptor.group(1) == 'false', 'O receptor do aviso de troca precisa existir e não ser exportado.'
    for acao in ['BOOT_COMPLETED', 'MY_PACKAGE_REPLACED', 'TIME_SET', 'TIMEZONE_CHANGED']:
        assert 'android.intent.action.' + acao in receptor.group(2), 'O receptor não remarca em ' + acao
    main = (SOURCE / 'MainActivity.java').read_text()
    for token in ['int getSwapNoticeVersion()', 'String getSwapNoticeStatus()', 'boolean syncSwapNotices(String json)', 'boolean testSwapNotice()',
                  'void openSwapNoticeSettings()', 'boolean takeSwapNoticeOpen()']:
        assert '@JavascriptInterface public ' + token in main, 'MainActivity sem: ' + token
    assert main.count('AvisosTroca.abertura(') == 2, 'O toque precisa abrir a lista com o app fechado e com o app aberto.'
    novos = (SOURCE / 'AvisosTroca.java').read_text() + (SOURCE / 'AvisoTrocaReceiver.java').read_text()
    for classe in ['AlarmScheduler', 'AlarmReceiver', 'AlarmStore', 'AlarmStatus', 'WorkoutRest', 'LessonTimer', 'AudioSettings', 'WatchBridge', 'AvisosRelogio', 'AvisosCadastro']:
        assert classe not in novos, 'O aviso de troca de treino não pode depender de ' + classe + '.'
    icon = (PROJECT / 'app/src/main/res/drawable/ic_stat_troca.xml').read_text()
    assert set(re.findall(r'android:(?:fill|stroke)Color="([^"]+)"', icon)) == {'@android:color/transparent', '#FFFFFFFF'}, 'Ícone da barra de status precisa ser branco.'


HARNESS = r'''package com.tiagolima.agendapersonal;
import android.app.*;import android.content.*;import org.json.*;import java.time.*;import java.util.*;
public final class AvisosTrocaHarness{
static int checks;static void check(boolean ok,String m){checks++;if(!ok)throw new AssertionError(m);}
static final ZoneId Z=ZoneId.systemDefault();
static String item(String id,String nome,LocalDate d,String fone){return "{\"id\":\""+id+"\",\"nome\":\""+nome+"\",\"data\":\""+d+"\",\"texto\":\"3 meses com a mesma ficha.\",\"fone\":\""+fone+"\",\"mensagem\":\"Oi, "+nome+"! Vamos trocar?\"}";}
static String lista(String... itens){return "{\"versao\":1,\"avisos\":["+String.join(",",itens)+"]}";}
static PendingIntent pend(Context c,String qual){for(PendingIntent p:c.alarms.alarms.keySet())if(("agenda-personal://troca/"+qual).equals(String.valueOf(p.intent.data)))return p;return null;}
static long quando(Context c){PendingIntent p=pend(c,"agenda");return p==null?0:c.alarms.alarms.get(p)[1];}
static MemoryPrefs prefs(Context c){return (MemoryPrefs)c.getSharedPreferences("agenda_avisos_troca_v1",0);}
static long as(LocalDate d,int h,int m){return d.atTime(h,m).atZone(Z).toInstant().toEpochMilli();}
/** Faz de conta que o alarme marcado chegou: o Android entrega o próprio pendente ao receptor. */
static void tocar(Context c,String qual){PendingIntent p=pend(c,qual);c.alarms.alarms.remove(p);new AvisoTrocaReceiver().onReceive(c,p.intent);}
static Notification na(Context c,String nome){return c.manager.posted.get(nome+"#4301");}
static List<AvisosTroca.Aviso> avisos(String... i){return AvisosTroca.ler(lista(i));}
public static void main(String[] a)throws Exception{
 LocalDate hoje=LocalDate.now(Z),d=LocalDate.of(2027,1,14);long agora=System.currentTimeMillis();Set<String> nada=new HashSet<>();

 // 1. Leitura da lista do conteúdo.
 check(AvisosTroca.ler(null)==null&&AvisosTroca.ler("x")==null&&AvisosTroca.ler("{}")==null&&AvisosTroca.ler("{\"versao\":2,\"avisos\":[]}")==null,"pedido inválido");
 check(AvisosTroca.ler(lista()).isEmpty(),"lista vazia é válida");
 List<AvisosTroca.Aviso> l=AvisosTroca.ler(lista(item("a","Ana",d,"69 90000-0000"),item("a","Repetida",d,""),"{\"id\":\"b\",\"nome\":\"Bia\",\"data\":\"2027-02-30\"}","{\"id\":\"\",\"data\":\"2027-01-14\"}","7","{\"id\":\"c\",\"data\":\"2027-01-15\"}"));
 check(l.size()==2&&l.get(0).nome.equals("Ana")&&l.get(0).data.equals(d)&&l.get(1).nome.equals("Aluno"),"aluno com data inválida, sem id ou repetido é ignorado");
 check(AvisosTroca.ler("{\"versao\":1,\"avisos\":[{\"id\":\"q\",\"nome\":\"A\\nB\",\"data\":\"2027-01-14\",\"mensagem\":\"linha 1\\nlinha 2\\u0007\"}]}").get(0).mensagem.equals("linha 1\nlinha 2"),"mensagem mantém a quebra de linha e perde os controles");

 // 2. Horário: 9h do primeiro prazo.
 String[] dois={item("a","Ana",d,""),item("b","Bia",d.plusDays(5),"")};
 check(AvisosTroca.proximo(avisos(dois),nada,0,as(d.minusDays(20),12,0),Z)==as(d,9,0),"9h do primeiro prazo");
 check(AvisosTroca.proximo(avisos(dois),new HashSet<>(List.of("a|2027-01-14")),0,as(d,9,1),Z)==as(d.plusDays(5),9,0),"já avisado: vai para o próximo aluno");
 check(AvisosTroca.proximo(avisos(),nada,0,as(d,9,1),Z)==0,"ninguém: nenhum alarme");
 check(AvisosTroca.proximo(avisos(dois),nada,0,as(d,7,0),Z)==as(d,9,0),"no dia, antes das 9h");
 check(AvisosTroca.proximo(avisos(dois),nada,0,as(d,15,0),Z)==as(d.plusDays(1),9,0),"prazo que apareceu à tarde (mudou o prazo no app): 9h do dia seguinte");
 long perdido=as(d,9,0);
 check(AvisosTroca.proximo(avisos(dois),nada,perdido,as(d,10,30),Z)==as(d,10,30)+60000,"celular desligado às 9h: sai um minuto depois de ligar");
 check(AvisosTroca.proximo(avisos(dois),nada,as(d,10,30)+60000,as(d,10,30)+20000,Z)==as(d,10,30)+60000,"abrir o app nesse minuto não adia o aviso");
 check(AvisosTroca.proximo(avisos(dois),nada,perdido,as(d,22,0),Z)==as(d.plusDays(1),9,0),"ligado à noite: espera as 9h");
 check(AvisosTroca.proximo(avisos(dois),nada,perdido,as(d.plusDays(2),6,0),Z)==as(d.plusDays(2),9,0),"ligado de madrugada, dias depois: 9h do mesmo dia");
 ZoneId ny=ZoneId.of("America/New_York");LocalDate verao=LocalDate.of(2027,3,14);
 check(AvisosTroca.proximo(avisos(item("a","Ana",verao,"")),nada,0,as(d,9,0),ny)==verao.atTime(9,0).atZone(ny).toInstant().toEpochMilli(),"mudança de horário de verão: continua 9h no relógio");

 // 3. Sincronizar marca um alarme só.
 Context c=new Context();LocalDate f=hoje.plusDays(10);
 check(!AvisosTroca.sincronizar(c,"x")&&c.alarms.alarms.isEmpty()&&!prefs(c).contains("lista"),"pedido inválido não muda nada");
 check(AvisosTroca.sincronizar(c,lista(item("a","Ana Souza",f,"69 90000-0000"),item("b","Bia",f.plusDays(3),"")))&&c.alarms.alarms.size()==1&&quando(c)==as(f,9,0),"um alarme, às 9h do primeiro prazo");
 PendingIntent p=pend(c,"agenda");check(p.kind.equals("broadcast")&&p.requestCode==4311&&p.flags==(PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE)&&p.intent.target==AvisoTrocaReceiver.class&&c.alarms.alarms.get(p)[2]==1,"pendente próprio, imutável e exato");
 NotificationChannel canal=c.manager.getNotificationChannel("troca_treino");check(canal!=null&&canal.importance==NotificationManager.IMPORTANCE_HIGH&&canal.lockscreen==Notification.VISIBILITY_PRIVATE,"canal próprio");
 check(AvisosTroca.sincronizar(c,lista(item("b","Bia",f.plusDays(3),"")))&&c.alarms.alarms.size()==1&&quando(c)==as(f.plusDays(3),9,0),"aluno que saiu da lista: o alarme anda");
 check(!AvisosTroca.sincronizar(c,"{}")&&quando(c)==as(f.plusDays(3),9,0),"pedido inválido depois não perde o que estava marcado");
 check(AvisosTroca.sincronizar(c,lista())&&c.alarms.alarms.isEmpty()&&!prefs(c).contains("quando"),"ninguém com prazo: sem alarme");

 // 4. O aviso de um aluno, com o WhatsApp.
 Context u=new Context();String ana=item("a","Ana Souza",hoje,"(69) 90000-0000"),bia=item("b","Bia",hoje.plusDays(9),"");
 AvisosTroca.sincronizar(u,lista(ana,bia));long q=quando(u);check(q>agora,"marcado");
 check(!AvisosTroca.disparar(u,false,q-1)&&!AvisosTroca.disparar(u,false,0)&&u.manager.posted.isEmpty(),"alarme antigo ou inválido não mostra nada");
 tocar(u,"agenda");String tag="troca:"+hoje;Notification n=na(u,tag);
 check(n!=null&&n.title.equals("Trocar o treino de Ana Souza")&&n.text.equals("3 meses com a mesma ficha.")&&n.channel.equals("troca_treino")&&n.icon==R.drawable.ic_stat_troca,"textos do aviso");
 check(n.actions.size()==1&&n.actions.get(0).title.equals("Chamar no WhatsApp")&&n.actions.get(0).intent.intent.data.toString().equals("https://wa.me/5569900000000?text=Oi%2C%20Ana%20Souza!%20Vamos%20trocar%3F"),"botão abre a conversa com a mensagem");
 check(n.contentIntent.intent.target==MainActivity.class&&"lista".equals(n.contentIntent.intent.getStringExtra("agenda_troca_abrir"))&&n.autoCancel,"toque abre a lista");
 check(n.visibility==Notification.VISIBILITY_PRIVATE&&!n.publicVersion.title.contains("Ana")&&!n.publicVersion.text.contains("Ana")&&n.publicVersion.actions.isEmpty(),"tela bloqueada sem o nome");
 check(quando(u)==as(hoje.plusDays(9),9,0),"já deixa marcado o próximo aluno");
 u.manager.log.clear();AvisosTroca.sincronizar(u,lista(ana,bia));check(u.manager.log.isEmpty()&&quando(u)==as(hoje.plusDays(9),9,0),"abrir o app depois não repete nem apaga o aviso");
 AvisosTroca.sincronizar(u,lista(bia));AvisosTroca.sincronizar(u,lista(ana,bia));check(quando(u)==as(hoje.plusDays(9),9,0),"sair da lista e voltar com o mesmo prazo não repete o aviso");
 u.manager.posted.put(tag+"#4301",n);prefs(u).data.put("na_tela","{\"" + tag + "\":[\"a|"+hoje+"\"]}");
 AvisosTroca.sincronizar(u,lista(item("a","Ana Souza",hoje.plusMonths(3),""),bia));check(na(u,tag)==null&&u.manager.log.contains("cancel:"+tag+"#4301"),"\"Já falei\" ou ficha nova tira o aviso da barra");

 // 5. Vários no mesmo dia: um aviso só, sem botão, com os nomes.
 Context v=new Context();AvisosTroca.sincronizar(v,lista(ana,item("b","Bia",hoje.minusDays(4),"69 90000-0001"),item("c","Caio",hoje.minusDays(40),""),item("d","Duda",hoje.plusDays(1),"")));tocar(v,"agenda");
 n=na(v,tag);check(v.manager.posted.size()==1&&n.title.equals("3 alunos para trocar o treino")&&n.text.equals("Ana Souza, Bia e Caio.")&&n.actions.isEmpty(),"um aviso com os três nomes");
 check(quando(v)==as(hoje.plusDays(1),9,0),"Duda, de amanhã, fica para amanhã");
 AvisosTroca.sincronizar(v,lista(item("c","Caio",hoje.minusDays(40),"")));check(na(v,tag)!=null,"resolver uma parte mantém o aviso");
 AvisosTroca.sincronizar(v,lista());check(na(v,tag)==null,"resolver todos tira o aviso");
 String[] oito=new String[8];for(int i=0;i<8;i++)oito[i]=item("n"+i,"N"+i,hoje,"");check(AvisosTroca.nomes(avisos(oito)).equals("N0, N1, N2, N3, N4 e mais 3"),"muitos nomes: resume");
 check(AvisosTroca.nomes(avisos(oito[0],oito[1])).equals("N0 e N1"),"dois nomes");

 Context w=new Context();AvisosTroca.sincronizar(w,lista(ana));tocar(w,"agenda");AvisosTroca.sincronizar(w,lista(ana,item("z","Zeca",hoje,"")));tocar(w,"agenda");
 check(na(w,tag).title.equals("Trocar o treino de Zeca"),"o aviso de outro aluno não repete quem já foi avisado");

 // 6. Notificações bloqueadas: não perde o aviso.
 Context b=new Context();AvisosTroca.sincronizar(b,lista(ana));b.manager.enabled=false;tocar(b,"agenda");
 check(b.manager.posted.isEmpty()&&quando(b)>agora&&!new JSONObject(AvisosTroca.status(b)).optBoolean("liberado"),"bloqueado: nada na tela e tenta de novo");
 b.manager.enabled=true;tocar(b,"agenda");check(na(b,tag)!=null,"liberado: o aviso sai");
 Context b2=new Context();AvisosTroca.sincronizar(b2,lista(ana));b2.manager.getNotificationChannel("troca_treino").importance=0;check(!new JSONObject(AvisosTroca.status(b2)).optBoolean("liberado"),"canal desligado no Android aparece no estado");
 Context b3=new Context();b3.permission=-1;check(!new JSONObject(AvisosTroca.status(b3)).optBoolean("liberado"),"sem a permissão do Android 13+");
 Context b4=new Context();AvisosTroca.sincronizar(b4,lista(ana));b4.manager.refuse=true;tocar(b4,"agenda");check(quando(b4)>agora,"Android recusou: sem travar e tenta de novo");

 // 7. Ligar o celular, atualizar o app, mudar o relógio.
 for(String acao:new String[]{Intent.ACTION_BOOT_COMPLETED,Intent.ACTION_MY_PACKAGE_REPLACED,Intent.ACTION_TIME_CHANGED,Intent.ACTION_TIMEZONE_CHANGED}){
  Context r=new Context();new AvisoTrocaReceiver().onReceive(r,new Intent(acao));check(r.alarms.alarms.isEmpty(),"quem nunca usou não ganha alarme");
  AvisosTroca.sincronizar(r,lista(item("a","Ana",f,"")));r.alarms.alarms.clear();new AvisoTrocaReceiver().onReceive(r,new Intent(acao));check(quando(r)==as(f,9,0),"remarca em "+acao);}
 new AvisoTrocaReceiver().onReceive(c,null);new AvisoTrocaReceiver().onReceive(c,new Intent("outra"));check(true,"ignora o que não é dele");

 // 8. Sem "Alarmes e lembretes" e com recusa do Android.
 Context s=new Context();s.alarms.exact=false;AvisosTroca.sincronizar(s,lista(item("a","Ana",f,"")));check(s.alarms.alarms.get(pend(s,"agenda"))[2]==0&&!new JSONObject(AvisosTroca.status(s)).optBoolean("exato"),"com tolerância");
 s=new Context();s.alarms.refuseExact=true;check(AvisosTroca.sincronizar(s,lista(item("a","Ana",f,"")))&&s.alarms.alarms.get(pend(s,"agenda"))[2]==0,"exato recusado: tolerância");
 s=new Context();s.alarms.refuseAll=true;check(!AvisosTroca.sincronizar(s,lista(item("a","Ana",f,""))),"recusou tudo: o conteúdo fica sabendo");
 s=new Context();prefs(s).refuse=true;check(!AvisosTroca.sincronizar(s,lista(ana))&&s.alarms.alarms.isEmpty(),"sem gravar: sem alarme");

 // 9. Teste em 10 s, sem mexer no alarme de verdade.
 Context t=new Context();AvisosTroca.sincronizar(t,lista(item("a","Ana",f,"")));long antes=System.currentTimeMillis();check(AvisosTroca.testar(t)&&t.alarms.alarms.size()==2,"teste marcado à parte");
 long tq=t.alarms.alarms.get(pend(t,"teste"))[1];check(tq>=antes+10000&&tq<=System.currentTimeMillis()+10000,"em 10 s");
 tocar(t,"teste");check(na(t,"teste").title.equals("Teste do aviso")&&na(t,"teste").actions.isEmpty()&&quando(t)==as(f,9,0),"teste mostrado; o de verdade continua marcado");

 // 10. Toque, estado e configurações.
 Intent abrir=new Intent("x").putExtra("agenda_troca_abrir","lista");check(AvisosTroca.abertura(abrir)&&!AvisosTroca.abertura(abrir)&&!AvisosTroca.abertura(null),"o toque vale uma vez");
 Intent recentes=new Intent("x").putExtra("agenda_troca_abrir","lista").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY);check(!AvisosTroca.abertura(recentes),"reabrir pelos recentes não repete o toque");
 JSONObject e=new JSONObject(AvisosTroca.status(t));check(e.getInt("versao")==1&&e.optBoolean("liberado")&&e.getLong("quando")==as(f,9,0)&&e.getInt("alunos")==1,"estado");
 check(AvisosTroca.numero("+55 69 90000-0000").equals("5569900000000")&&AvisosTroca.numero("69 3000-0000").equals("556930000000")&&AvisosTroca.numero(null).isEmpty(),"telefone");
 Activity act=new Activity();AvisosTroca.abrirConfiguracoes(act);check(act.started.get(0).action.equals("android.settings.APP_NOTIFICATION_SETTINGS"),"abre as notificações do app");
 act=new Activity();act.missing.add("android.settings.APP_NOTIFICATION_SETTINGS");AvisosTroca.abrirConfiguracoes(act);check(act.started.isEmpty(),"sem a tela: sem travar");
 System.out.println("PASS: aviso de troca de treino, "+checks+" verificações.");
}}
'''


def trocar(texto, antes, depois):
    assert texto.count(antes) == 1, 'O Android de mentira mudou: ' + antes
    return texto.replace(antes, depois)


def stubs():
    s = dict(runpy.run_path(str(PROJECT / 'tests/verify_avisos_relogio.py'))['STUBS'])
    s['android/net/Uri.java'] = trocar(s['android/net/Uri.java'], 'public String toString()',
        'public static String encode(String t){return java.net.URLEncoder.encode(t,java.nio.charset.StandardCharsets.UTF_8).replace("+","%20").replace("%21","!");}public String toString()')
    s['android/content/Intent.java'] = trocar(s['android/content/Intent.java'], 'public String action;', '''public static final String ACTION_VIEW="android.intent.action.VIEW",ACTION_BOOT_COMPLETED="android.intent.action.BOOT_COMPLETED",
ACTION_MY_PACKAGE_REPLACED="android.intent.action.MY_PACKAGE_REPLACED",ACTION_TIME_CHANGED="android.intent.action.TIME_SET",ACTION_TIMEZONE_CHANGED="android.intent.action.TIMEZONE_CHANGED";
public Intent(String a,android.net.Uri d){this(a);data=d;}public void removeExtra(String k){extras.remove(k);}public static final int FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY=0x00100000;public int getFlags(){return flags;}public String action;''')
    s['android/graphics/drawable/Icon.java'] = 'package android.graphics.drawable;public class Icon{}'
    n = trocar(s['android/app/Notification.java'], 'public String channel,', '''public final java.util.List<Action> actions=new java.util.ArrayList<>();
public static class Action{public String title;public PendingIntent intent;public static class Builder{private final Action a=new Action();public Builder(android.graphics.drawable.Icon i,CharSequence t,PendingIntent p){a.title=String.valueOf(t);a.intent=p;}public Action build(){return a;}}}
public String channel,''')
    s['android/app/Notification.java'] = trocar(n, 'public Builder setTicker(', 'public Builder addAction(Action a){n.actions.add(a);return this;}public Builder setTicker(')
    s['com/tiagolima/agendapersonal/R.java'] = 'package com.tiagolima.agendapersonal;public final class R{public static final class drawable{public static final int ic_stat_troca=0x7f080003;}}'
    for nome in ['JSONObject', 'JSONArray', 'JSONTokener']:
        s['org/json/' + nome + '.java'] = (PROJECT / 'tests/native-json/org/json' / (nome + '.java')).read_text()
    # O JSON reduzido dos testes não tem este método, que existe no Android.
    s['org/json/JSONArray.java'] = trocar(s['org/json/JSONArray.java'], 'public int length()',
        'public String getString(int i){Object v=opt(i);if(!(v instanceof String))throw new RuntimeException("texto");return (String)v;}public int length()')
    s['com/tiagolima/agendapersonal/AvisosTrocaHarness.java'] = HARNESS
    return s


def main():
    static_checks()
    java, javac = shutil.which('java'), shutil.which('javac')
    if not java:
        raise SystemExit('Java 17 é necessário para estes testes.')
    compiler = [javac] if javac else [java, 'com.sun.tools.javac.Main']
    with tempfile.TemporaryDirectory(prefix='agenda-troca-tests-') as temporary:
        work, sources = Path(temporary), []
        for name, content in stubs().items():
            target = work / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf-8')
            sources.append(str(target))
        sources += [str(SOURCE / 'AvisosTroca.java'), str(SOURCE / 'AvisoTrocaReceiver.java')]
        subprocess.run(compiler + ['-encoding', 'UTF-8', '-d', str(work / 'classes')] + sources, check=True)
        for zona in ['America/Porto_Velho', 'UTC', 'Asia/Tokyo']:
            subprocess.run([java, '-ea', '-Duser.timezone=' + zona, '-cp', str(work / 'classes'), 'com.tiagolima.agendapersonal.AvisosTrocaHarness'], check=True)
    print('PASS: ligações do aviso de troca de treino no projeto (ponte, receptor, ícone, alarmes existentes intocados) conferidas.')


if __name__ == '__main__':
    main()
