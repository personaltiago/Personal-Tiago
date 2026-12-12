Warning: truncated output (original token count: 8405)
Total output lines: 313

"""Aviso no relógio (Android 1.212, pedido do Tiago em 24/11/2026: o Smartwatch "para vários modelos").

Parte A confere as ligações no projeto: a ponte com o conteúdo, o receptor do alarme (não exportado), as permissões, o ícone e os
hashes dos componentes protegidos. A exceção aprovada no PR #236 é o reagendamento do prazo do descanso em AlarmScheduler.java.
Parte B compila as classes REAIS
AvisosRelogio e AvisoRelogioReceiver com Android de mentira e confere: começa desligado; marcar, substituir e desmarcar o aviso de
cada descanso; o alarme exato (e a tolerância sem "Alarmes e lembretes"); o disparo só do aviso que continua marcado; a notificação
(canal com som de notificação e vibração, ticker e texto expandido, tela bloqueada sem nomes, some depois de 2 min; o canal sem som do 1.212 é apagado); o teste em 10 s; o estado e as configurações.
Não é teste em aparelho nem em relógio: a chegada no relógio só se confirma com um relógio de verdade, pelo botão "Testar no relógio".
"""
from pathlib import Path
import hashlib
import re
import shutil
import subprocess
import tempfile

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / 'app/src/main/java/com/tiagolima/agendapersonal'

# Descanso, alarmes, cronômetro, relógio Wear OS e aviso de cadastro são área protegida. Exceção expressamente autorizada no PR #236:
# AlarmScheduler.java permite substituir o prazo do descanso ativo; os demais componentes continuam fixos pelos hashes abaixo.
PROTEGIDOS = {
    'AlarmReceiver.java': '26453f7abf75c016b85ac3db1fe48b41e1cb045b8a45cf6064cb45e885838e9c',
    'AlarmScheduler.java': '5ca1108ceb606f1aaa39c88baf2d71c3b5f20055376a50e1ea7b6ae99aa2a9bb',
    'AlarmStore.java': 'fe466b466abc27e0ead4f9c8a22f2420b2062b11690a2d1ffcea294a5ab7ed44',
    'AlarmStatus.java': 'deaa0e96101663756e892ed7f21d4290f573c3c05de263eb0d235e9f6d9f2adc',
    'AudioSettings.java': '49d53fd687e5ee1977734acbe1de6a6c277e5ae8defce1965e88314cc5a2a1e4',
    'BootReceiver.java': '5b5354613b933bfba9370cb51b3bb3b0145f6f6f5763fc1255547cd47467740a',
    'WorkoutRestAlarmService.java': '3fbbc9eac57a920b2e28b7880247660fe16ed6274ce42060ab705161977d5cb8',
    'LessonTimerOverlayService.java': '90b8c549f0aa737fc4296f1ca38566a1ef453abb083471c4444f1bcfd04c7aa8',
    'LessonTimerOverlayModel.java': '4b972ebbb9510ad0844fed21eddfc0fad60d7c2021e8c2250483a69f1f46740d',
    'WatchBridge.java': '2dfd56fc98f270695ae4c25ee960a3c766640a826d686c976ffb789176a633b8',
    'AvisosCadastro.java': '29d0a71f8e6a27b298398e180fb494253e14e14cb6a72bc87efdcecc435b5368',
}


def static_checks():
    gradle = (PROJECT / 'app/build.gradle').read_text()
    versao = re.search(r"versionName '1\.(\d+)'", gradle)
    assert versao and int(versao.group(1)) >= 212, 'O aviso no relógio precisa do Android 1.212 ou mais novo.'

    manifest = (PROJECT / 'app/src/main/AndroidManifest.xml').read_text()
    receptor = re.search(r'<receiver\s+android:name="\.AvisoRelogioReceiver"\s+android:exported="(\w+)"\s*/>', manifest)
    assert receptor and receptor.group(1) == 'false', 'O receptor do aviso no relógio precisa existir e não ser exportado.'
    for permissao in ['POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'VIBRATE']:
        assert 'android.permission.' + permissao in manifest, 'Manifesto sem ' + permissao

    main = (SOURCE / 'MainActivity.java').read_text()
    for token in ['@JavascriptInterface public int getWatchNoticeVersion() { return AvisosRelogio.VERSAO; }',
                  '@JavascriptInterface public String getWatchNoticeStatus() { return AvisosRelogio.status(activity); }',
                  '@JavascriptInterface public boolean setWatchNoticeEnabled(boolean enabled) { return AvisosRelogio.ligar(activity, enabled); }',
                  '@JavascriptInterface public boolean scheduleWatchNotice(String key, long at, String json) { return AvisosRelogio.agendar(activity, key, at, json); }',
                  '@JavascriptInterface public void cancelWatchNotice(String key) { AvisosRelogio.cancelar(activity, key); }',
                  '@JavascriptInterface public boolean testWatchNotice() { return AvisosRelogio.testar(activity); }',
                  '@JavascriptInterface public void openWatchNoticeSettings() { activity.runOnUiThread(() -> AvisosRelogio.abrirConfiguracoes(activity)); }']:
        assert token in main, 'MainActivity sem: ' + token

    novos = (SOURCE / 'AvisosRelogio.java').read_text() + (SOURCE / 'AvisoRelogioReceiver.java').read_text()
    for classe in ['AlarmScheduler', 'AlarmReceiver', 'AlarmStore', 'WorkoutRestAlarmService', 'LessonTimerOverlay', 'AudioSettings', 'WatchBridge']:
        assert classe not in novos, 'O aviso no relógio não pode depender de ' + classe + ' (descanso e alarmes ficam como estão).'
    for nome, esperado in PROTEGIDOS.items():
        atual = hashlib.sha256((SOURCE / nome).read_bytes()).hexdigest()
        assert atual == esperado, nome + ' mudou: descanso, alarmes e cronômetro são área protegida.'

    icon = (PROJECT / 'app/src/main/res/drawable/ic_stat_relogio.xml').read_text()
    colors = set(re.findall(r'android:(?:fill|stroke)Color="([^"]+)"', icon))
    assert colors == {'@android:color/transparent', '#FFFFFFFF'}, 'Ícone da barra de status precisa ser branco sobre transparente.'
    assert 'android:viewportWidth="24"' in icon and 'android:width="24dp"' in icon


STUBS = {
    'android/Manifest.java': 'package android;public final class Manifest{public static final class permission{public static final String POST_NOTIFICATIONS="android.permission.POST_NOTIFICATIONS";}}',
    'android/os/Build.java': 'package android.os;public class Build{public static class VERSION{public static int SDK_INT=35;}}',
    'android/net/Uri.java': '''package android.net;public final class Uri{private final String s;private Uri(String s){this.s=s;}public static Uri parse(String s){return new Uri(s);}
public String toString(){return s;}public boolean equals(Object o){return o instanceof Uri&&((Uri)o).s.equals(s);}public int hashCode(){return s.hashCode();}}''',
    'android/media/AudioAttributes.java': '''package android.media;public class AudioAttributes{public static final int USAGE_NOTIFICATION=5,CONTENT_TYPE_SONIFICATION=4;public int usage,content;
public static class Builder{private final AudioAttributes a=new AudioAttributes();public Builder setUsage(int u){a.usage=u;return this;}public Builder setContentType(int c){a.content=c;return this;}public AudioAttributes build(){return a;}}}''',
    'android/content/pm/PackageManager.java': '''package android.content.pm;public class PackageManager{public static final int PERMISSION_GRANTED=0,PERMISSION_DENIED=-1;public String versionName="1.212";
public PackageInfo getPackageInfo(String name,int flags)throws NameNotFoundException{if(versionName==null)throw new NameNotFoundException();PackageInfo i=new PackageInfo();i.versionName=versionName;return i;}
public static class NameNotFoundException extends Exception{}}''',
    'android/content/pm/PackageInfo.java': 'package android.content.pm;public class PackageInfo{public String versionName;}',
    'android/provider/Settings.java': '''package android.provider;public final class Settings{public static final String ACTION_CHANNEL_NOTIFICATION_SETTINGS="android.settings.CHANNEL_NOTIFICATION_SETTINGS",
ACTION_APP_NOTIFICATION_SETTINGS="android.settings.APP_NOTIFICATION_SETTINGS",EXTRA_APP_PACKAGE="android.provider.extra.APP_PACKAGE",EXTRA_CHANNEL_ID="android.provider.extra.CHANNEL_ID";
public static final class System{public static final android.net.Uri DEFAULT_NOTIFICATION_URI=android.net.Uri.parse("content://settings/system/notification_sound");}}''',
    'android/content/SharedPreferences.java': '''package android.content;
public interface SharedPreferences{boolean getBoolean(String k,boolean d);long getLong(String k,long d);String getString(String k,String d);boolean contains(String k);Editor edit();
interface Editor{Editor putBoolean(String k,bool…4405 tokens truncated… sem o nome do aluno");
 check(n.contentIntent.kind.equals("activity")&&n.contentIntent.intent.target==MainActivity.class&&n.contentIntent.intent.flags==(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),"toque abre o app sem recriar");
 check(c.manager.log.indexOf("cancel:professor#4201")<c.manager.log.indexOf("notify:professor#4201"),"tira o anterior antes: o relógio vibra de novo");
 check(!prefs(c).contains("professor.quando")&&!AvisosRelogio.disparar(c,"professor",novo),"mostra uma vez só");

 // 6. O receptor do alarme.
 PendingIntent doAluno=pending(c,"aluno");new AvisoRelogioReceiver().onReceive(c,doAluno.intent);
 check(c.manager.posted.get("aluno#4201")!=null&&c.manager.posted.get("aluno#4201").text.equals("Leg press"),"receptor mostra o aviso do aluno");
 new AvisoRelogioReceiver().onReceive(c,new Intent("outra.acao"));new AvisoRelogioReceiver().onReceive(c,null);check(c.manager.posted.size()==2,"receptor ignora o que não é dele");

 // 7. Desmarcar (descanso parado antes do fim) e desligar.
 long f2=agora+70000;AvisosRelogio.agendar(c,"aluno",f2,"{}");PendingIntent pa=pending(c,"aluno");
 AvisosRelogio.cancelar(c,"aluno");check(alarm(c,"aluno")==null&&pa.cancelled&&!prefs(c).contains("aluno.quando"),"desmarcado");
 check(!AvisosRelogio.disparar(c,"aluno",f2),"desmarcado não mostra, mesmo se o alarme já estava a caminho");
 AvisosRelogio.cancelar(c,"aluno");AvisosRelogio.cancelar(c,"teste");AvisosRelogio.cancelar(c,null);check(true,"desmarcar de novo ou sem chave: sem travar");
 long f3=agora+80000;AvisosRelogio.agendar(c,"professor",f3,"{}");
 check(AvisosRelogio.ligar(c,false)&&!status(c).optBoolean("ativo")&&c.alarms.alarms.isEmpty(),"desligar desmarca tudo");
 check(!AvisosRelogio.disparar(c,"professor",f3),"desligado não mostra");

 // 8. Testar no relógio: daqui a 10 s, pelo mesmo caminho, mesmo desligado.
 long antes=System.currentTimeMillis();check(AvisosRelogio.testar(c),"teste marcado");
 long[] at=alarm(c,"teste");check(at!=null&&at[1]>=antes+10000&&at[1]<=System.currentTimeMillis()+10000&&pending(c,"teste").requestCode==4213,"teste em 10 s");
 check(c.manager.getNotificationChannel("relogio_som")!=null,"teste garante o canal");
 check(AvisosRelogio.disparar(c,"teste",at[1])&&c.manager.posted.get("teste#4201").title.equals("Teste do relógio"),"aviso de teste mostrado");

 // 9. Sem "Alarmes e lembretes": aviso com tolerância; Android 11: exato sem pedir.
 Context s=new Context();AvisosRelogio.ligar(s,true);s.alarms.exact=false;
 check(AvisosRelogio.agendar(s,"aluno",agora+30000,"{}")&&alarm(s,"aluno")[2]==0&&!status(s).optBoolean("exato"),"sem permissão de exato: aviso com tolerância");
 android.os.Build.VERSION.SDK_INT=30;check(AvisosRelogio.agendar(s,"aluno",agora+31000,"{}")&&alarm(s,"aluno")[2]==1&&status(s).optBoolean("exato"),"Android 11: exato");android.os.Build.VERSION.SDK_INT=35;
 s.alarms.exact=true;s.alarms.refuseExact=true;check(AvisosRelogio.agendar(s,"aluno",agora+32000,"{}")&&alarm(s,"aluno")[2]==0,"exato recusado: tolerância");
 s.alarms.refuseAll=true;check(!AvisosRelogio.agendar(s,"professor",agora+33000,"{}")&&!prefs(s).contains("professor.quando"),"Android recusou tudo: não fica marcado pela metade");
 Context sem=new Context();AvisosRelogio.ligar(sem,true);prefs(sem).refuse=true;check(!AvisosRelogio.agendar(sem,"aluno",agora+30000,"{}")&&sem.alarms.alarms.isEmpty(),"sem gravar: sem alarme");

 // 10. Estado para o cartão.
 Context st=new Context();check(status(st).optString("canal").equals("ausente")&&status(st).optBoolean("permissao")&&status(st).optBoolean("exato"),"estado inicial");
 AvisosRelogio.ligar(st,true);NotificationChannel sc=st.manager.getNotificationChannel("relogio_som");check(status(st).optString("canal").equals("alerta"),"canal com alerta");
 sc.importance=NotificationManager.IMPORTANCE_DEFAULT;check(status(st).optString("canal").equals("alerta"),"sem pop-up ainda avisa");
 sc.importance=NotificationManager.IMPORTANCE_LOW;check(status(st).optString("canal").equals("silencioso"),"silencioso");
 sc.importance=NotificationManager.IMPORTANCE_NONE;check(status(st).optString("canal").equals("desligado"),"desligado no Android");
 AvisosRelogio.ligar(st,true);check(sc.importance==NotificationManager.IMPORTANCE_NONE,"o app não desfaz a escolha da pessoa no canal");
 st.permission=-1;check(!status(st).optBoolean("permissao"),"Android 13+: sem permissão de notificação");
 Context up=new Context();up.prefs.computeIfAbsent("agenda_avisos_relogio_v1",k->new MemoryPrefs()).data.put("ativo",true);up.manager.channels.put("relogio",new NotificationChannel("relogio","Avisos no relógio",NotificationManager.IMPORTANCE_HIGH));
 check(status(up).optString("canal").equals("alerta")&&up.manager.getNotificationChannel("relogio_som")!=null&&up.manager.getNotificationChannel("relogio")==null,"ligado no 1.212: o 1.213 troca o canal sem religar");
 android.os.Build.VERSION.SDK_INT=32;check(status(st).optBoolean("permissao"),"Android 12: permissão não existe");android.os.Build.VERSION.SDK_INT=35;
 st.permission=0;st.manager.enabled=false;check(!status(st).optBoolean("permissao"),"notificações do app desligadas");
 st.packages.versionName=null;check(status(st).optString("app").isEmpty()&&status(st).optInt("versao")==1,"sem a versão do APK: estado continua");

 // 11. Android recusou a notificação: sem travar.
 Context r=new Context();AvisosRelogio.ligar(r,true);AvisosRelogio.agendar(r,"aluno",agora+20000,"{}");r.manager.refuse=true;
 check(!AvisosRelogio.disparar(r,"aluno",agora+20000),"recusado: sem travar");

 // 12. Configurações do canal.
 Activity t1=new Activity();AvisosRelogio.abrirConfiguracoes(t1);
 check(t1.started.size()==1&&t1.started.get(0).action.equals("android.settings.CHANNEL_NOTIFICATION_SETTINGS")&&"relogio_som".equals(t1.started.get(0).extras.get("android.provider.extra.CHANNEL_ID")),"abre o canal do relógio");
 Activity t2=new Activity();t2.missing.add("android.settings.CHANNEL_NOTIFICATION_SETTINGS");AvisosRelogio.abrirConfiguracoes(t2);
 check(t2.started.size()==1&&t2.started.get(0).action.equals("android.settings.APP_NOTIFICATION_SETTINGS"),"sem tela do canal: notificações do app");
 Activity t3=new Activity();t3.missing.add("android.settings.CHANNEL_NOTIFICATION_SETTINGS");t3.missing.add("android.settings.APP_NOTIFICATION_SETTINGS");AvisosRelogio.abrirConfiguracoes(t3);
 check(t3.started.isEmpty(),"sem nenhuma tela: sem travar");
 System.out.println("PASS: aviso no relógio, "+checks+" verificações.");
}}
'''


def main():
    static_checks()
    java = shutil.which('java')
    javac = shutil.which('javac')
    if not java:
        raise SystemExit('Java 17 é necessário para estes testes.')
    compiler = [javac] if javac else [java, 'com.sun.tools.javac.Main']
    with tempfile.TemporaryDirectory(prefix='agenda-relogio-tests-') as temporary:
        work = Path(temporary)
        stubs = dict(STUBS)
        for name in ['JSONObject', 'JSONArray', 'JSONTokener']:
            stubs['org/json/' + name + '.java'] = (PROJECT / 'tests/native-json/org/json' / (name + '.java')).read_text()
        stubs['com/tiagolima/agendapersonal/AvisosRelogioHarness.java'] = HARNESS
        sources = []
        for name, content in stubs.items():
            target = work / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf-8')
            sources.append(str(target))
        sources += [str(SOURCE / 'AvisosRelogio.java'), str(SOURCE / 'AvisoRelogioReceiver.java')]
        subprocess.run(compiler + ['-encoding', 'UTF-8', '-d', str(work / 'classes')] + sources, check=True)
        subprocess.run([java, '-ea', '-cp', str(work / 'classes'), 'com.tiagolima.agendapersonal.AvisosRelogioHarness'], check=True)
    print('PASS: ligações do aviso no relógio no projeto (ponte, receptor, permissões, ícone, descanso intocado) conferidas.')


if __name__ == '__main__':
    main()
