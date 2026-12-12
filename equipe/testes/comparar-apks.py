#!/usr/bin/env python3
"""Compara dois APKs do Agenda Personal entrada por entrada (criado em 10/12/2026 para a troca do ZIP por app-fonte/).

Uso:  python3 -I equipe/testes/comparar-apks.py A.apk B.apk --sdk "$ANDROID_HOME" [--relatorio saida.md]

Confere: identidade (pacote, versionCode, versionName, SDKs), permissões, AndroidManifest completo (activities, services,
receivers, providers, exported), lista de entradas, SHA-256 do conteúdo descompactado de cada entrada (DEX, bibliotecas nativas,
recursos, resources.arsc, assets: HTML, CSS, JS, imagens, áudios, fontes, configurações) e o certificado de cada APK.
Só aceita diferença nos arquivos de assinatura de META-INF (e na ordem/compressão das entradas, que não entra na comparação).
Sai com código 1 se houver qualquer outra diferença.
"""
import argparse, hashlib, os, re, subprocess, sys, zipfile
from pathlib import Path

ASSINATURA = ('META-INF/MANIFEST.MF',)  # e META-INF/*.SF|.RSA|.DSA|.EC


def eh_assinatura(nome):
    return nome in ASSINATURA or (nome.startswith('META-INF/') and nome.count('/') == 1 and nome.rsplit('.', 1)[-1].upper() in ('SF', 'RSA', 'DSA', 'EC'))


def ferramenta(sdk, nome):
    achados = sorted((Path(sdk) / 'build-tools').glob('*/' + nome))
    if not achados:
        raise SystemExit(nome + ' não encontrado em ' + sdk)
    return str(achados[-1])


def rodar(*args):
    return subprocess.run(args, capture_output=True, text=True, check=True).stdout


def categoria(nome):
    if nome.endswith('.dex'): return 'DEX'
    if nome.startswith('lib/'): return 'bibliotecas nativas'
    if nome == 'resources.arsc': return 'tabela de recursos'
    if nome == 'AndroidManifest.xml': return 'manifesto (binário)'
    if nome.startswith('res/'): return 'recursos Android'
    if nome.startswith('META-INF/'): return 'META-INF'
    ext = nome.rsplit('.', 1)[-1].lower() if '.' in nome.rsplit('/', 1)[-1] else ''
    grupos = {'html': 'HTML', 'htm': 'HTML', 'css': 'CSS', 'js': 'JavaScript', 'mjs': 'JavaScript', 'json': 'configurações/conteúdo (JSON)',
              'png': 'imagens', 'jpg': 'imagens', 'jpeg': 'imagens', 'webp': 'imagens', 'svg': 'imagens', 'gif': 'imagens',
              'wav': 'áudios', 'mp3': 'áudios', 'ogg': 'áudios', 'm4a': 'áudios', 'ttf': 'fontes', 'otf': 'fontes', 'woff': 'fontes',
              'woff2': 'fontes'}
    return grupos.get(ext, 'outros (assets/config)')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('a'); p.add_argument('b'); p.add_argument('--sdk', required=True); p.add_argument('--relatorio')
    o = p.parse_args()
    if not Path(o.a).is_file() or not Path(o.b).is_file():
        raise SystemExit('APK ausente ou não é arquivo regular.')
    if os.path.samefile(o.a, o.b):
        raise SystemExit('A e B são o mesmo arquivo: a comparação não prova nada.')
    aapt2, apksigner = ferramenta(o.sdk, 'aapt2'), ferramenta(o.sdk, 'apksigner')
    linhas, problemas = [], []

    def compara(rotulo, va, vb, detalhe=None):
        igual = va == vb
        linhas.append('| ' + rotulo + ' | ' + ('igual' if igual else '**DIFERENTE**') + ' | ' + (detalhe or '') + ' |')
        if not igual:
            problemas.append(rotulo)
        return igual

    badging = {k: rodar(aapt2, 'dump', 'badging', k) for k in (o.a, o.b)}
    def campo(txt, prefixo):
        if prefixo == 'minSdkVersion':
            return sorted(l.split(':', 1)[1] for l in txt.splitlines() if l.startswith(('minSdkVersion:', 'sdkVersion:')))
        if prefixo == 'targetSdkVersion':
            return sorted(l.split(':', 1)[1] for l in txt.splitlines() if l.startswith('targetSdkVersion:'))
        return sorted(l for l in txt.splitlines() if l.startswith(prefixo))
    ident_a = campo(badging[o.a], 'package:'); ident_b = campo(badging[o.b], 'package:')
    compara('Pacote, versionCode, versionName', ident_a, ident_b, ident_a[0][:150] if ident_a else '')
    def identidade_valida(linhas):
        return len(linhas) == 1 and all(re.search(r"(?:^|\s)" + campo + r"='[^']+'", linhas[0]) for campo in ('name', 'versionCode', 'versionName'))
    if not identidade_valida(ident_a) or not identidade_valida(ident_b):
        problemas.append('identidade do pacote ausente, vazia ou ambígua no badging')
    for pref, rot in (('minSdkVersion', 'minSdk'), ('targetSdkVersion', 'targetSdk'), ('uses-permission', 'Permissões'),
                      ('uses-feature', 'Recursos exigidos (uses-feature)'), ('application:', 'Aplicativo (rótulo/ícone)'),
                      ('native-code', 'Arquiteturas nativas')):
        va, vb = campo(badging[o.a], pref), campo(badging[o.b], pref)
        compara(rot, va, vb, str(len(va)) + ' linha(s)')
        if rot in ('minSdk', 'targetSdk') and (len(va) != 1 or len(vb) != 1 or not va[0].strip(" :'\"") or not vb[0].strip(" :'\"")):
            problemas.append(rot + ' ausente, vazio ou ambíguo no badging')
        if rot == 'Permissões' and not (va and vb):
            problemas.append(rot + ' vazio no badging (comparação sem conteúdo não pode aprovar)')
    compara('Badging completo (aapt2)', badging[o.a], badging[o.b])
    mani = {k: rodar(aapt2, 'dump', 'xmltree', k, '--file', 'AndroidManifest.xml') for k in (o.a, o.b)}
    for tag, rot in (('E: activity', 'Activities'), ('E: service', 'Services'), ('E: receiver', 'Receivers'), ('E: provider', 'Providers')):
        na, nb = mani[o.a].count(tag + ' '), mani[o.b].count(tag + ' ')
        compara(rot, na, nb, str(na) + ' no A, ' + str(nb) + ' no B')
    if not mani[o.a].strip() or not mani[o.b].strip():
        problemas.append('AndroidManifest vazio (aapt2 não leu o manifesto)')
    compara('AndroidManifest.xml completo (exported, permissões, serviços em segundo plano, armazenamento, atualização)',
            mani[o.a], mani[o.b], str(len(mani[o.a].splitlines())) + ' linhas')

    def entradas(apk):
        with zipfile.ZipFile(apk) as z:
            nomes = z.namelist()
            if len(nomes) != len(set(nomes)):
                raise SystemExit('Entradas duplicadas no APK: ' + Path(apk).name)
            if not {'AndroidManifest.xml', 'classes.dex'}.issubset(nomes):
                raise SystemExit('APK sem manifesto ou código DEX: ' + Path(apk).name)
            return {i.filename: hashlib.sha256(z.read(i)).hexdigest() for i in z.infolist()}
    ea, eb = entradas(o.a), entradas(o.b)
    so_a = sorted(n for n in set(ea) - set(eb) if not eh_assinatura(n))
    so_b = sorted(n for n in set(eb) - set(ea) if not eh_assinatura(n))
    compara('Entradas só no A (fora da assinatura)', so_a, [], ', '.join(so_a[:10]))
    compara('Entradas só no B (fora da assinatura)', so_b, [], ', '.join(so_b[:10]))
    por_cat = {}
    for n in sorted(set(ea) & set(eb)):
        if eh_assinatura(n):
            continue
        c = categoria(n); t = por_cat.setdefault(c, [0, []]); t[0] += 1
        if ea[n] != eb[n]:
            t[1].append(n)
    for c in sorted(por_cat):
        total, dif = por_cat[c]
        compara('SHA-256 de ' + c, dif, [], str(total) + ' entrada(s)' + ('; diferentes: ' + ', '.join(dif[:8]) if dif else ''))
    assin_a = sorted(n for n in ea if eh_assinatura(n)); assin_b = sorted(n for n in eb if eh_assinatura(n))
    linhas.append('| Arquivos de assinatura (META-INF), aceitos como diferença | ' + ('iguais' if [ea[n] for n in assin_a] == [eb.get(n) for n in assin_a] and assin_a == assin_b else 'diferentes') + ' | ' + ', '.join(assin_a) + ' |')
    certs = {k: [l for l in rodar(apksigner, 'verify', '--print-certs', '--verbose', k).splitlines() if 'certificate SHA-256' in l or 'Verified using' in l] for k in (o.a, o.b)}
    if any(not any('certificate SHA-256' in l for l in certs[k]) for k in (o.a, o.b)):
        problemas.append('certificado ausente na saída do apksigner')
    linhas.append('| Certificado/assinatura (conferência separada) | ' + ('mesmo certificado de teste' if certs[o.a] == certs[o.b] else 'diferente') + ' | ' + '; '.join(certs[o.a])[:200] + ' |')
    ta, tb = Path(o.a).stat().st_size, Path(o.b).stat().st_size
    linhas.append('| Tamanho do arquivo APK | ' + ('igual' if ta == tb else 'diferente (aceito: compressão/empacotamento)') + ' | ' + str(ta) + ' x ' + str(tb) + ' bytes |')
    linhas.append('| Número de entradas | ' + ('igual' if len(ea) == len(eb) else 'diferente') + ' | ' + str(len(ea)) + ' x ' + str(len(eb)) + ' |')

    texto = ['## Comparação de APKs: A (ZIP original) x B (montado de app-fonte/)', '',
             'A: `' + Path(o.a).name + '` SHA-256 `' + hashlib.sha256(Path(o.a).read_bytes()).hexdigest() + '`',
             'B: `' + Path(o.b).name + '` SHA-256 `' + hashlib.sha256(Path(o.b).read_bytes()).hexdigest() + '`', '',
             '| Verificação | Resultado | Detalhe |', '|---|---|---|'] + linhas + ['',
             ('**RESULTADO: EQUIVALENTES.** Nenhuma diferença fora dos arquivos de assinatura.' if not problemas
              else '**RESULTADO: DIFERENTES** em: ' + '; '.join(problemas))]
    saida = '\n'.join(texto) + '\n'
    print(saida)
    if o.relatorio:
        Path(o.relatorio).write_text(saida, encoding='utf-8')
    sys.exit(1 if problemas else 0)


if __name__ == '__main__':
    main()
