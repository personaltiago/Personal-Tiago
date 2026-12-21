"""Instala a correção "Volta ao app sem repetição" (professor-volta-sem-repeticao) sobre a 1.12.394/500 (390 + A #341 + B #344 + C #346 +
diagnóstico #347) com o UpdateAreaPatch REAL do ZIP do app; confere numeração (1.12.395/501), ordens, reimportação recusada, desinstalação
e que o professor.html resultante é o mesmo testado no Chromium (../volta-sem-repeticao-chrome.cjs, que usa a referência do manifesto).
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py):
  python3 -I equipe/testes/navegador/volta-sem-repeticao/mecanismo/rodar.py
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
            'AgendaPersonal-Professor-Diagnostico-Retorno-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Volta-Sem-Repeticao-Para-Revisar.agenda.json']
# O professor.html que o teste do Chromium usa: referência do manifesto + esta correção, pelo aplicador do lib.cjs.
esperado = subprocess.run(['node', '-e', """
const L=require('./equipe/canonico/lib.cjs');const b=L.referenciaEfetiva(L.lerJson('equipe/canonico/manifesto.json'));
const p=L.aplicarCorrecao(b,L.lerJson('%s')).files['professor.html'];
process.stdout.write(require('crypto').createHash('sha256').update(p,'utf8').digest('hex'));""" % ARQUIVOS[5]],
    cwd=RAIZ, check=True, capture_output=True, text=True).stdout
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'VoltaSemRepeticao.java'] = (AQUI / 'VoltaSemRepeticao.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.VoltaSemRepeticao',
                             *[str(RAIZ / a) for a in ARQUIVOS], esperado]).returncode)
