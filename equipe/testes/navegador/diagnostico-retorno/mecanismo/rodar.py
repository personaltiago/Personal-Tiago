"""Instala o diagnóstico da volta ao app (professor-diagnostico-retorno) sobre o estado do Xiaomi do Tiago, 1.12.393 = 390 + A (#341) +
B (#344) + C (#346), com o UpdateAreaPatch REAL do ZIP do app; confere numeração (1.12.394/500), ordem, reimportação recusada,
desinstalação, e que o professor.html resultante é o mesmo testado no Chromium (../diagnostico-retorno-chrome.cjs). Mesmos stubs do teste
oficial (tests/verify_native_updates.py), como o mecanismo-real.py. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py):
  python3 -I equipe/testes/navegador/diagnostico-retorno/mecanismo/rodar.py
"""
import hashlib, runpy, subprocess, sys, tempfile, zipfile
from pathlib import Path
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[4]
PACOTE = 'com/tiagolima/agendapersonal/'
FONTES = ('UpdateManager.java', 'UpdateAreaPatch.java', 'UpdateArchive.java', 'AndroidInstaller.java', 'UpdateStorage.java',
          'UpdateExport.java', 'UpdateDownloads.java', 'LocalPages.java', 'UpdateManifest.java', 'UpdatePackageSignature.java',
          'NativeLaunch.java', 'UpdateIdentity.java')
ARQUIVOS = ['AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json']
# O professor.html que o teste do Chromium usa (390 + #341 + #344 montados pelos correcao-*.cjs, + C e o diagnóstico dos arquivos da raiz).
esperado = subprocess.run(['node', '-e', """
const D='./equipe/testes/desempenho-treino/',A=require(D+'correcao-a.cjs'),B=require(D+'correcao-b.cjs'),fs=require('fs'),P='%s',j=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const p=j(P).files['professor.html'],a=A.aplicar(p,A.montar(P)),b=B.aplicar(a,B.montar(P,a)),c=A.aplicar(b,j('%s')),d=A.aplicar(c,j('%s'));
process.stdout.write(require('crypto').createHash('sha256').update(d,'utf8').digest('hex'));""" % (ARQUIVOS[0], ARQUIVOS[3], ARQUIVOS[4])],
    cwd=RAIZ, check=True, capture_output=True, text=True).stdout
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'DiagnosticoRetorno.java'] = (AQUI / 'DiagnosticoRetorno.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.DiagnosticoRetorno',
                             *[str(RAIZ / a) for a in ARQUIVOS], esperado]).returncode)
