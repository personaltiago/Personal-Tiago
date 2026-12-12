#!/usr/bin/env python3
"""Projeto Android guardado descompactado em app-fonte/ (desde 10/12/2026).

Antes, o projeto ficava só no ZIP da raiz e cada mudança subia um ZIP inteiro novo (~6 MiB no histórico do git a cada envio).
Agora o projeto fica em app-fonte/ e o git guarda só a diferença de cada arquivo. O ZIP que os workflows e os testes usam
(AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip, com o mesmo nome e o mesmo conteúdo) é montado a partir da pasta.

Uso (da raiz do repositório):
  python3 -I tools/montar-zip-android.py                 monta o ZIP na raiz (rode antes dos testes locais; os workflows já rodam)
  python3 -I tools/montar-zip-android.py --conferir Z    confere se o ZIP Z tem exatamente os arquivos e bytes da pasta
  python3 -I tools/montar-zip-android.py --importar Z    troca o conteúdo de app-fonte/ pelo do ZIP Z (para quem recebeu um
                                                         projeto novo em ZIP; depois: git add app-fonte e confira com git diff --cached --stat)
"""
import argparse, os, shutil, stat, subprocess, sys, tempfile, zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PASTA = RAIZ / 'app-fonte'
ZIP = RAIZ / 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip'
DATA = (1980, 1, 1, 0, 0, 0)  # data fixa: o mesmo conteúdo gera sempre o mesmo ZIP
PROJETO = 'AgendaPersonal_AndroidStudio'  # única pasta de topo aceita (é a do ZIP original)
# Arquivos sem os quais build, assinatura ou testes quebram: a montagem falha se faltar algum.
OBRIGATORIOS = ['settings.gradle', 'build.gradle', 'gradle.properties', 'app/build.gradle', 'app/src/main/AndroidManifest.xml',
                'app/src/main/java/com/tiagolima/agendapersonal/UpdateAreaPatch.java', 'release.json',
                'web/native-release.agenda.json', 'tools/sign_update.cjs', 'tools/SignAgendaUpdate.java']
# Nunca entram no ZIP: chaves e segredos, caches e saídas de compilação, temporários, planilhas/bancos/backups (dados de alunos).
import re
PROIBIDO = re.compile(r'(?i)(\.(jks|keystore|p12|pfx|pem|key|pyc|pyo|class|apk|aab|tmp|temp|swp|log|db|sqlite|csv|xlsx?|bak|orig|rej)$'
                      r'|(^|/)(\.env[^/]*|local\.properties|google-services\.json|\.ds_store|thumbs\.db|desktop\.ini)$'
                      r'|(^|/)(__pycache__|\.gradle|build|\.idea|\.vscode|node_modules|\.cxx|captures)/'
                      r'|~$|(^|/)[^/]*backup[^/]*\.(json|zip|csv|xlsx?|db|sqlite|txt|agenda)$)')


def validar_nomes(rels):
    """Recusa caminho inválido, duplicado (inclusive só por maiúsculas), fora de PROJETO/, proibido, ou falta de obrigatório."""
    rels = list(rels)
    erros, vistos = [], {}
    for rel in rels:
        partes = rel.split('/')
        if rel.startswith('/') or '\\' in rel or any(p in ('', '.', '..') for p in partes) or any(ord(c) < 32 for c in rel):
            erros.append('caminho inválido: ' + repr(rel))
        elif partes[0] != PROJETO or len(partes) < 2:
            erros.append('fora de ' + PROJETO + '/: ' + rel)
        if PROIBIDO.search(rel):
            erros.append('arquivo proibido no projeto (segredo, cache, saída de compilação, temporário ou dados): ' + rel)
        chave = rel.casefold()
        if chave in vistos:
            erros.append('caminho duplicado (difere só em maiúsculas): ' + vistos[chave] + ' / ' + rel)
        vistos[chave] = rel
    presentes = set(rels)
    erros += ['arquivo obrigatório ausente: ' + PROJETO + '/' + o for o in OBRIGATORIOS if PROJETO + '/' + o not in presentes]
    for e in erros[:50]:
        print('ERRO ' + e, file=sys.stderr)
    if erros:
        raise SystemExit(str(len(erros)) + ' problema(s) em app-fonte/; nada foi montado.')


def conteudo_pasta():
    """{nome no ZIP: bytes} dos arquivos de app-fonte/ RASTREADOS PELO GIT (git ls-files) e {nomes de pastas}. Arquivo que só
    existe no disco (gerado por teste, cache, rascunho) não entra. O conteúdo é lido do disco: no CI (checkout limpo) é exatamente o
    do commit; numa cópia local com alterações ainda não commitadas, essas alterações entram, e a montagem avisa quais são."""
    saida = subprocess.run(['git', 'ls-files', '-z', '--', PASTA.name], cwd=RAIZ, capture_output=True, check=True).stdout
    nomes = [n for n in saida.decode('utf-8').split('\0') if n]
    if not nomes:
        raise SystemExit('Nenhum arquivo de app-fonte/ está no git. Depois de --importar, rode: git add app-fonte')
    validar_nomes([str(Path(n).relative_to(PASTA.name).as_posix()) for n in nomes])
    alterados = subprocess.run(['git', 'diff', '--name-only', 'HEAD', '--', PASTA.name], cwd=RAIZ, capture_output=True, text=True).stdout.split()
    if alterados:
        print('AVISO: ' + str(len(alterados)) + ' arquivo(s) de app-fonte/ com alteração ainda não commitada entram neste ZIP: ' +
              ', '.join(alterados[:5]) + (' ...' if len(alterados) > 5 else ''), file=sys.stderr)
    arquivos, pastas = {}, set()
    for nome in nomes:
        caminho = RAIZ / nome
        if caminho.is_symlink() or any(p.is_symlink() for p in caminho.parents if p != RAIZ and RAIZ in p.parents):
            raise SystemExit('Link simbólico não é aceito em app-fonte/: ' + nome)
        if not caminho.is_file():
            raise SystemExit('Arquivo do git ausente no disco (apagado sem git rm?): ' + nome)
        rel = Path(nome).relative_to(PASTA.name)
        arquivos[rel.as_posix()] = caminho.read_bytes()
        for pai in list(rel.parents)[:-1]:
            pastas.add(pai.as_posix() + '/')
    return arquivos, pastas


def validar_entradas_zip(z):
    """Valida antes de ler/extrair; não permite nomes ambíguos ou links."""
    nomes, arquivos, diretorios = {}, [], set()
    for item in z.infolist():
        nome = item.filename.rstrip('/') if item.is_dir() else item.filename
        partes = nome.split('/')
        if (not nome or partes[0] != PROJETO or '\\' in nome or
                any(p in ('', '.', '..') or ':' in p for p in partes) or
                any(ord(c) < 32 for c in nome) or
                stat.S_ISLNK(item.external_attr >> 16)):
            raise SystemExit('Caminho inválido no ZIP: ' + repr(item.filename))
        chave = nome.casefold()
        if chave in nomes:
            raise SystemExit('Entrada duplicada no ZIP: ' + repr(item.filename))
        nomes[chave] = nome
        if item.is_dir():
            diretorios.add(chave)
        else:
            arquivos.append(nome)
    validar_nomes(arquivos)
    files = {n.casefold() for n in arquivos}
    for nome in nomes.values():
        for pai in Path(nome).parents:
            if pai.as_posix().casefold() in files:
                raise SystemExit('Arquivo usado como pasta no ZIP: ' + repr(nome))


def conteudo_zip(zip_path):
    arquivos, pastas = {}, set()
    with zipfile.ZipFile(zip_path) as z:
        validar_entradas_zip(z)
        for item in z.infolist():
            if item.is_dir():
                pastas.add(item.filename)
            else:
                arquivos[item.filename] = z.read(item)
    return arquivos, pastas


def montar():
    rastreado = subprocess.run(['git', 'ls-files', '--error-unmatch', ZIP.name], cwd=RAIZ, capture_output=True).returncode == 0
    if rastreado:
        raise SystemExit('O ZIP ' + ZIP.name + ' foi enviado de novo para a raiz do repositório. O projeto Android agora fica em '
                         'app-fonte/: rode "python3 -I tools/montar-zip-android.py --importar ' + ZIP.name + '", depois '
                         '"git add app-fonte", confira com "git diff --cached --stat", apague o ZIP da raiz (git rm) e envie tudo junto.')
    arquivos, pastas = conteudo_pasta()
    temp = ZIP.with_suffix('.zip.tmp')
    with zipfile.ZipFile(temp, 'w') as z:
        for nome in sorted(pastas | set(arquivos)):
            info = zipfile.ZipInfo(nome, DATA)
            info.create_system = 3
            if nome in arquivos:
                info.external_attr = (stat.S_IFREG | 0o644) << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, arquivos[nome], compresslevel=9)
            else:
                info.external_attr = ((stat.S_IFDIR | 0o755) << 16) | 0x10
                z.writestr(info, b'')
    os.replace(temp, ZIP)
    import hashlib
    print('Montado ' + ZIP.name + ': ' + str(len(arquivos)) + ' arquivos, ' + str(len(pastas)) + ' pastas, SHA-256 ' +
          hashlib.sha256(ZIP.read_bytes()).hexdigest())


def conferir(zip_path):
    pa, pp = conteudo_pasta()
    za, zp = conteudo_zip(zip_path)
    erros = [n + ': só na pasta' for n in sorted(set(pa) - set(za))] + [n + ': só no ZIP' for n in sorted(set(za) - set(pa))]
    erros += [n + ': conteúdo diferente' for n in sorted(set(pa) & set(za)) if pa[n] != za[n]]
    erros += [n + ': pasta diferente' for n in sorted(pp ^ zp)]
    for e in erros[:50]:
        print('DIFERENÇA ' + e)
    if erros:
        raise SystemExit(str(len(erros)) + ' diferença(s) entre ' + str(zip_path) + ' e app-fonte/')
    print('IGUAL: ' + str(zip_path) + ' tem exatamente os ' + str(len(pa)) + ' arquivos (mesmos bytes) e as ' + str(len(pp)) + ' pastas de app-fonte/')


def importar(zip_path):
    zip_path = Path(zip_path).resolve()
    novo = Path(tempfile.mkdtemp(prefix='app-fonte-', dir=RAIZ))
    try:
        with zipfile.ZipFile(zip_path) as z:
            validar_entradas_zip(z)
            for item in z.infolist():
                destino = (novo / item.filename).resolve()
                if not destino.is_relative_to(novo.resolve()) or stat.S_ISLNK(item.external_attr >> 16):
                    raise SystemExit('Caminho inválido no ZIP: ' + item.filename)
            z.extractall(novo)
        if len(list(novo.rglob('settings.gradle'))) != 1:
            raise SystemExit('O ZIP precisa conter um único projeto Android (um settings.gradle).')
        # Só troca a pasta após validar e extrair. Mantém a anterior até a troca concluir.
        anterior = Path(tempfile.mkdtemp(prefix='app-fonte-anterior-', dir=RAIZ))
        anterior.rmdir()
        tinha = PASTA.exists() or PASTA.is_symlink()
        if tinha:
            if PASTA.is_symlink():
                raise SystemExit('app-fonte/ não pode ser link simbólico.')
            PASTA.rename(anterior)
        try:
            novo.rename(PASTA)
        except BaseException:
            if tinha:
                anterior.rename(PASTA)
            raise
        if tinha:
            shutil.rmtree(anterior)
    finally:
        shutil.rmtree(novo, ignore_errors=True)
    print('app-fonte/ agora tem o conteúdo de ' + zip_path.name + '. Agora: git add app-fonte e confira com: git diff --cached --stat app-fonte')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = p.add_mutually_exclusive_group()
    g.add_argument('--conferir', metavar='ZIP')
    g.add_argument('--importar', metavar='ZIP')
    a = p.parse_args()
    if a.conferir: conferir(a.conferir)
    elif a.importar: importar(a.importar)
    else: montar()
