"""Instala a correção agenda-horario-ocupado-pagamento com o UpdateAreaPatch REAL do ZIP do app, sobre a 1.12.390 pura, sobre o aparelho do Tiago
(1.12.390 + correções por área) e sobre a referência 1.12.408, com e sem a #365: numeração, só professor.html muda, reimportação recusada, bloco
diferente recusado, qualquer ordem dá as mesmas páginas e a desinstalação devolve exatamente as páginas de antes. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py): python3 -I equipe/testes/navegador/horario-ocupado/mecanismo/rodar.py
"""
import runpy, subprocess, sys, tempfile, zipfile
from pathlib import Path
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[4]
PACOTE = 'com/tiagolima/agendapersonal/'
FONTES = ('UpdateManager.java', 'UpdateAreaPatch.java', 'UpdateArchive.java', 'AndroidInstaller.java', 'UpdateStorage.java',
          'UpdateExport.java', 'UpdateDownloads.java', 'LocalPages.java', 'UpdateManifest.java', 'UpdatePackageSignature.java',
          'NativeLaunch.java', 'UpdateIdentity.java')
P = 'AgendaPersonal-Professor-'
# Na ordem em que entraram no aparelho. O último é a correção deste teste.
ARQUIVOS = ['AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes', 'AgendaPersonal-1.12.402-Evolucao-Por-Treino', P + 'Ficha-Busca-Rapida', P + 'Areas-Alunos-Rapidas',
            P + 'Foco-No-Treino', P + 'Diagnostico-Retorno', P + 'Volta-Sem-Repeticao', P + 'Video-Apagado-Libera', P + 'Diagnostico-App', P + 'Feedback-Sem-Pressa',
            'AgendaPersonal-Evolucao-Separa-Troca', 'AgendaPersonal-Evolucao-Seletor-Treino', P + 'Lembrete-Troca-Treino', P + 'Icones-Sem-Travar', P + 'Troca-Treino-Padrao',
            P + 'Dois-Temas', P + 'Troca-Treino-WhatsApp', P + 'Troca-Treino-Aviso', 'AgendaPersonal-Agenda-Horario-Ocupado-Pagamento']
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'HorarioOcupado.java'] = (AQUI / 'HorarioOcupado.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.HorarioOcupado',
                             *[str(RAIZ / (a + '-Para-Revisar.agenda.json')) for a in ARQUIVOS]]).returncode)
