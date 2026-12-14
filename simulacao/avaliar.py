#!/usr/bin/env python3
"""Avalia a simulação do descanso com os critérios de simulacao/criterios.json (definidos antes das execuções).

Uso:  python3 -I simulacao/avaliar.py --resultados DIR --commit SHA [--criterios simulacao/criterios.json] [--saida DIR]
      DIR contém uma pasta por repetição (rep-1, rep-2, rep-3), cada uma com infra.json (escrito por rodar.sh)
      e um <cenario>.json por cenário (escrito por LockScreenRestSimulation.java).

Classificação de cada cenário em cada repetição:
  aprovado | reprovado (defeito observado no app) | inconclusivo (relatório ausente/incompleto/de outro commit,
  instrumentação interrompida, medição impossível) | infraestrutura (compilação, instalação, emulador, armazenamento)
  | informativo (cenário sem critério de aprovação definido: só medido; nunca conta como aprovado).
Agregação: cenário crítico só é aprovado se TODAS as repetições forem aprovadas; uma reprovação em qualquer repetição
reprova (falha intermitente não é escondida por outra repetição que passou).

Código de saída: 0 todos os críticos aprovados; 1 algum reprovado; 2 algum crítico inconclusivo; 3 falha de infraestrutura.
"""
import argparse, json, sys
from pathlib import Path

CRITICOS = ['s01-tela-ligada', 's02-tela-bloqueada', 's03-segundo-plano', 's08-cancelamento', 's09-alteracao-para-antes',
            's10-outro-descanso-depois', 's11-dois-sucessivos', 's12-retorno-depois-do-fim', 's13-bloqueio-repetido',
            # Reagendamento do descanso nativo do professor (ordem de 14/12/2026, Tarefa 02). Mesmas tolerâncias.
            's14-aumento-do-prazo', 's15-reducao-do-prazo', 's16-novo-descanso-outro-aluno', 's17-solicitacao-identica',
            's18-alteracoes-sucessivas', 's19-cancelamento-e-novo', 's20-solicitacao-invalida',
            's21-reagenda-tela-bloqueada', 's22-reagenda-segundo-plano']
REAGENDAMENTO = {'s14-aumento-do-prazo', 's15-reducao-do-prazo', 's16-novo-descanso-outro-aluno', 's17-solicitacao-identica',
                 's18-alteracoes-sucessivas', 's19-cancelamento-e-novo', 's20-solicitacao-invalida',
                 's21-reagenda-tela-bloqueada', 's22-reagenda-segundo-plano',
                 's26-reagenda-exatos-negados', 's27-reagenda-notificacoes-negadas'}
INFORMATIVOS = {
    's05-exatos-negados': 'alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago',
    's07-notificacoes-negadas': 'comportamento esperado com notificações negadas não está especificado; só medido',
    's24-som-configurado': 'o emulador não mostra qual arquivo de som tocou; só registra o som configurado no canal',
    's26-reagenda-exatos-negados': 'alarme não exato: o Android não documenta atraso máximo; tolerância depende de decisão do Tiago',
    's27-reagenda-notificacoes-negadas': 'comportamento esperado com notificações negadas não está especificado; só medido',
}
TODOS = CRITICOS + list(INFORMATIVOS)
ID_SERVICO = '174405'   # notificação de primeiro plano do WorkoutRestAlarmService
TOQUE = 'Toque do descanso iniciado'
FALHA_SOM = ('sem som', 'Falha ao reproduzir', 'recusou')


def ler_json(caminho):
    try:
        return json.loads(Path(caminho).read_text(encoding='utf-8'))
    except FileNotFoundError:
        return None
    except (OSError, ValueError) as erro:
        return {'_ilegivel': str(erro)}


def eventos(rel, tipo, prefixo=None, depois=None):
    saida = []
    for e in rel.get('eventos', []):
        if e.get('tipo') != tipo:
            continue
        d = str(e.get('detalhe', ''))
        if prefixo is not None and not d.startswith(prefixo):
            continue
        if depois is not None and e.get('t', 0) < depois:
            continue
        saida.append(e)
    return saida


def tempo_registro(e):
    """O registro do app traz o próprio instante (last_delivery_at) antes do '|'; é mais preciso que a amostragem."""
    try:
        return int(str(e['detalhe']).split('|', 1)[0])
    except (ValueError, IndexError):
        return e.get('t', 0)


def medir(rel, fim, tol, janela_fim):
    """Disparo e pedido de reprodução para um descanso que termina em `fim`."""
    margem = tol['antecipacao_maxima_ms']['valor']
    inicio_janela = rel['_t_iniciar_ref']
    disparos = [e['t'] for e in eventos(rel, 'notificacao+', ID_SERVICO, inicio_janela) if e['t'] <= janela_fim]
    toques = [tempo_registro(e) for e in eventos(rel, 'registro', None, inicio_janela)
              if TOQUE in str(e['detalhe']) and tempo_registro(e) <= janela_fim]
    falhas = [str(e['detalhe']).split('|', 1)[-1] for e in eventos(rel, 'registro', None, inicio_janela)
              if any(f in str(e['detalhe']) for f in FALHA_SOM)]
    return {'fim': fim, 'disparos': disparos, 'toques': toques, 'falhas_de_som': falhas,
            'atraso_disparo_ms': [d - fim for d in disparos], 'atraso_toque_ms': [t - fim for t in toques],
            'antecipados': [d - fim for d in disparos + toques if d < fim - margem]}


def checar_exato(m, tol):
    """Regras do alarme exato. Devolve (classe, motivos)."""
    lim_d = tol['alarme_exato_disparo_ms']['valor']; lim_t = tol['alarme_exato_reproducao_ms']['valor']
    motivos = []
    if m['antecipados']:
        motivos.append('disparo antecipado em %s ms' % m['antecipados'])
    if not m['disparos']:
        motivos.append('disparo ausente')
    elif len(m['disparos']) > 1:
        motivos.append('disparo duplicado (%d)' % len(m['disparos']))
    elif m['atraso_disparo_ms'][0] > lim_d:
        motivos.append('disparo atrasado %d ms (limite %d)' % (m['atraso_disparo_ms'][0], lim_d))
    if len(m['toques']) > 1:
        motivos.append('pedido de reprodução duplicado (%d)' % len(m['toques']))
    elif m['toques'] and m['atraso_toque_ms'][0] > lim_t:
        motivos.append('pedido de reprodução atrasado %d ms (limite %d)' % (m['atraso_toque_ms'][0], lim_t))
    if motivos:
        return 'reprovado', motivos
    if not m['toques']:
        # Disparo certo, mas sem pedido de reprodução: com -noaudio pode ser o ambiente; não dá para aprovar.
        return 'inconclusivo', ['disparo no horário, mas sem pedido de reprodução registrado' +
                                (' (app registrou: %s)' % '; '.join(m['falhas_de_som']) if m['falhas_de_som'] else '')]
    return 'aprovado', []


def nada_entre(rel, de, ate):
    toques = [e for e in eventos(rel, 'registro', None, de) if TOQUE in str(e['detalhe']) and tempo_registro(e) <= ate]
    disparos = [e for e in eventos(rel, 'notificacao+', ID_SERVICO, de) if e['t'] <= ate]
    return disparos, toques


def marca(rel, nome):
    for e in rel.get('eventos', []):
        if e.get('tipo') == 'marca:' + nome:
            return e
    return None


def plano_gravado(rel, nome):
    """Plano 'workout-rest' que o teste leu do app logo depois do pedido (JSON do AlarmStore).
    None = o teste não registrou a leitura; {} = o app não tinha plano (null); senão, o plano."""
    e = marca(rel, nome)
    if e is None:
        return None
    try:
        dado = json.loads(str(e.get('detalhe')))
    except ValueError:
        return {'_ilegivel': str(e.get('detalhe'))[:80]}
    return dado if isinstance(dado, dict) else {}


def avaliar_reagendamento(cid, rel, tol, descansos):
    """Regra comum: o ÚLTIMO pedido válido manda. Nenhum fim anterior toca (disparo ou pedido de reprodução fora do último fim
    conta como antecipado ou duplicado, na janela que vai do 1º pedido ao fim mais tardio + 10 s) e o estado gravado é o do último
    pedido. Tolerâncias: as mesmas do alarme exato (criterios.json), sem alteração."""
    fins = [d['fim'] for d in descansos]
    ultimo = fins[-1]
    rel['_t_iniciar_ref'] = descansos[0]['t']
    antigo = marca(rel, 'fimAntigo') or marca(rel, 'fimMaisTardio')
    fim_janela = max(fins + [int(antigo['detalhe'])] if antigo and str(antigo.get('detalhe')).isdigit() else fins) + 10_000
    m = medir(rel, ultimo, tol, fim_janela)
    if cid in ('s26-reagenda-exatos-negados', 's27-reagenda-notificacoes-negadas'):
        return avaliar_reagendamento_informativo(cid, rel, m, ultimo)
    classe, motivos = checar_exato(m, tol)
    if cid in ('s14-aumento-do-prazo', 's15-reducao-do-prazo', 's16-novo-descanso-outro-aluno', 's18-alteracoes-sucessivas',
               's19-cancelamento-e-novo', 's21-reagenda-tela-bloqueada', 's22-reagenda-segundo-plano'):
        plano = plano_gravado(rel, 'planoFinal')
        if plano is None:
            return 'inconclusivo', ['plano gravado depois do último pedido não foi registrado'], m
        if str(plano.get('triggerAtMillis')) != str(ultimo):
            classe = 'reprovado'
            motivos.append('plano gravado (%s) difere do último pedido (%d)' % (plano.get('triggerAtMillis'), ultimo))
        if cid == 's16-novo-descanso-outro-aluno' and plano.get('studentId') != 's2':
            classe = 'reprovado'
            motivos.append('plano gravado ainda é do aluno anterior (%s)' % plano.get('studentId'))
    if cid == 's19-cancelamento-e-novo':
        c = marca(rel, 'cancelar')
        if c is None or 'true' not in str(c.get('detalhe')):
            return 'inconclusivo', ['cancelamento não confirmado pela ponte (%s)' % (c or {}).get('detalhe')], m
    if cid == 's22-reagenda-segundo-plano':
        depois = plano_gravado(rel, 'planoDepoisDeReabrir')
        if depois is None:
            return 'inconclusivo', ['plano depois de reabrir não registrado'], m
        if str(depois.get('triggerAtMillis')) != str(ultimo):
            classe = 'reprovado'
            motivos.append('depois de reabrir, o plano gravado (%s) não é o do último pedido' % depois.get('triggerAtMillis'))
    if cid == 's17-solicitacao-identica':
        respostas = [str(e.get('detalhe')).strip('"') for e in rel.get('eventos', []) if e.get('tipo') == 'marca:repeticaoIdentica']
        if len(respostas) < 2:
            return 'inconclusivo', ['as repetições idênticas não foram registradas'], m
        if any(r != 'true' for r in respostas):
            classe = 'reprovado'
            motivos.append('a ponte não confirmou a repetição idêntica (%s)' % respostas)
        for e in rel.get('eventos', []):
            if e.get('tipo') == 'marca:planoDepoisDaRepeticao':
                try:
                    gatilho = json.loads(str(e['detalhe'])).get('triggerAtMillis')
                except (ValueError, AttributeError):
                    gatilho = None
                if str(gatilho) != str(ultimo):
                    classe = 'reprovado'
                    motivos.append('a repetição idêntica mudou o plano gravado (%s, esperado %d)' % (gatilho, ultimo))
    if cid == 's20-solicitacao-invalida':
        for nome in ('invalida1', 'invalida2'):
            e = marca(rel, nome)
            if e is None:
                return 'inconclusivo', ['pedido inválido %s não registrado' % nome], m
            if str(e.get('detalhe')).strip('"') != 'false':
                classe = 'reprovado'
                motivos.append('a ponte confirmou um pedido inválido (%s → %s)' % (nome, e.get('detalhe')))
            depois = plano_gravado(rel, 'planoDepois-' + nome)
            if depois is None:
                return 'inconclusivo', ['plano depois de %s não registrado' % nome], m
            if str(depois.get('triggerAtMillis')) != str(ultimo):
                classe = 'reprovado'
                motivos.append('o pedido inválido %s alterou ou apagou o descanso válido (plano %s)' % (nome, depois.get('triggerAtMillis')))
    return classe, motivos, m


def avaliar_reagendamento_informativo(cid, rel, m, ultimo):
    """Sem alarme exato ou sem notificações: só se mede. Reprova o que nunca é aceitável (tocar o fim antigo, duplicar, não tocar)."""
    if m['antecipados']:
        return 'reprovado', ['tocou antes do último fim (fim anterior ou antecipação): %s ms' % m['antecipados']], m
    if len(m['disparos']) > 1:
        return 'reprovado', ['disparo duplicado (%d)' % len(m['disparos'])], m
    plano = plano_gravado(rel, 'planoFinal')
    if plano is not None and str(plano.get('triggerAtMillis')) != str(ultimo):
        return 'reprovado', ['plano gravado (%s) difere do último pedido (%d)' % (plano.get('triggerAtMillis'), ultimo)], m
    if cid == 's26-reagenda-exatos-negados' and not m['disparos']:
        return 'reprovado', ['alarme não exato não disparou até o fim antigo + 10 s'], m
    obs = INFORMATIVOS[cid]
    if m['atraso_disparo_ms']:
        obs += '; atraso medido %d ms' % m['atraso_disparo_ms'][0]
    return 'informativo', [obs], m


def avaliar_cenario(cid, rel, commit, crit):
    tol = crit['tolerancias']
    if rel is None:
        return 'inconclusivo', ['relatório ausente'], {}
    if '_ilegivel' in rel:
        return 'inconclusivo', ['relatório ilegível: ' + rel['_ilegivel']], {}
    if rel.get('commit') != commit:
        return 'inconclusivo', ['relatório de outro commit (%s, esperado %s)' % (rel.get('commit'), commit)], {}
    if rel.get('completo') is not True:   # "false", 0 ou texto não valem como relatório completo
        return 'inconclusivo', ['relatório incompleto' + (': ' + rel['erro'] if rel.get('erro') else '')], {}
    if cid == 's24-som-configurado':
        obs = {k: (marca(rel, k) or {}).get('detalhe') for k in ('canalDoDescanso', 'somDoCanal', 'somEmbutido')}
        return 'informativo', [INFORMATIVOS[cid]], obs
    descansos = rel.get('descansos', [])
    if not descansos:
        return 'inconclusivo', ['nenhum descanso iniciado pelo teste'], {}
    recusados = [d for d in descansos if str(d.get('resposta')).strip('"') != 'true']
    if recusados:
        return 'reprovado', ['o app recusou iniciar o descanso (resposta %s)' % recusados[0].get('resposta')], {}
    if not rel.get('webViewEncontrado'):
        return 'inconclusivo', ['página do app não encontrada (WebView)'], {}
    rel['_t_iniciar_ref'] = descansos[0]['t']
    ultimo = descansos[-1]['fim']
    janela = ultimo + 10_000

    if cid in ('s01-tela-ligada', 's02-tela-bloqueada', 's03-segundo-plano', 's13-bloqueio-repetido'):
        m = medir(rel, ultimo, tol, janela)
        classe, motivos = checar_exato(m, tol)
        return classe, motivos, m
    if cid == 's08-cancelamento':
        c = marca(rel, 'cancelar')
        if c is None or 'true' not in str(c.get('detalhe')):
            return 'inconclusivo', ['cancelamento não confirmado pela ponte (%s)' % (c or {}).get('detalhe')], {}
        disparos, toques = nada_entre(rel, c['t'], janela)
        if disparos or toques:
            return 'reprovado', ['descanso cancelado tocou (%d disparo(s), %d pedido(s) de reprodução)' % (len(disparos), len(toques))], {}
        return 'aprovado', [], {'cancelado_em': c['t'], 'observado_ate': janela}
    if cid in ('s09-alteracao-para-antes', 's10-outro-descanso-depois'):
        antigo = int((marca(rel, 'fimAntigo') or {}).get('detalhe') or 0)
        if not antigo or len(descansos) < 2:
            return 'inconclusivo', ['troca de descanso não registrada'], {}
        rel['_t_iniciar_ref'] = descansos[1]['t']
        fim_janela = max(antigo, ultimo) + 10_000
        m = medir(rel, ultimo, tol, fim_janela)
        classe, motivos = checar_exato(m, tol)
        if cid == 's10-outro-descanso-depois':
            # nada pode tocar perto do fim antigo (que vem antes do novo)
            d_antigo, t_antigo = nada_entre(rel, antigo - 5_000, antigo + tol['alarme_exato_reproducao_ms']['valor'])
            if d_antigo or t_antigo:
                classe, motivos = 'reprovado', motivos + ['o descanso substituído tocou no fim antigo']
        return classe, motivos, m
    if cid == 's11-dois-sucessivos':
        if len(descansos) < 2:
            return 'inconclusivo', ['segundo descanso não iniciado'], {}
        r = []
        piores = []
        for i, d in enumerate(descansos[:2]):
            rel['_t_iniciar_ref'] = d['t']
            limite = descansos[1]['t'] if i == 0 else janela
            m = medir(rel, d['fim'], tol, limite)
            classe, motivos = checar_exato(m, tol)
            r.append(m); piores.append((classe, ['descanso %d: %s' % (i + 1, x) for x in motivos]))
        ordem = ['reprovado', 'inconclusivo', 'aprovado']
        pior = min(piores, key=lambda p: ordem.index(p[0]))[0]
        return pior, [x for _, ms in piores for x in ms], {'descansos': r}
    if cid == 's12-retorno-depois-do-fim':
        reab = marca(rel, 'reabrir')
        m = medir(rel, ultimo, tol, reab['t'] if reab else janela)
        classe, motivos = checar_exato(m, tol)
        plano = (marca(rel, 'planoDepoisDeReabrir') or {}).get('detalhe')
        if plano not in ('null', None):
            classe, motivos = 'reprovado', motivos + ['descanso terminado continua gravado depois de reabrir (%s)' % str(plano)[:80]]
        if reab:
            d2, t2 = nada_entre(rel, reab['t'], reab['t'] + 15_000)
            if d2 or t2:
                classe, motivos = 'reprovado', motivos + ['tocou de novo ao reabrir o app']
        return classe, motivos, m
    if cid == 's05-exatos-negados':
        jan = tol['alarme_nao_exato']['janela_maxima_observacao_ms']
        m = medir(rel, ultimo, tol, ultimo + jan)
        if m['antecipados']:
            return 'reprovado', ['alarme não exato tocou antes do fim'], m
        if not m['disparos']:
            return 'reprovado', ['alarme não exato não disparou em %d s' % (jan // 1000)], m
        return 'informativo', [INFORMATIVOS[cid] + '; atraso medido %d ms' % m['atraso_disparo_ms'][0]], m
    if cid == 's07-notificacoes-negadas':
        m = medir(rel, ultimo, tol, janela)
        return 'informativo', [INFORMATIVOS[cid]], m
    if cid in REAGENDAMENTO:
        return avaliar_reagendamento(cid, rel, tol, descansos)
    return 'inconclusivo', ['cenário sem regra no avaliador'], {}


def avaliar_repeticao(pasta, commit, crit):
    infra = ler_json(pasta / 'infra.json')
    if infra is None or '_ilegivel' in (infra or {}):
        return {'infraestrutura': ['infra.json ausente ou ilegível (execução interrompida antes do fim)']}, {}
    problemas = []
    if infra.get('compilacao') != 'ok':
        problemas.append('compilação: ' + str(infra.get('compilacao')))
    for k in ('instalacao_app', 'instalacao_teste'):
        if infra.get(k) != 0:
            problemas.append('%s falhou ou não registrada (código %s)' % (k, infra.get(k)))
    if not infra.get('apk_sha256'):
        problemas.append('hash do APK ausente')
    if infra.get('commit') != commit:
        problemas.append('infra.json de outro commit (%s)' % infra.get('commit'))
    if infra.get('coleta') != 'ok':
        problemas.append('coleta dos resultados (armazenamento): ' + str(infra.get('coleta')))
    instr = str(infra.get('instrumentacao', ''))
    if instr != 'ok':   # ausente também reprova: sem estado da instrumentação não há aprovação
        problemas.append('instrumentação interrompida: ' + instr)
    resultados = {}
    for cid in TODOS:
        classe, motivos, medidas = avaliar_cenario(cid, ler_json(pasta / (cid + '.json')), commit, crit)
        if problemas and classe != 'reprovado':
            # com falha de infraestrutura, nada pode ser aprovado nesta repetição
            classe = 'infraestrutura' if classe in ('aprovado', 'inconclusivo') else classe
            motivos = motivos + ['repetição com falha de infraestrutura']
        resultados[cid] = {'classe': classe, 'motivos': motivos, 'medidas': medidas}
    return ({'infraestrutura': problemas} if problemas else {}), resultados


def agregar(por_rep, repeticoes_minimas):
    final = {}
    for cid in TODOS:
        classes = [r.get(cid, {}).get('classe', 'inconclusivo') for r in por_rep]
        if len(classes) < repeticoes_minimas:
            classes += ['inconclusivo'] * (repeticoes_minimas - len(classes))
        if 'reprovado' in classes:
            c = 'reprovado'
            if 'aprovado' in classes:
                c = 'reprovado'   # falha intermitente: continua reprovado
        elif cid in INFORMATIVOS and all(x == 'informativo' for x in classes):
            c = 'informativo'
        elif 'infraestrutura' in classes:
            c = 'infraestrutura'
        elif all(x == 'aprovado' for x in classes):
            c = 'aprovado'
        else:
            c = 'inconclusivo'
        intermitente = 'reprovado' in classes and 'aprovado' in classes
        final[cid] = {'classe': c, 'por_repeticao': classes, 'intermitente': intermitente, 'critico': cid in CRITICOS}
    return final


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--resultados', required=True); p.add_argument('--commit', required=True)
    p.add_argument('--criterios', default=str(Path(__file__).with_name('criterios.json'))); p.add_argument('--saida')
    o = p.parse_args()
    crit = json.loads(Path(o.criterios).read_text(encoding='utf-8'))
    base = Path(o.resultados)
    reps = sorted([d for d in base.iterdir() if d.is_dir() and d.name.startswith('rep-')], key=lambda d: d.name) if base.is_dir() else []
    infra_por_rep, por_rep, detalhes = {}, [], {}
    for d in reps:
        infra, res = avaliar_repeticao(d, o.commit, crit)
        if infra:
            infra_por_rep[d.name] = infra['infraestrutura']
        por_rep.append(res); detalhes[d.name] = res
    if len(reps) < crit['repeticoes_minimas']:
        infra_por_rep['repeticoes'] = ['só %d de %d repetições com resultado' % (len(reps), crit['repeticoes_minimas'])]
    final = agregar(por_rep, crit['repeticoes_minimas'])
    classes = [f['classe'] for f in final.values()]
    if 'reprovado' in classes:
        veredito, codigo = 'reprovado', 1
    elif infra_por_rep:
        veredito, codigo = 'falha de infraestrutura', 3
    elif any(c not in ('aprovado', 'informativo') for c in classes):
        veredito, codigo = 'inconclusivo', 2
    else:
        veredito, codigo = 'críticos aprovados', 0
    saida = {'commit': o.commit, 'veredito': veredito, 'codigo': codigo, 'criterios_versao': crit['versao'],
             'infraestrutura': infra_por_rep, 'cenarios': final, 'detalhes': detalhes}
    linhas = ['## Simulação do descanso — commit `%s`' % o.commit[:12], '',
              '**Veredito: %s.** Critérios: `simulacao/criterios.json` v%s (definidos antes das execuções).' % (veredito, crit['versao']), '']
    if infra_por_rep:
        linhas += ['Falhas de infraestrutura (não são defeito do app):'] + ['- %s: %s' % (k, '; '.join(v)) for k, v in infra_por_rep.items()] + ['']
    linhas += ['| Cenário | Crítico | Resultado | ' + ' | '.join('Rep %d' % (i + 1) for i in range(max(len(reps), crit['repeticoes_minimas']))) + ' |',
               '|---|---|---|' + '---|' * max(len(reps), crit['repeticoes_minimas'])]
    for cid in TODOS:
        f = final[cid]
        cel = []
        for i, d in enumerate(reps):
            r = detalhes[d.name].get(cid, {})
            med = r.get('medidas', {}) or {}
            atr = ''
            if med.get('atraso_disparo_ms'):
                atr = ' disparo %+d ms' % med['atraso_disparo_ms'][0]
            if med.get('atraso_toque_ms'):
                atr += ' / toque %+d ms' % med['atraso_toque_ms'][0]
            cel.append(r.get('classe', 'ausente') + atr + (' — ' + '; '.join(r.get('motivos', []))[:160] if r.get('motivos') else ''))
        cel += ['ausente'] * (max(len(reps), crit['repeticoes_minimas']) - len(cel))
        linhas.append('| %s | %s | **%s**%s | %s |' % (cid, 'sim' if f['critico'] else 'não', f['classe'],
                                                       ' (intermitente)' if f['intermitente'] else '', ' | '.join(cel)))
    linhas += ['', 'Som: o emulador roda com `-noaudio`. "Toque" = o app registrou que iniciou a reprodução (MediaPlayer). '
               'Isso NÃO prova que o som foi ouvido; a validação acústica é só em aparelho físico. Resultado do Android não vale para o iPhone.']
    texto = '\n'.join(linhas) + '\n'
    print(texto)
    if o.saida:
        Path(o.saida).mkdir(parents=True, exist_ok=True)
        Path(o.saida, 'avaliacao.json').write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
        Path(o.saida, 'avaliacao.md').write_text(texto, encoding='utf-8')
    sys.exit(codigo)


if __name__ == '__main__':
    main()
