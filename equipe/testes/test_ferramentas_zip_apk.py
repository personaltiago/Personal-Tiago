#!/usr/bin/env python3
"""Fixtures isoladas; não usa chave oficial nem dados reais."""
import contextlib, importlib.util, io, os, stat, subprocess, sys, tempfile, unittest, warnings, zipfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

mont = load('mont', 'tools/montar-zip-android.py')
comp = load('comp', 'equipe/testes/comparar-apks.py')
BASE = mont.PROJETO + '/'
REQUIRED = [BASE + p for p in mont.OBRIGATORIOS]

class Montagem(unittest.TestCase):
    def test_nomes(self):
        for p in ['res/xml/backup_rules.xml', 'arquivo-com-crlf.txt', 'res/drawable/test.png']:
            mont.validar_nomes(REQUIRED + [BASE+p])
        for p in ['../fora', 'a//b', 'a/./b', 'a\\b', 'debug.jks', 'alunos-backup.json',
                  'backup.zip', 'a/.gradle/x', 'tmp.log', 'local.properties']:
            with self.subTest(path=p), self.assertRaises(SystemExit):
                mont.validar_nomes(REQUIRED + [BASE+p])
        for names in [REQUIRED[:-1], REQUIRED+['fora/file'], REQUIRED+[REQUIRED[0]],
                      REQUIRED+[REQUIRED[0].upper()]]:
            with self.assertRaises(SystemExit):
                mont.validar_nomes(names)
    def test_zip_invalido(self):
        with tempfile.TemporaryDirectory() as d:
            for mode in ['duplicado','link','fora','colisao','backup']:
                with self.subTest(mode=mode), warnings.catch_warnings():
                    warnings.simplefilter('ignore')
                    p = Path(d)/'a.zip'
                    with zipfile.ZipFile(p,'w') as z:
                        for n in REQUIRED: z.writestr(n,b'fixture')
                        if mode=='duplicado': z.writestr(REQUIRED[0],b'outro')
                        if mode=='fora': z.writestr('../fora',b'x')
                        if mode=='colisao': z.writestr(REQUIRED[0]+'/filho',b'x')
                        if mode=='backup': z.writestr(BASE+'alunos-backup.json',b'x')
                        if mode=='link':
                            i=zipfile.ZipInfo(BASE+'link')
                            i.create_system=3; i.external_attr=(stat.S_IFLNK|0o777)<<16
                            z.writestr(i,b'fora')
                    with zipfile.ZipFile(p) as z, self.assertRaises(SystemExit):
                        mont.validar_entradas_zip(z)
    def test_clone_deterministico_e_importacao_rejeitada(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); pasta=root/'app-fonte'; zp=root/'fixture.zip'
            def git(*args): return subprocess.run(['git',*args],cwd=root,check=True,capture_output=True)
            git('init','-q')
            git('config','user.email','fixture@example.invalid')
            git('config','user.name','Fixture')
            for n in REQUIRED+[BASE+'res/xml/backup_rules.xml',BASE+'crlf.txt',BASE+'bin.png']:
                p=pasta/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b'a\r\nb\r\n' if n.endswith('.txt') else b'\x00\xff')
            git('add','app-fonte');git('commit','-qm','fixture')
            (pasta/BASE/'nao-rastreado.txt').write_text('fixture')
            with patch.multiple(mont,RAIZ=root,PASTA=pasta,ZIP=zp):
                mont.montar(); a=zp.read_bytes();mont.montar();self.assertEqual(a,zp.read_bytes())
                with zipfile.ZipFile(zp) as z:
                    self.assertNotIn(BASE+'nao-rastreado.txt',z.namelist())
                    self.assertEqual(z.read(BASE+'crlf.txt'),b'a\r\nb\r\n')
                    self.assertEqual(z.read(BASE+'bin.png'),b'\x00\xff')
                mont.conferir(zp)
                bad=root/'bad.zip'
                with zipfile.ZipFile(bad,'w') as z: z.writestr(BASE+'settings.gradle',b'x')
                with self.assertRaises(SystemExit): mont.importar(bad)
                self.assertTrue((pasta/REQUIRED[-1]).exists())
                git('add','fixture.zip')
                with self.assertRaises(SystemExit): mont.montar()

BADGING = "package: name='fixture' versionCode='1' versionName='1'\nminSdkVersion:'23'\ntargetSdkVersion:'34'\nuses-permission: name='fixture.permission'\n"
MANIFEST = "E: manifest\n E: activity fixture\n"
CERT = "Signer #1 certificate SHA-256 digest: fixture\nVerified using v2: true"
FILES = {'AndroidManifest.xml':b'manifest','classes.dex':b'dex','lib/a.so':b'lib',
         'resources.arsc':b'res','res/a.png':b'pic','assets/index.html':b'html','META-INF/CERT.SF':b'sig'}

class Comparador(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.a=Path(self.tmp.name)/'A.apk';self.b=Path(self.tmp.name)/'B.apk'
        self.make(self.a,FILES);self.make(self.b,FILES)
    def make(self,p,files):
        with zipfile.ZipFile(p,'w') as z:
            for name,value in files.items():z.writestr(name,value)
    def run_comp(self,bad_a=BADGING,bad_b=BADGING,man_a=MANIFEST,man_b=MANIFEST,cert=CERT):
        def fake(*args):
            is_a=str(self.a) in args
            if 'badging' in args:return bad_a if is_a else bad_b
            if 'xmltree' in args:return man_a if is_a else man_b
            return cert
        with patch.object(comp,'ferramenta',side_effect=lambda s,n:n),patch.object(comp,'rodar',side_effect=fake),patch.object(sys,'argv',['comparar',str(self.a),str(self.b),'--sdk','fixture']),contextlib.redirect_stdout(io.StringIO()):
            try:comp.main()
            except SystemExit as e:return e.code
        return 0
    def test_equivalencia_e_assinatura(self):
        self.assertEqual(self.run_comp(),0)
        self.make(self.b,{**FILES,'META-INF/CERT.SF':b'outro'})
        self.assertEqual(self.run_comp(),0)
        self.assertEqual(self.run_comp(bad_a=BADGING.replace('minSdkVersion','sdkVersion'),bad_b=BADGING.replace('minSdkVersion','sdkVersion')),0)
    def test_diferencas_de_conteudo(self):
        for name in FILES:
            if name.startswith('META-INF'):continue
            with self.subTest(name=name):
                self.make(self.b,{**FILES,name:b'diferente'})
                self.assertEqual(self.run_comp(),1)
        self.make(self.b,{**FILES,'assets/novo.js':b'x'});self.assertEqual(self.run_comp(),1)
        self.make(self.b,{k:v for k,v in FILES.items() if k!='assets/index.html'});self.assertEqual(self.run_comp(),1)
    def test_metadados(self):
        for a,b in [(BADGING.replace("fixture' versionCode","outro' versionCode"),BADGING),
                    (BADGING.replace("minSdkVersion:'23'","minSdkVersion:'24'"),BADGING),
                    (BADGING.replace("targetSdkVersion:'34'","targetSdkVersion:'35'"),BADGING),
                    (BADGING.replace("fixture.permission","outra.permission"),BADGING),
                    (BADGING.replace("minSdkVersion:'23'\n",""),)*2,
                    (BADGING.replace("targetSdkVersion:'34'", "targetSdkVersion:''"),)*2,
                    (BADGING.replace("versionName='1'", "versionName=''"),)*2,
                    ('','')]:
            with self.subTest(a=a,b=b):self.assertEqual(self.run_comp(bad_a=a,bad_b=b),1)
        self.assertEqual(self.run_comp(man_b=MANIFEST+' E: service fixture\n'),1)
        self.assertEqual(self.run_comp(man_a='',man_b=''),1)
        self.assertEqual(self.run_comp(cert=''),1)
    def test_arquivo_invalido_mesmo_ausente_duplicado(self):
        self.b.unlink()
        self.assertNotEqual(self.run_comp(),0)
        os.link(self.a,self.b);self.assertNotEqual(self.run_comp(),0);self.b.unlink()
        self.b.write_bytes(b'nao zip')
        with self.assertRaises(zipfile.BadZipFile):self.run_comp()
        self.make(self.b,FILES)
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            with zipfile.ZipFile(self.b,'a') as z:z.writestr('classes.dex',b'duplicado')
        self.assertNotEqual(self.run_comp(),0)

if __name__=='__main__':unittest.main()
