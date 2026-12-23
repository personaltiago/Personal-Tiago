"""Instala e desinstala a correção pagamentos-baixa-na-hora com o UpdateAreaPatch REAL do ZIP do app, sobre a 1.12.410 (a referência) e
sobre a 1.12.390 (um aparelho do professor que tenha ficado para trás): só professor.html muda, reimportação recusada, bloco diferente
recusado e a desinstalação devolve exatamente as páginas de antes. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py): python3 -I equipe/testes/navegador/baixa-na-hora/mecanismo/rodar.py
"""
import runpy, subprocess, sys, tempfile, zipfile
from pathlib import Path
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[4]
PACOTE = 'com/tiagolima/agendapersonal/'
FONTES = ('UpdateManager.java', 'UpdateAreaPatch.java', 'UpdateArchive.java', 'AndroidInstaller.java', 'UpdateStorage.java',
          'UpdateExport.java', 'UpdateDownloads.java', 'LocalPages.java', 'UpdateManifest.java', 'UpdatePackageSignature.java',
          'NativeLaunch.java', 'UpdateIdentity.java')
ARQUIVOS = ['AgendaPersonal-Pagamentos-Baixa-Na-Hora', 'AgendaPersonal-1.12.410-Sincronizacao-Leve', 'AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes']
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'BaixaNaHora.java'] = (AQUI / 'BaixaNaHora.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.BaixaNaHora',
                             *[str(RAIZ / (a + '-Para-Revisar.agenda.json')) for a in ARQUIVOS]]).returncode)
