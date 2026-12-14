#!/usr/bin/env python3
"""Testa o orquestrador simulacao/rodar.sh com um ADB fictício (ideia do PR #232, adaptada ao rodar.sh de um cenário por instrumentação).
Não executa APK, não acessa Firebase nem a rede. Rodar:  python3 -I simulacao/testes/test_rodar.py
"""
import json, os, pathlib, re, subprocess, tempfile, unittest

RODAR = pathlib.Path(__file__).resolve().parents[1] / 'rodar.sh'
ADB = r"""#!/usr/bin/env python3
import os, sys, pathlib
a = sys.argv[1:]
with open(os.environ['CALLS'], 'a') as f: f.write(' '.join(a) + '\n')
falha = os.environ.get('FALHA', '')
if a[:1] == ['install']: print('Success')
elif a[:3] == ['shell', 'getprop', 'ro.build.version.release']: print('14')
elif a[:3] == ['shell', 'am', 'instrument']:
    alvo = a[a.index('class') + 1] if 'class' in a else ''
    if falha == 'instrumentacao' and alvo.endswith('#s09_alteracaoDoTempoParaAntes'):
        print('INSTRUMENTATION_RESULT: shortMsg=Process crashed.')
    elif falha == 'testes' and alvo.endswith('#s10_outroDescansoDepois'):
        print('FAILURES!!!')
    else:
        print('OK (1 test)')
elif a[:1] == ['pull']:
    if falha == 'coleta': sys.exit(1)
    pathlib.Path(a[2], 's01-ficticio.json').write_text('{}')
"""


class Rodar(unittest.TestCase):
    def executar(self, falha=''):
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp); bin_ = p / 'bin'; bin_.mkdir(); out = p / 'out'; out.mkdir()
            adb = bin_ / 'adb'; adb.write_text(ADB); adb.chmod(0o755)
            app = p / 'app.apk'; app.write_bytes(b'fake app'); teste = p / 'test.apk'; teste.write_bytes(b'fake test')
            calls = p / 'calls'
            env = dict(os.environ, PATH=str(bin_) + os.pathsep + os.environ['PATH'], OUT=str(out), APP_APK=str(app),
                       TEST_APK=str(teste), COMMIT='a' * 40, REPETICAO='1', CALLS=str(calls), FALHA=falha, PAUSA_S='0')
            proc = subprocess.run(['bash', str(RODAR)], env=env, text=True, capture_output=True, timeout=60)
            infra = json.loads((out / 'infra.json').read_text())
            return proc.returncode, calls.read_text().splitlines(), infra

    def test_um_cenario_por_instrumentacao_com_permissoes_antes(self):
        codigo, calls, infra = self.executar()
        self.assertEqual(codigo, 0)
        instr = [i for i, c in enumerate(calls) if 'am instrument' in c]
        self.assertEqual(len(instr), 23, 'um cenário por chamada de instrumentação')
        metodos = [re.search(r'#(\w+)', calls[i]).group(1) for i in instr]
        self.assertEqual(len(set(metodos)), 23, 'sem cenário repetido')
        for i in instr:
            metodo = re.search(r'#(\w+)', calls[i]).group(1)
            bloco = '\n'.join(calls[max(0, i - 6):i])
            exato = 'deny' if metodo in ('s05_alarmesExatosNegados', 's26_reagendamentoComAlarmesExatosNegados') else 'allow'
            notif = 'revoke' if metodo in ('s07_notificacoesNegadas', 's27_reagendamentoComNotificacoesNegadas') else 'grant'
            self.assertIn('SCHEDULE_EXACT_ALARM ' + exato, bloco, metodo)
            self.assertIn('pm %s ' % notif, bloco, metodo)
        self.assertEqual(infra['instrumentacao'], 'ok')

    def test_falha_de_um_cenario_nao_esconde_os_outros(self):
        for falha in ('instrumentacao', 'testes'):
            with self.subTest(falha=falha):
                codigo, calls, infra = self.executar(falha)
                self.assertNotEqual(codigo, 0)
                self.assertNotEqual(infra['instrumentacao'], 'ok')
                self.assertIn('s27_reagendamentoComNotificacoesNegadas', '\n'.join(calls), 'o último cenário ainda rodou')

    def test_coleta_com_falha_reprova(self):
        codigo, _, infra = self.executar('coleta')
        self.assertNotEqual(codigo, 0)
        self.assertNotEqual(infra['coleta'], 'ok')


if __name__ == '__main__':
    unittest.main(verbosity=2)
