"""Instala a correção professor-troca-treino-aviso com o UpdateAreaPatch REAL do ZIP do app, sobre a 1.12.402 com a #359, a #360 e a #363 e sobre o aparelho
do Tiago (1.12.390 + as dez correções + a #359 + a #360 + a #363 = 1.12.403), com e sem a #361 e a #364: recusa sem a #363, numeração, só professor.html muda, reimportação recusada e desinstalação. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py): python3 -I equipe/testes/navegador/troca-treino-aviso/mecanismo/rodar.py
"""
import runpy, subprocess, sys, tempfile, zipfile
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
            'AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Video-Apagado-Libera-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Diagnostico-App-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Feedback-Sem-Pressa-Para-Revisar.agenda.json',
            'AgendaPersonal-Evolucao-Separa-Troca-Para-Revisar.agenda.json',
            'AgendaPersonal-Evolucao-Seletor-Treino-Para-Revisar.agenda.json',
            'AgendaPersonal-1.12.402-Evolucao-Por-Treino-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Lembrete-Troca-Treino-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Troca-Treino-Padrao-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Icones-Sem-Travar-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Troca-Treino-WhatsApp-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Dois-Temas-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Troca-Treino-Aviso-Para-Revisar.agenda.json']
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'TrocaTreinoAviso.java'] = (AQUI / 'TrocaTreinoAviso.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.TrocaTreinoAviso',
                             *[str(RAIZ / a) for a in ARQUIVOS]]).returncode)
