"""Instala as duas correções por área (ficha mais rápida, #341, e áreas dos alunos) sobre a 1.12.390/496 com o UpdateAreaPatch REAL
do ZIP do app, nas duas ordens; confere numeração, reimportação recusada e a desinstalação de cada uma. Usa os mesmos stubs do
teste oficial (tests/verify_native_updates.py), como o mecanismo-real.py. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py):
  python3 -I equipe/testes/desempenho-treino/duas-correcoes/rodar.py
"""
import runpy, subprocess, sys, tempfile, zipfile
from pathlib import Path
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[3]
PACOTE = 'com/tiagolima/agendapersonal/'
FONTES = ('UpdateManager.java', 'UpdateAreaPatch.java', 'UpdateArchive.java', 'AndroidInstaller.java', 'UpdateStorage.java',
          'UpdateExport.java', 'UpdateDownloads.java', 'LocalPages.java', 'UpdateManifest.java', 'UpdatePackageSignature.java',
          'NativeLaunch.java', 'UpdateIdentity.java')
ARQUIVOS = ['AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json']
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'DuasCorrecoes.java'] = (AQUI / 'DuasCorrecoes.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.DuasCorrecoes',
                             *[str(RAIZ / a) for a in ARQUIVOS]]).returncode)
