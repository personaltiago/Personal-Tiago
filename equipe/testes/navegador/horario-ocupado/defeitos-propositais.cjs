'use strict';
// Teste do teste: a correção recebe um defeito de propósito e a prova indicada precisa reprovar. Se algum passar, falta teste.
// Uso: node equipe/testes/navegador/horario-ocupado/defeitos-propositais.cjs [--parte 1/2]
const path = require('node:path'), {spawn} = require('node:child_process'), L = require('../../../canonico/lib.cjs');
const tela = n => ['horario-ocupado-chrome.cjs', '--cena', n + '.'], dois = n => ['dois-aparelhos-chrome.cjs', '--cena', n + '.'], sorteio = ['sorteio-chrome.cjs', '--casos', '60'];
// [defeito, prova, trecho da correção, o que entra no lugar]
const DEFEITOS = [
  ['aula em choque continua visível', sorteio,
    "const retida = (aula, data) => (",
    "const retida = (aula, data) => false && ("],
  ['par mantido conta como choque no formulário', tela(5),
    "|| retida(candidata, data) || mantidas(candidata, outra, data);",
    "|| retida(candidata, data);"],
  ['despertador não recebe a retenção', sorteio,
    "if (retida(aula, data) && isOccurrence(aula, data) && out[k] !== 'realizada') out[k] = 'cancelada';",
    ""],
  ['passado do dia mudado some', sorteio,
    "return aconteceAntes.apply(this, arguments) || (ler().past.get(aula.id) || [])",
    "return aconteceAntes.apply(this, arguments) || false && (ler().past.get(aula.id) || [])"],
  ['quem pagou por último fica com o horário', tela(15),
    "sort((a, b) => porPagamento(b, a))",
    "sort((a, b) => porPagamento(a, b))"],
  ['aula que começa agora conta como futura', tela(16),
    "timeToMinutes(hora) <= d.getHours() * 60 + d.getMinutes()",
    "timeToMinutes(hora) < d.getHours() * 60 + d.getMinutes()"],
  ['só o primeiro aluno em choque aparece', sorteio,
    "else { x.choques.push(c); if (c.de < x.de) x.de = c.de; }",
    "else { if (c.de < x.de) x.de = c.de; }"],
  ['aula encostada vira choque', sorteio,
    "!(comum(aula, outra) > 0)",
    "!(comum(aula, outra) >= 0)"],
  ['aula cancelada do outro conta como choque', sorteio,
    "const ocupa = (aula, data) => isOccurrence(aula, data) && statusOf(aula, data) !== 'cancelada' &&",
    "const ocupa = (aula, data) => isOccurrence(aula, data) &&"],
  ['série nova começa hoje, não na semana do choque', tela(8),
    "maior(maior(hojeIso(), aula.date), semanaDoChoque)",
    "maior(hojeIso(), aula.date)"],
  ['aulas antes do choque se perdem', tela(8),
    "for (const d of proximas) if (resto.length || d !== ultima)",
    "for (const d of []) if (resto.length || d !== ultima)"],
  ['confere durante a restauração do backup', tela(17),
    "if (globalThis.APBackupRestoring === true || !state.students.length) return true;",
    "if (!state.students.length) return true;"],
  ['sem espaço para gravar: a memória avança', tela(11),
    "catch (_) { porGravar = true; }",
    "catch (_) { porGravar = false; }"],
  ['aviso repetido no recado', tela(12),
    "if (s.id !== pagando) avisos.push(",
    "avisos.push("],
  ['mudança vinda do outro aparelho é ignorada', dois(3),
    ": mudadas.size ? segurar(s.id, mudadas) : []",
    ": []"],
  ['manter os dois não grava o par', tela(5),
    "for (const c of p.choques) shared[chavePar(aula, c.outra, c.dia)] = true;",
    ""],
  ['reposição continua cobrando a aula cancelada', tela(9),
    "dismissedMakeups[k] = true; occurrenceStatus[occurrenceKey(nova.id",
    "occurrenceStatus[occurrenceKey(nova.id"],
  ['só olha duas semanas à frente', tela(8),
    "const SEMANAS = 60,",
    "const SEMANAS = 2,"],
  ['retenção nunca acaba sozinha', tela(14),
    "if (existe && (dias.has(h.dia) ||",
    "if (existe || (dias.has(h.dia) ||"],
  ['abre o aviso mesmo sem ter gravado o pagamento', tela(11),
    "if (sid && resultado !== null) comCuidado(",
    "if (sid) comCuidado("],
  ['não espera a recuperação do backup na abertura', tela(11),
    "addEventListener('ap-backup-ready', comecar);",
    ""],
  ['oferece horário fora dos limites de atendimento', tela(6),
    "freeAttendanceWindows(novaAula(p, escolhido, p.aula.time).date, '05:00', '23:00')",
    "[{start: 0, end: 1440}]"],
  ['memória não recomeça depois do backup', tela(17),
    "lembrada()?.backup === backup ? memoria : null",
    "lembrada()"],
  ['pagamento com backup pendente não é conferido', tela(17),
    "if (conferindo || parado()) return;",
    "if (conferindo || parado() || restaurado()) return;"],
  ['fechar o aviso devolve a aula em choque', tela(10),
    "if (acao === 'fechar') closeDialog(AVISO);",
    "if (acao === 'fechar') { state.lessonReturns = undefined; closeDialog(AVISO); save(); }"],
  ['pagamento gravado duas vezes', tela(1),
    "try { resultado = pagar.apply(this, arguments); }",
    "try { resultado = pagar.apply(this, arguments); if (sid) pagar.call(this, studentById(sid), mudancas, texto, {...pagamento, id: id()}); }"],
  ['série volta mesmo onde ainda há choque em data avulsa', tela(14),
    "const hold = {...state.lessonReturns.hold}, datas = existe && serie(h.dia) ? [...dias.keys()].filter(d => !serie(d) && String(diaDaSemana(d)) === h.dia) : [];",
    "const hold = {...state.lessonReturns.hold}, datas = [];"],
  ['diz "horário livre" quando o outro aparelho manteve os dois', dois(9),
    "const mantido = [...ler().pares].some(",
    "const mantido = false && [...ler().pares].some("],
  ['manter os dois sem confirmar', tela(5),
    "if (!confirm('Manter ' +",
    "if (!1 && !confirm('Manter ' +"],
  ['a confirmação da aula não acompanha a mudança', tela(8),
    "if (Object.hasOwn(mapa, de)) { mapa[para] = mapa[de]; delete mapa[de]; }",
    "if (0) { mapa[para] = mapa[de]; delete mapa[de]; }"],
  ['sincronização abre janela sozinha', dois(2),
    "if (toque) mostrar(avisos[0].sid);",
    "if (1) mostrar(avisos[0].sid);"],
  ['a reposição toma o nome da aula cancelada', dois(10),
    "aula.id + '-r-' + p.dia",
    "aula.id + '-' + p.dia"],
];

if (process.env.DEFEITO) { // pré-carregado pela própria execução (node -r): troca o trecho na página já montada
  const [nome, , de, para] = DEFEITOS[Number(process.env.DEFEITO)], aplicar = L.aplicarCorrecao;
  L.aplicarCorrecao = function () {
    const r = aplicar.apply(this, arguments), html = r.files['professor.html']; if (html.split(de).length !== 2) throw Error('trecho fora do lugar: ' + nome);
    r.files['professor.html'] = html.replace(de, () => para); return r;
  };
} else (async () => {
  const [p, de] = (process.argv.includes('--parte') ? process.argv[process.argv.indexOf('--parte') + 1] : '1/1').split('/').map(Number), fila = [...DEFEITOS.keys()].filter(i => i % de === p - 1), saida = [];
  const provar = i => new Promise(fim => {
    const [nome, [arquivo, ...args]] = DEFEITOS[i], filho = spawn(process.execPath, ['-r', __filename, path.join(__dirname, arquivo), ...args], {env: {...process.env, DEFEITO: String(i)}}); let texto = '';
    filho.stdout.on('data', d => { texto += d; }); filho.stderr.on('data', d => { texto += d; });
    // Reprovar é a prova apontar a falha. Sair com erro sem apontar nada (trecho fora do lugar, navegador que não abriu) não vale.
    filho.on('close', codigo => { const falha = texto.split('\n').find(x => x.startsWith('FALHOU ')); saida[i] = {ok: codigo !== 0 && !!falha, linha: nome + ' → ' + [arquivo, ...args].join(' ') + (falha ? ': ' + falha.slice(7, 130) : '\n' + texto.slice(-400))}; fim(); });
  });
  await Promise.all([0, 1, 2].map(async () => { for (let i; (i = fila.shift()) !== undefined;) await provar(i); }));
  const feitos = saida.filter(Boolean), escaparam = feitos.filter(x => !x.ok); for (const x of feitos) console.log((x.ok ? 'OK     ' : 'PASSOU ') + x.linha);
  console.log(feitos.length - escaparam.length + '/' + feitos.length + ' defeitos propositais reprovados'); process.exit(escaparam.length ? 1 : 0);
})();
