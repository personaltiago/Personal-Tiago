#!/usr/bin/env python3
"""Testes do avaliador da simulação (ordem do Tiago de 10/12, item 6.5): falhas controladas SÓ em resultados fabricados.
Nada aqui toca no app. Rodar:  python3 -I simulacao/testes/test_avaliar.py
"""
import copy, json, subprocess, sys, tempfile, unittest
from pathlib import Path

AQUI = Path(__file__).resolve().parent
AVALIAR = AQUI.parent / 'avaliar.py'
COMMIT = 'a' * 40
T0 = 1_700_000_000_000


def rel(cid, descansos, eventos=(), **extra):
    """Relatório como o LockScreenRestSimulation.java grava."""
    ev = [{'t': d['t'], 'tipo': 'iniciar', 'detalhe': ''} for d in descansos] + list(eventos)
    r = {'cenario': cid, 'commit': COMMIT, 'repeticao': '1', 'completo': True, 'webViewEncontrado': True,
         'descansos': descansos, 'eventos': sorted(ev, key=lambda e: e['t'])}
    r.update(extra)
    return r


def descanso(t, s=20):
    return {'t': t, 'fim': t + s * 1000, 'segundos': s, 'resposta': '"true"'}


def disparo(t):
    return {'t': t, 'tipo': 'notificacao+', 'detalhe': '174405|null'}


def toque(t):
    return {'t': t + 50, 'tipo': 'registro', 'detalhe': '%d|Toque do descanso iniciado pela Agenda Personal.' % t}


def marca(nome, t, detalhe=''):
    return {'t': t, 'tipo': 'marca:' + nome, 'detalhe': detalhe}


def ok_exato(cid, atraso_disparo=600, atraso_toque=1500, s=20):
    d = descanso(T0, s)
    return rel(cid, [d], [disparo(d['fim'] + atraso_disparo), toque(d['fim'] + atraso_toque)])


def plano(trigger, aluno='s'):
    return json.dumps({'kind': 'workout-rest', 'triggerAtMillis': trigger, 'studentId': aluno})


def reagendamento_bom():
    """Relatórios que o harness grava nos cenários de reagendamento quando o app se comporta como deve."""
    r = {}

    def fim_ok(d, extra=0):
        return [disparo(d['fim'] + 500 + extra), toque(d['fim'] + 1200 + extra)]
    d1, d2 = descanso(T0, 15), descanso(T0 + 4000, 40)
    r['s14-aumento-do-prazo'] = rel('s14-aumento-do-prazo', [d1, d2], [marca('planoFinal', T0 + 4100, plano(d2['fim']))] + fim_ok(d2))
    d1, d2 = descanso(T0, 40), descanso(T0 + 4000, 15)
    r['s15-reducao-do-prazo'] = rel('s15-reducao-do-prazo', [d1, d2], [marca('planoFinal', T0 + 4100, plano(d2['fim'])),
                                    marca('fimAntigo', T0 + 4101, str(d1['fim']))] + fim_ok(d2))
    d1, d2 = descanso(T0, 20), descanso(T0 + 5000, 35)
    r['s16-novo-descanso-outro-aluno'] = rel('s16-novo-descanso-outro-aluno', [d1, d2],
                                             [marca('planoFinal', T0 + 5100, plano(d2['fim'], 's2'))] + fim_ok(d2))
    d = descanso(T0, 25)
    r['s17-solicitacao-identica'] = rel('s17-solicitacao-identica', [d], [
        marca('repeticaoIdentica', T0 + 5000, '"true"'), marca('planoDepoisDaRepeticao', T0 + 5010, plano(d['fim'])),
        marca('repeticaoIdentica', T0 + 10000, '"true"'), marca('planoDepoisDaRepeticao', T0 + 10010, plano(d['fim']))] + fim_ok(d))
    ds = [descanso(T0, 50), descanso(T0 + 3000, 30), descanso(T0 + 6000, 20), descanso(T0 + 9000, 35)]
    r['s18-alteracoes-sucessivas'] = rel('s18-alteracoes-sucessivas', ds, [marca('planoFinal', T0 + 9100, plano(ds[-1]['fim'])),
                                         marca('fimMaisTardio', T0 + 9101, str(T0 + 50_000))] + fim_ok(ds[-1]))
    d1, d2 = descanso(T0, 15), descanso(T0 + 7000, 30)
    r['s19-cancelamento-e-novo'] = rel('s19-cancelamento-e-novo', [d1, d2], [marca('cancelar', T0 + 4000, '"true"'),
                                       marca('planoFinal', T0 + 7100, plano(d2['fim']))] + fim_ok(d2))
    d = descanso(T0, 30)
    r['s20-solicitacao-invalida'] = rel('s20-solicitacao-invalida', [d], [
        marca('invalida1', T0 + 5000, '"false"'), marca('planoDepois-invalida1', T0 + 5010, plano(d['fim'])),
        marca('invalida2', T0 + 8000, '"false"'), marca('planoDepois-invalida2', T0 + 8010, plano(d['fim']))] + fim_ok(d))
    d1, d2 = descanso(T0, 40), descanso(T0 + 4000, 20)
    base = [marca('planoFinal', T0 + 4100, plano(d2['fim'])), marca('fimAntigo', T0 + 4101, str(d1['fim']))]
    r['s21-reagenda-tela-bloqueada'] = rel('s21-reagenda-tela-bloqueada', [d1, d2], base + fim_ok(d2))
    r['s22-reagenda-segundo-plano'] = rel('s22-reagenda-segundo-plano', [d1, d2], base + [
        marca('planoDepoisDeReabrir', T0 + 12500, plano(d2['fim']))] + fim_ok(d2))
    d1, d2 = descanso(T0, 70), descanso(T0 + 4000, 20)
    r['s26-reagenda-exatos-negados'] = rel('s26-reagenda-exatos-negados', [d1, d2], [marca('planoFinal', T0 + 4100, plano(d2['fim'])),
                                           marca('fimAntigo', T0 + 4101, str(d1['fim'])), disparo(d2['fim'] + 9000), toque(d2['fim'] + 10000)])
    d1, d2 = descanso(T0, 40), descanso(T0 + 4000, 20)
    r['s27-reagenda-notificacoes-negadas'] = rel('s27-reagenda-notificacoes-negadas', [d1, d2], [
        marca('planoFinal', T0 + 4100, plano(d2['fim'])), marca('fimAntigo', T0 + 4101, str(d1['fim'])),
        disparo(d2['fim'] + 500), toque(d2['fim'] + 1200)])
    return r


def repeticao_boa():
    r = {c: ok_exato(c) for c in ('s01-tela-ligada', 's02-tela-bloqueada', 's03-segundo-plano', 's13-bloqueio-repetido', 's07-notificacoes-negadas')}
    d = descanso(T0)
    r['s08-cancelamento'] = rel('s08-cancelamento', [d], [marca('cancelar', T0 + 8000, '"true"')])
    d1, d2 = descanso(T0, 30), descanso(T0 + 5000, 15)
    r['s09-alteracao-para-antes'] = rel('s09-alteracao-para-antes', [d1, d2], [marca('fimAntigo', T0 + 5001, str(d1['fim'])),
                                        disparo(d2['fim'] + 500), toque(d2['fim'] + 1200)])
    d1, d2 = descanso(T0, 20), descanso(T0 + 5000, 25)
    r['s10-outro-descanso-depois'] = rel('s10-outro-descanso-depois', [d1, d2], [marca('fimAntigo', T0 + 5001, str(d1['fim'])),
                                         disparo(d2['fim'] + 500), toque(d2['fim'] + 1200)])
    d1 = descanso(T0); d2 = descanso(d1['fim'] + 8000)
    r['s11-dois-sucessivos'] = rel('s11-dois-sucessivos', [d1, d2], [disparo(d1['fim'] + 400), toque(d1['fim'] + 1000),
                                   disparo(d2['fim'] + 400), toque(d2['fim'] + 1000)])
    d = descanso(T0)
    r['s12-retorno-depois-do-fim'] = rel('s12-retorno-depois-do-fim', [d], [disparo(d['fim'] + 400), toque(d['fim'] + 1000),
                                         marca('reabrir', d['fim'] + 8000), marca('planoDepoisDeReabrir', d['fim'] + 21000, 'null')])
    d = descanso(T0)
    r['s05-exatos-negados'] = rel('s05-exatos-negados', [d], [disparo(d['fim'] + 9000), toque(d['fim'] + 10000)])
    r['s24-som-configurado'] = rel('s24-som-configurado', [], [marca('somDoCanal', T0, 'android.resource://x')])
    r.update(reagendamento_bom())
    infra = {'commit': COMMIT, 'compilacao': 'ok', 'instalacao_app': 0, 'instalacao_teste': 0, 'apk_sha256': 'f' * 64,
             'instrumentacao': 'ok', 'coleta': 'ok'}
    return infra, r


def rodar(reps):
    with tempfile.TemporaryDirectory() as tmp:
        for i, (infra, res) in enumerate(reps, 1):
            p = Path(tmp, 'rep-%d' % i); p.mkdir()
            if infra is not None:
                Path(p, 'infra.json').write_text(json.dumps(infra))
            for cid, r in res.items():
                if r is None:
                    continue
                Path(p, cid + '.json').write_text(r if isinstance(r, str) else json.dumps(r))
        saida = Path(tmp, 'saida')
        proc = subprocess.run([sys.executable, '-I', str(AVALIAR), '--resultados', tmp, '--commit', COMMIT, '--saida', str(saida)],
                              capture_output=True, text=True)
        dados = json.loads(Path(saida, 'avaliacao.json').read_text()) if Path(saida, 'avaliacao.json').exists() else None
        return proc.returncode, dados, proc.stdout + proc.stderr


def tres(mudar=None, rep=0):
    reps = [copy.deepcopy(repeticao_boa()) for _ in range(3)]
    if mudar:
        mudar(reps[rep][0], reps[rep][1])
    return reps


class Avaliador(unittest.TestCase):
    def classe(self, dados, cid):
        return dados['cenarios'][cid]['classe']

    def test_controle_positivo_aprova(self):
        codigo, dados, out = rodar(tres())
        self.assertEqual(codigo, 0, out)
        self.assertEqual(self.classe(dados, 's01-tela-ligada'), 'aprovado')
        for cid in ('s05-exatos-negados', 's07-notificacoes-negadas', 's24-som-configurado'):
            self.assertEqual(self.classe(dados, cid), 'informativo', 'informativo nunca vira aprovado')

    def test_apk_invalido_ou_instalacao_malsucedida(self):
        codigo, dados, _ = rodar(tres(lambda i, r: i.update(instalacao_app=1)))
        self.assertEqual(codigo, 3)
        self.assertEqual(self.classe(dados, 's01-tela-ligada'), 'infraestrutura')

    def test_compilacao_falhou(self):
        codigo, _, _ = rodar(tres(lambda i, r: i.update(compilacao='falhou')))
        self.assertEqual(codigo, 3)

    def test_hash_do_apk_ausente(self):
        codigo, _, _ = rodar(tres(lambda i, r: i.update(apk_sha256='')))
        self.assertEqual(codigo, 3)

    def test_descanso_nao_iniciado(self):
        def m(i, r):
            r['s02-tela-bloqueada']['descansos'][0]['resposta'] = '"false"'
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)
        self.assertEqual(self.classe(dados, 's02-tela-bloqueada'), 'reprovado')

    def test_relogio_interrompido_disparo_ausente(self):
        def m(i, r):
            r['s02-tela-bloqueada']['eventos'] = [e for e in r['s02-tela-bloqueada']['eventos'] if e['tipo'] == 'iniciar']
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)
        self.assertEqual(self.classe(dados, 's02-tela-bloqueada'), 'reprovado')

    def test_disparo_duplicado(self):
        def m(i, r):
            fim = r['s01-tela-ligada']['descansos'][0]['fim']
            r['s01-tela-ligada']['eventos'] += [disparo(fim + 3000), toque(fim + 3500)]
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)

    def test_disparo_antecipado(self):
        def m(i, r):
            r['s01-tela-ligada'] = ok_exato('s01-tela-ligada', atraso_disparo=-2000, atraso_toque=-1500)
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)
        self.assertIn('antecipado', ' '.join(dados['detalhes']['rep-1']['s01-tela-ligada']['motivos']))

    def test_disparo_atrasado_alem_da_tolerancia(self):
        def m(i, r):
            r['s03-segundo-plano'] = ok_exato('s03-segundo-plano', atraso_disparo=2600, atraso_toque=3000)
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)

    def test_no_limite_da_tolerancia_aprova(self):
        def m(i, r):
            r['s03-segundo-plano'] = ok_exato('s03-segundo-plano', atraso_disparo=2000, atraso_toque=5000)
        codigo, _, out = rodar(tres(m))
        self.assertEqual(codigo, 0, out)

    def test_relatorio_ausente(self):
        def m(i, r):
            r['s13-bloqueio-repetido'] = None
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)
        self.assertEqual(self.classe(dados, 's13-bloqueio-repetido'), 'inconclusivo')

    def test_relatorio_incompleto(self):
        def m(i, r):
            r['s13-bloqueio-repetido']['completo'] = False
            r['s13-bloqueio-repetido']['erro'] = 'java.lang.RuntimeException: simulada'
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)

    def test_relatorio_ilegivel(self):
        def m(i, r):
            r['s13-bloqueio-repetido'] = '{"cenario": "s13", '
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)

    def test_relatorio_de_outro_commit(self):
        def m(i, r):
            r['s01-tela-ligada']['commit'] = 'b' * 40
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)
        self.assertIn('outro commit', ' '.join(dados['detalhes']['rep-1']['s01-tela-ligada']['motivos']))

    def test_infra_de_outro_commit(self):
        codigo, _, _ = rodar(tres(lambda i, r: i.update(commit='c' * 40)))
        self.assertEqual(codigo, 3)

    def test_instrumentacao_interrompida(self):
        def m(i, r):
            i['instrumentacao'] = 'Process crashed'
            for c in ('s11-dois-sucessivos', 's12-retorno-depois-do-fim', 's13-bloqueio-repetido'):
                r[c] = None
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 3)

    def test_falha_de_armazenamento(self):
        codigo, _, _ = rodar(tres(lambda i, r: i.update(coleta='adb pull falhou')))
        self.assertEqual(codigo, 3)

    def test_infra_json_ausente(self):
        codigo, _, _ = rodar([(None, repeticao_boa()[1]), repeticao_boa(), repeticao_boa()])
        self.assertEqual(codigo, 3)

    def test_menos_de_tres_repeticoes(self):
        codigo, dados, _ = rodar([repeticao_boa(), repeticao_boa()])
        self.assertEqual(codigo, 3)
        self.assertNotEqual(self.classe(dados, 's01-tela-ligada'), 'aprovado')

    def test_falha_intermitente_nao_e_escondida(self):
        def m(i, r):
            r['s02-tela-bloqueada'] = ok_exato('s02-tela-bloqueada', atraso_disparo=7000, atraso_toque=8000)
        codigo, dados, _ = rodar(tres(m, rep=1))   # só a 2ª repetição falha
        self.assertEqual(codigo, 1)
        self.assertEqual(self.classe(dados, 's02-tela-bloqueada'), 'reprovado')
        self.assertTrue(dados['cenarios']['s02-tela-bloqueada']['intermitente'])

    def test_cancelado_que_toca_reprova(self):
        def m(i, r):
            fim = r['s08-cancelamento']['descansos'][0]['fim']
            r['s08-cancelamento']['eventos'] += [disparo(fim + 300), toque(fim + 900)]
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)
        self.assertEqual(self.classe(dados, 's08-cancelamento'), 'reprovado')

    def test_cancelamento_nao_confirmado_e_inconclusivo(self):
        def m(i, r):
            r['s08-cancelamento']['eventos'] = [e for e in r['s08-cancelamento']['eventos'] if e['tipo'] != 'marca:cancelar']
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)

    def test_descanso_substituido_que_toca_no_fim_antigo(self):
        def m(i, r):
            antigo = r['s10-outro-descanso-depois']['descansos'][0]['fim']
            r['s10-outro-descanso-depois']['eventos'] += [disparo(antigo + 300), toque(antigo + 800)]
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)

    def test_sem_pedido_de_reproducao_e_inconclusivo(self):
        def m(i, r):
            fim = r['s01-tela-ligada']['descansos'][0]['fim']
            r['s01-tela-ligada']['eventos'] = [e for e in r['s01-tela-ligada']['eventos'] if e['tipo'] != 'registro'] + [
                {'t': fim + 900, 'tipo': 'registro', 'detalhe': '%d|Intervalo encerrado. Falha ao reproduzir o toque de descanso.' % (fim + 900)}]
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)
        self.assertEqual(self.classe(dados, 's01-tela-ligada'), 'inconclusivo')

    def test_retorno_com_plano_preso_reprova(self):
        def m(i, r):
            for e in r['s12-retorno-depois-do-fim']['eventos']:
                if e['tipo'] == 'marca:planoDepoisDeReabrir':
                    e['detalhe'] = '{"kind":"workout-rest"}'
        codigo, _, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)

    def test_nao_exato_antecipado_reprova(self):
        def m(i, r):
            fim = r['s05-exatos-negados']['descansos'][0]['fim']
            r['s05-exatos-negados']['eventos'] = [e for e in r['s05-exatos-negados']['eventos'] if e['tipo'] == 'iniciar'] + [disparo(fim - 3000)]
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's05-exatos-negados'), 'reprovado')

    def test_nao_exato_nunca_aprova(self):
        _, dados, _ = rodar(tres())
        self.assertEqual(self.classe(dados, 's05-exatos-negados'), 'informativo')


    # ---------- reagendamento do descanso nativo (Tarefa 02): falhas controladas em resultados fabricados ----------
    REAG = ['s14-aumento-do-prazo', 's15-reducao-do-prazo', 's16-novo-descanso-outro-aluno', 's18-alteracoes-sucessivas',
            's19-cancelamento-e-novo', 's21-reagenda-tela-bloqueada', 's22-reagenda-segundo-plano']

    def test_reag_controle_positivo(self):
        codigo, dados, out = rodar(tres())
        self.assertEqual(codigo, 0, out)
        for cid in self.REAG + ['s17-solicitacao-identica', 's20-solicitacao-invalida']:
            self.assertEqual(self.classe(dados, cid), 'aprovado', cid)
        for cid in ('s26-reagenda-exatos-negados', 's27-reagenda-notificacoes-negadas'):
            self.assertEqual(self.classe(dados, cid), 'informativo', cid)

    def test_reag_defeito_original_so_o_fim_antigo_toca(self):
        """Reproduz o que o app atual fez em s09/s10: o pedido novo é ignorado e só o fim ANTIGO toca."""
        for cid in self.REAG:
            def m(i, r, cid=cid):
                x = r[cid]; antigo = x['descansos'][0]['fim']
                x['eventos'] = [e for e in x['eventos'] if e['tipo'] not in ('notificacao+', 'registro')] + [disparo(antigo + 500), toque(antigo + 1200)]
            codigo, dados, _ = rodar(tres(m))
            self.assertEqual(codigo, 1, cid)
            self.assertEqual(self.classe(dados, cid), 'reprovado', cid)

    def test_reag_fim_antigo_toca_alem_do_novo(self):
        for cid in self.REAG:
            def m(i, r, cid=cid):
                x = r[cid]; antigo = x['descansos'][0]['fim']
                x['eventos'] += [disparo(antigo + 300), toque(antigo + 800)]
            codigo, dados, _ = rodar(tres(m))
            self.assertEqual(self.classe(dados, cid), 'reprovado', cid)

    def test_reag_plano_gravado_diferente_do_ultimo_pedido(self):
        for cid in self.REAG:
            def m(i, r, cid=cid):
                x = r[cid]
                for e in x['eventos']:
                    if e['tipo'] == 'marca:planoFinal':
                        e['detalhe'] = plano(x['descansos'][0]['fim'])
            codigo, dados, _ = rodar(tres(m))
            self.assertEqual(self.classe(dados, cid), 'reprovado', cid)

    def test_reag_plano_apagado_reprova(self):
        def m(i, r):
            for e in r['s14-aumento-do-prazo']['eventos']:
                if e['tipo'] == 'marca:planoFinal':
                    e['detalhe'] = 'null'
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's14-aumento-do-prazo'), 'reprovado')

    def test_reag_plano_nao_registrado_e_inconclusivo(self):
        def m(i, r):
            x = r['s15-reducao-do-prazo']
            x['eventos'] = [e for e in x['eventos'] if e['tipo'] != 'marca:planoFinal']
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)
        self.assertEqual(self.classe(dados, 's15-reducao-do-prazo'), 'inconclusivo')

    def test_reag_aluno_antigo_continua_no_plano(self):
        def m(i, r):
            x = r['s16-novo-descanso-outro-aluno']
            for e in x['eventos']:
                if e['tipo'] == 'marca:planoFinal':
                    e['detalhe'] = plano(x['descansos'][1]['fim'], 's')
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's16-novo-descanso-outro-aluno'), 'reprovado')

    def test_reag_disparo_duplicado_no_novo_fim(self):
        def m(i, r):
            x = r['s18-alteracoes-sucessivas']; fim = x['descansos'][-1]['fim']
            x['eventos'] += [disparo(fim + 900)]
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's18-alteracoes-sucessivas'), 'reprovado')

    def test_reag_atraso_alem_da_tolerancia(self):
        def m(i, r):
            x = r['s14-aumento-do-prazo']; fim = x['descansos'][-1]['fim']
            x['eventos'] = [e for e in x['eventos'] if e['tipo'] not in ('notificacao+', 'registro')] + [disparo(fim + 2100), toque(fim + 2300)]
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's14-aumento-do-prazo'), 'reprovado')

    def test_reag_repeticao_identica_duplica_o_alarme(self):
        def m(i, r):
            x = r['s17-solicitacao-identica']; fim = x['descansos'][0]['fim']
            x['eventos'] += [disparo(fim + 700)]
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's17-solicitacao-identica'), 'reprovado')

    def test_reag_repeticao_identica_desloca_o_plano(self):
        def m(i, r):
            x = r['s17-solicitacao-identica']
            for e in x['eventos']:
                if e['tipo'] == 'marca:planoDepoisDaRepeticao':
                    e['detalhe'] = plano(x['descansos'][0]['fim'] + 7000)
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's17-solicitacao-identica'), 'reprovado')

    def test_reag_ponte_nao_confirma_repeticao_identica(self):
        def m(i, r):
            for e in r['s17-solicitacao-identica']['eventos']:
                if e['tipo'] == 'marca:repeticaoIdentica':
                    e['detalhe'] = '"false"'
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's17-solicitacao-identica'), 'reprovado')

    def test_reag_ponte_confirma_pedido_invalido(self):
        def m(i, r):
            for e in r['s20-solicitacao-invalida']['eventos']:
                if e['tipo'] == 'marca:invalida1':
                    e['detalhe'] = '"true"'
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's20-solicitacao-invalida'), 'reprovado')

    def test_reag_pedido_invalido_apaga_descanso_valido(self):
        def m(i, r):
            for e in r['s20-solicitacao-invalida']['eventos']:
                if e['tipo'] == 'marca:planoDepois-invalida2':
                    e['detalhe'] = 'null'
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's20-solicitacao-invalida'), 'reprovado')

    def test_reag_cancelamento_nao_confirmado_e_inconclusivo(self):
        def m(i, r):
            x = r['s19-cancelamento-e-novo']
            x['eventos'] = [e for e in x['eventos'] if e['tipo'] != 'marca:cancelar']
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 2)
        self.assertEqual(self.classe(dados, 's19-cancelamento-e-novo'), 'inconclusivo')

    def test_reag_plano_depois_de_reabrir_diferente(self):
        def m(i, r):
            x = r['s22-reagenda-segundo-plano']
            for e in x['eventos']:
                if e['tipo'] == 'marca:planoDepoisDeReabrir':
                    e['detalhe'] = plano(x['descansos'][0]['fim'])
        _, dados, _ = rodar(tres(m))
        self.assertEqual(self.classe(dados, 's22-reagenda-segundo-plano'), 'reprovado')

    def test_reag_informativos_nunca_aprovam_e_reprovam_o_inaceitavel(self):
        _, dados, _ = rodar(tres())
        self.assertNotEqual(self.classe(dados, 's26-reagenda-exatos-negados'), 'aprovado')

        def antigo(i, r):
            x = r['s26-reagenda-exatos-negados']; fim = x['descansos'][0]['fim']
            x['eventos'] += [disparo(fim + 500)]
        _, dados, _ = rodar(tres(antigo))
        self.assertEqual(self.classe(dados, 's26-reagenda-exatos-negados'), 'reprovado')

        def nada(i, r):
            x = r['s26-reagenda-exatos-negados']
            x['eventos'] = [e for e in x['eventos'] if e['tipo'] not in ('notificacao+', 'registro')]
        _, dados, _ = rodar(tres(nada))
        self.assertEqual(self.classe(dados, 's26-reagenda-exatos-negados'), 'reprovado')

        def duplo(i, r):
            x = r['s27-reagenda-notificacoes-negadas']; fim = x['descansos'][-1]['fim']
            x['eventos'] += [disparo(fim + 900)]
        _, dados, _ = rodar(tres(duplo))
        self.assertEqual(self.classe(dados, 's27-reagenda-notificacoes-negadas'), 'reprovado')


    # ---------- endurecimento herdado do PR #232 (nenhuma melhoria exclusiva dele se perde) ----------
    def test_informativo_ausente_nao_aprova_execucao(self):
        codigo, _, _ = rodar(tres(lambda i, r: r.pop('s07-notificacoes-negadas')))
        self.assertEqual(codigo, 2)

    def test_informativo_reprovado_reprova_o_veredito(self):
        def m(i, r):
            x = r['s26-reagenda-exatos-negados']; fim = x['descansos'][0]['fim']
            x['eventos'] += [disparo(fim + 500)]
        codigo, dados, _ = rodar(tres(m))
        self.assertEqual(codigo, 1)
        self.assertEqual(dados['veredito'], 'reprovado')

    def test_instrumentacao_sem_estado_nao_aprova(self):
        codigo, _, _ = rodar(tres(lambda i, r: i.pop('instrumentacao')))
        self.assertEqual(codigo, 3)

    def test_completo_string_nao_e_booleano(self):
        codigo, _, _ = rodar(tres(lambda i, r: r['s01-tela-ligada'].update(completo='false')))
        self.assertEqual(codigo, 2)


if __name__ == '__main__':
    unittest.main(verbosity=2)
