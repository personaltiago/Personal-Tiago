#!/usr/bin/env python3
"""Testa o orquestrador com ADB fictício. Não executa APK nem acessa Firebase."""
import json, os, pathlib, subprocess, tempfile, unittest
RODAR = pathlib.Path(__file__).resolve().parents[1] / 'rodar.sh'
ADB = r"""#!/usr/bin/env python3
import os, sys, pathlib
a=sys.argv[1:]
with open(os.environ['CALLS'],'a') as f: f.write(' '.join(a)+'\n')
if 'USE_EXACT_ALARM' in a: print('Unknown operation string'); sys.exit(1)
if a[:1]==['install']: print('Success')
elif a[:3]==['shell','getprop','ro.build.version.release']: print('14')
elif a[:3]==['shell','am','instrument']:
    methods=a[a.index('class')+1].split(',')
    n=len(methods)
    if os.environ.get('FALHA')=='instrumentacao' and n==1 and 's05_' in methods[0]:
        print('INSTRUMENTATION_RESULT: shortMsg=Process crashed.')
    elif os.environ.get('FALHA')=='contagem' and n==10: print('OK (9 tests)')
    else: print('OK (%d test%s)'%(n,'s' if n!=1 else ''))
elif a[:1]==['pull']:
    if os.environ.get('FALHA')=='coleta': sys.exit(1)
    pathlib.Path(a[2],'s01-ficticio.json').write_text('{}')
elif a[:3]==['shell','appops','set'] and os.environ.get('FALHA')=='permissao' and a[-1]=='deny':
    sys.exit(1)
"""
class Rodar(unittest.TestCase):
    def executar(self,falha=''):
        with tempfile.TemporaryDirectory() as tmp:
            p=pathlib.Path(tmp); bin=p/'bin'; bin.mkdir(); out=p/'out'; out.mkdir()
            adb=bin/'adb'; adb.write_text(ADB); adb.chmod(0o755)
            app=p/'app.apk'; app.write_bytes(b'fake app'); test=p/'test.apk'; test.write_bytes(b'fake test')
            calls=p/'calls'
            env=dict(os.environ,PATH=str(bin)+os.pathsep+os.environ['PATH'],OUT=str(out),APP_APK=str(app),
                     TEST_APK=str(test),COMMIT='a'*40,REPETICAO='1',CALLS=str(calls),FALHA=falha)
            proc=subprocess.run(['bash',str(RODAR)],env=env,text=True,capture_output=True,timeout=30)
            return proc.returncode,calls.read_text().splitlines(),json.loads((out/'infra.json').read_text())
    def test_configuracao_antes_de_cada_grupo(self):
        code, calls, infra=self.executar()
        self.assertEqual(code,0)
        inst=[i for i,c in enumerate(calls) if 'am instrument' in c]
        self.assertEqual(len(inst),3)
        for i, mode in zip(inst,['allow','deny','allow']):
            self.assertIn('SCHEDULE_EXACT_ALARM '+mode,calls[i-1])
        self.assertNotIn('USE_EXACT_ALARM','\n'.join(calls))
        self.assertEqual(infra['instrumentacao'],'ok')
    def test_falhas_nao_escondem_outros_grupos(self):
        for fail in ['instrumentacao','contagem','coleta','permissao']:
            with self.subTest(fail=fail):
                code,calls,infra=self.executar(fail)
                self.assertNotEqual(code,0)
                self.assertIn('s07_notificacoesNegadas','\n'.join(calls))
                if fail!='coleta': self.assertNotEqual(infra['instrumentacao'],'ok')
                else: self.assertNotEqual(infra['coleta'],'ok')
if __name__=='__main__': unittest.main(verbosity=2)
