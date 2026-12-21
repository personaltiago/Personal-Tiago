"""Instala as três correções por área do professor (ficha mais rápida, #341; áreas dos alunos, #344; foco no treino presencial) sobre a
1.12.390/496 com o UpdateAreaPatch REAL do ZIP do app, nas seis ordens; confere numeração (1.12.393/499 sobre a 1.12.392 do Xiaomi),
reimportação recusada e a desinstalação de cada uma, e que o professor.html resultante é o mesmo testado no Chromium
(equipe/testes/desempenho-treino/foco-no-treino.cjs). Usa os mesmos stubs do teste oficial (tests/verify_native_updates.py), como o
mecanismo-real.py. Sem rede, sem aparelho.
Uso (da raiz, depois de python3 -I tools/montar-zip-android.py):
  python3 -I equipe/testes/desempenho-treino/tres-correcoes/rodar.py
"""
import hashlib, runpy, subprocess, sys, tempfile, zipfile
from pathlib import Path
AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[3]
PACOTE = 'com/tiagolima/agendapersonal/'
FONTES = ('UpdateManager.java', 'UpdateAreaPatch.java', 'UpdateArchive.java', 'AndroidInstaller.java', 'UpdateStorage.java',
          'UpdateExport.java', 'UpdateDownloads.java', 'LocalPages.java', 'UpdateManifest.java', 'UpdatePackageSignature.java',
          'NativeLaunch.java', 'UpdateIdentity.java')
ARQUIVOS = ['AgendaPersonal-1.12.390-Historico-Cinco-Instalacoes-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Ficha-Busca-Rapida-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Areas-Alunos-Rapidas-Para-Revisar.agenda.json',
            'AgendaPersonal-Professor-Foco-No-Treino-Para-Revisar.agenda.json']
# O professor.html que o teste do Chromium usa (390 + #341 + #344 + C, montado pelos correcao-*.cjs).
esperado = subprocess.run(['node', '-e', """
const A=require('./equipe/testes/desempenho-treino/correcao-a.cjs'),B=require('./equipe/testes/desempenho-treino/correcao-b.cjs'),
C=require('./equipe/testes/desempenho-treino/correcao-c.cjs'),fs=require('fs'),P='%s';
const p=JSON.parse(fs.readFileSync(P,'utf8')).files['professor.html'],a=A.aplicar(p,A.montar(P)),b=B.aplicar(a,B.montar(P,a));
process.stdout.write(require('crypto').createHash('sha256').update(C.aplicar(b,C.montar(P,b)),'utf8').digest('hex'));""" % ARQUIVOS[0]],
    cwd=RAIZ, check=True, capture_output=True, text=True).stdout
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    with zipfile.ZipFile(RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip') as z:
        z.extractall(t / 'p')
    projeto = [p.parent for p in (t / 'p').rglob('settings.gradle')][0]
    stubs = dict(runpy.run_path(str(projeto / 'tests' / 'verify_native_updates.py'))['STUBS'])
    stubs.pop(PACOTE + 'NativeUpdateHarness.java')
    stubs[PACOTE + 'TresCorrecoes.java'] = (AQUI / 'TresCorrecoes.java').read_text(encoding='utf-8')
    fontes = [str(projeto / 'app/src/main/java' / PACOTE / n) for n in FONTES]
    for n, txt in stubs.items():
        alvo = t / 's' / n
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(txt, encoding='utf-8')
        fontes.append(str(alvo))
    subprocess.run(['javac', '-nowarn', '-encoding', 'UTF-8', '-d', str(t / 'c')] + fontes, check=True)
    sys.exit(subprocess.run(['java', '-cp', str(t / 'c'), 'com.tiagolima.agendapersonal.TresCorrecoes',
                             *[str(RAIZ / a) for a in ARQUIVOS], esperado]).returncode)
