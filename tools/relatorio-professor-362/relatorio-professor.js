// Relatório de interpretação da avaliação física para o PROFESSOR (bloco futuro ap-relatorio-professor de avaliacoes.html).
// Pedido do Tiago (07/12/2026): o PDF do professor deve explicar os resultados, cruzar os indicadores e trazer, em cada parte,
// uma explicação para ele ("Para você") e uma fala pronta para o aluno ("Para falar com o aluno").
// Regras determinísticas, sem IA, sem rede e sem DOM: a mesma avaliação gera sempre o mesmo texto.
// Limites aprovados pelo Tiago em 08/12/2026: índice de massa livre 25/27; diferença entre lados 2 cm; soma das dobras 4 mm;
// margem de 1 kg do limite inferior do IMC; gordura muito baixa = mais de 3 pontos abaixo da faixa atlética; muito alta = acima da faixa geral. A regra "dobra isolada" (R7) foi retirada: marcaria o padrão feminino normal.
// Entrada (números já calculados pela avaliação): ver interpretar(). Saída: objeto com resumo, alertas, indicadores, lados,
// evolução, roteiro e conclusão. Nada aqui grava, apaga ou envia dados.
(function (raiz) {
  'use strict';

  const LIMITES = Object.freeze({ ffmiAlto: 25, ffmiMuitoAlto: 27, ladosConferir: 2, dobrasRuido: 4, margemImcInferior: 1, tolSomaMassas: 0.1, poucoAbaixoFaixa: 3 });
  // Mesmas faixas do app (bodyFatReference e bmiReference de avaliacoes.html).
  const REFERENCIAS = Object.freeze({
    gordura: {
      male: { athlete: [6, 13], fitness: [14, 17], general: [18, 24] },
      female: { athlete: [14, 20], fitness: [21, 24], general: [25, 31] }
    },
    imcAdulto: { low: 18.5, high: 25, upperInclusive: false, faixa: '18,5 a menos de 25,0' },
    imcIdoso: { low: 22, high: 27, upperInclusive: true, faixa: '22 a 27 (60 anos ou mais, Ministério da Saúde)' }
  });
  const OBJETIVOS = {
    fatLoss: { rotulo: 'Reduzir gordura corporal', reducao: true, acompanhar: ['gordura estimada', 'soma das dobras', 'cintura', 'peso'] },
    competition: { rotulo: 'Preparação para competição', reducao: true, acompanhar: ['gordura estimada', 'soma das dobras', 'massa livre de gordura', 'peso'] },
    recomp: { rotulo: 'Recomposição corporal', reducao: true, acompanhar: ['massa livre de gordura', 'gordura estimada', 'soma das dobras', 'cintura'] },
    muscleGain: { rotulo: 'Ganhar massa muscular', reducao: false, acompanhar: ['massa livre de gordura', 'braço', 'coxa', 'cargas de treino', 'soma das dobras'] },
    performance: { rotulo: 'Melhorar desempenho', reducao: false, acompanhar: ['cargas e desempenho no treino', 'massa livre de gordura', 'peso'] },
    maintenance: { rotulo: 'Manter o resultado', reducao: false, acompanhar: ['peso', 'gordura estimada', 'cintura', 'soma das dobras'] }
  };
  const PARES = [['armLeft', 'armRight', 'Braço'], ['thighLeft', 'thighRight', 'Coxa'], ['calfLeft', 'calfRight', 'Panturrilha']];
  const PROTOCOLOS = { jp7: 'Jackson-Pollock de 7 dobras', jp3: 'Jackson-Pollock de 3 dobras' };

  const num = v => typeof v === 'number' && Number.isFinite(v);
  // Mesmo arredondamento do relatório (fmt de avaliacoes.html, Intl pt-BR): 42,65 kg vira 42,7 nos dois, e não 42,6 aqui.
  const fmt = (v, casas = 1) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v).replace(/^-0(,0+)?$/, '0$1');
  const sinal = (v, casas = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), casas);
  const dataBr = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : 'data não informada'; };
  const lista = itens => itens.length <= 1 ? (itens[0] || '') : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1];

  function refImc(idade) { return num(idade) && idade >= 60 ? REFERENCIAS.imcIdoso : REFERENCIAS.imcAdulto; }
  function statusImc(imc, ref) {
    if (imc < ref.low) return 'abaixo';
    if (ref.upperInclusive ? imc > ref.high : imc >= ref.high) return 'acima';
    return 'dentro';
  }
  function posicaoGordura(g, faixas) {
    if (g < faixas.athlete[0]) return 'abaixo da faixa atlética';
    if (g <= faixas.athlete[1]) return 'na faixa atlética';
    if (g <= faixas.fitness[1]) return 'na faixa fitness';
    if (g <= faixas.general[1]) return 'na faixa geral de referência';
    return 'acima da faixa geral de referência';
  }
  function comparavel(atual, anterior) {
    if (!anterior) return { sim: false, motivo: 'primeira avaliação' };
    if ((anterior.protocolo || 'jp7') !== (atual.protocolo || 'jp7')) return { sim: false, motivo: 'protocolo diferente' };
    if (anterior.sexo && atual.sexo && anterior.sexo !== atual.sexo) return { sim: false, motivo: 'equação diferente' };
    return { sim: true, motivo: '' };
  }

  // a = {sexo:'male'|'female', idade, objetivo, data, protocolo:'jp7'|'jp3', peso, altura (cm), imc, gordura (%), massaGorda,
  //      massaLivre, rcq, somaDobras, perimetros:{waist, hip, armLeft, ...}}; anterior: mesmo formato ou null.
  function interpretar(a, anterior) {
    const alertas = [], faltando = [];
    const h = num(a.altura) ? a.altura / 100 : null;
    const faixas = REFERENCIAS.gordura[a.sexo] || null;
    const ref = refImc(a.idade);
    const obj = OBJETIVOS[a.objetivo] || null;
    const per = a.perimetros || {};
    const add = (id, nivel, titulo, texto, paraVoce, paraAluno) => alertas.push({ id, nivel, titulo, texto, paraVoce, paraAluno: paraAluno || null });
    for (const [campo, nome] of [['peso', 'peso'], ['altura', 'altura'], ['idade', 'idade'], ['gordura', 'gordura estimada (dobras)'], ['massaLivre', 'massa livre de gordura'], ['massaGorda', 'massa gorda']]) if (!num(a[campo])) faltando.push(nome);
    if (!faixas) faltando.push('sexo da equação');
    if (!num(per.waist)) faltando.push('cintura');
    if (!num(per.hip)) faltando.push('quadril');

    const imc = num(a.imc) ? a.imc : (num(a.peso) && h ? a.peso / (h * h) : null);
    const pesoMin = h ? ref.low * h * h : null, pesoMax = h ? ref.high * h * h : null;
    const stImc = num(imc) ? statusImc(imc, ref) : null;
    const ffmi = num(a.massaLivre) && h ? a.massaLivre / (h * h) : null;
    // as faixas são comparadas com a gordura como ela aparece no relatório (1 casa), para o texto nunca se contradizer
    const g = num(a.gordura) ? Math.round(a.gordura * 10) / 10 : null;

    // R1: referência de peso do IMC × massa livre de gordura
    if (num(a.massaLivre) && num(pesoMax) && stImc === 'acima' && a.massaLivre >= pesoMax) {
      const dif = a.massaLivre - pesoMax;
      const relacao = dif < 0.05 ? 'coincide com a massa livre de gordura estimada' : `fica ${fmt(dif)} kg abaixo da massa livre de gordura estimada`;
      add('R1', 'conferir', 'Referência de peso do IMC × massa livre de gordura',
        `A referência de peso calculada pelo IMC (abaixo de ${fmt(pesoMax)} kg) ${relacao} nesta avaliação (${fmt(a.massaLivre)} kg). A referência do IMC não foi adotada como meta individual. Os resultados precisam ser interpretados em conjunto, e as medidas e os cálculos devem ser conferidos antes de estabelecer uma meta.`,
        'Isso não quer dizer que alguma medida está errada. O IMC só usa peso e altura e não separa músculo de gordura. Antes de falar em meta de peso, confira peso, altura e dobras e use a gordura estimada como referência principal.',
        `Pela conta do IMC, o peso de referência para a sua altura ficaria abaixo de ${fmt(pesoMax)} kg, mas só a sua massa livre de gordura já é estimada em ${fmt(a.massaLivre)} kg. Por isso essa conta não serve como meta para você.`);
    }
    // R2: massa gorda + massa livre = peso
    if (num(a.massaGorda) && num(a.massaLivre) && num(a.peso) && Math.abs(a.massaGorda + a.massaLivre - a.peso) > LIMITES.tolSomaMassas + 1e-9) {
      add('R2', 'conferir', 'Massas não fecham com o peso',
        `Massa gorda (${fmt(a.massaGorda)} kg) + massa livre (${fmt(a.massaLivre)} kg) = ${fmt(a.massaGorda + a.massaLivre)} kg, mas o peso informado é ${fmt(a.peso)} kg.`,
        'Os três valores saem do mesmo cálculo e deveriam fechar. Se o peso foi alterado depois do cálculo, recalcule a avaliação antes de usar o relatório.');
    }
    // R3: índice de massa livre de gordura (só olha para cima)
    if (num(ffmi) && ffmi >= LIMITES.ffmiAlto) {
      const muito = ffmi >= LIMITES.ffmiMuitoAlto;
      add('R3', 'conferir', `Índice de massa livre ${muito ? 'muito alto' : 'alto'}`,
        `O índice de massa livre de gordura (massa livre ÷ altura²) é ${fmt(ffmi)} kg/m², um valor ${muito ? 'muito alto' : 'alto'}.`,
        'Valores assim aparecem em pessoas muito musculosas, mas também quando peso, altura ou dobras foram medidos com imprecisão. O relatório não aponta a causa: repita as medidas principais antes de interpretar.');
    }
    // R4: IMC acima da faixa com gordura na faixa atlética ou abaixo
    if (stImc === 'acima' && faixas && num(g) && g <= faixas.athlete[1]) {
      add('R4', 'info', 'IMC acima da faixa com gordura baixa',
        `O IMC (${fmt(imc, 2)}) fica acima da faixa (${ref.faixa}), mas a gordura estimada (${fmt(a.gordura)}%) está ${posicaoGordura(g, faixas)} (${faixas.athlete[0]}–${faixas.athlete[1]}%).`,
        'O IMC não diferencia músculo de gordura. Não use o IMC sozinho para tirar conclusões sobre este aluno.',
        'O IMC é uma conta simples de peso e altura e não separa músculo de gordura. Por isso olhamos também a gordura estimada, as medidas e as dobras.');
    }
    // R5: objetivo × resultado
    if (!obj) {
      add('R5', 'conferir', 'Objetivo não informado', 'A avaliação não tem objetivo principal registrado.', 'Sem objetivo, os cenários e o acompanhamento ficam genéricos. Registre o objetivo combinado com o aluno.');
    } else if (faixas && num(g)) {
      if (obj.reducao && g <= faixas.athlete[1]) {
        const onde = g < faixas.athlete[0] ? 'abaixo' : 'dentro';
        add('R5', 'atencao', 'Objetivo de redução com gordura já baixa',
          `O objetivo é "${obj.rotulo}", mas a gordura estimada (${fmt(a.gordura)}%) já está ${onde} da faixa atlética (${faixas.athlete[0]}–${faixas.athlete[1]}%). Por isso os cenários de competição e fitness mantêm o valor atual: não há redução automática a calcular.`,
          'Reduzir mais gordura passa a ser uma decisão profissional, não uma consequência da conta. A faixa atlética é só uma referência. Vale conversar com o aluno sobre o que ele quer melhorar.',
          `Sua gordura estimada (${fmt(a.gordura)}%) já está ${onde} da faixa de referência atlética. Em vez de buscar reduzir mais, vamos conversar sobre o que você quer melhorar e como acompanhar.`);
      } else if (a.objetivo === 'muscleGain') {
        add('R5', 'info', 'Objetivo de ganho de massa',
          'Para ganhar massa muscular, cenários de redução de gordura não se aplicam. O acompanhamento mais útil é: massa livre de gordura estimada, braço, coxa, cargas de treino e soma das dobras.',
          'Para este objetivo, o peso pode subir e isso não é problema por si. Olhe se a massa livre e os perímetros de braço e coxa acompanham, e se a soma das dobras não sobe junto.',
          'Como seu foco é ganhar massa muscular, vamos acompanhar a massa livre de gordura, o braço, a coxa e as cargas, e não só o peso da balança.');
      }
      if (g < faixas.athlete[0]) {
        const pouco = faixas.athlete[0] - g <= LIMITES.poucoAbaixoFaixa;
        add('R5b', pouco ? 'info' : 'conferir', pouco ? 'Gordura um pouco abaixo da faixa atlética' : 'Gordura bem abaixo da faixa atlética',
          `A gordura estimada (${fmt(a.gordura)}%) está ${pouco ? 'um pouco ' : ''}abaixo da faixa atlética de referência (${faixas.athlete[0]}–${faixas.athlete[1]}%).`,
          pouco ? 'A estimativa por dobras tem margem de erro de alguns pontos percentuais. Uma diferença pequena assim não deve ser tratada como achado isolado.'
            : 'Pode ser erro de medida ou uma pessoa muito magra mesmo. Meça as dobras de novo e confira se a equação é masculina ou feminina. Se o resultado se repetir, é característica da pessoa.');
      }
      // R12: gordura acima da faixa geral: dobras menos precisas, acompanhar por cintura e peso (aprovado pelo Tiago em 08/12/2026)
      if (g > faixas.general[1]) {
        add('R12', 'info', 'Gordura muito alta: dobras menos precisas',
          `A gordura estimada (${fmt(g)}%) está acima da faixa geral de referência (${faixas.general[0]}–${faixas.general[1]}%).`,
          'Em pessoas com muita gordura, as dobras ficam difíceis de pinçar e o resultado é menos preciso. Não é erro seu. Para acompanhar a evolução, use principalmente a cintura e o peso.',
          'Para acompanhar sua evolução, vamos olhar principalmente a cintura e o peso, que neste caso mostram melhor as mudanças.');
      }
    }
    // R6: diferença entre lados (sempre mostrada; "conferir" a partir de 2 cm)
    const lados = [];
    for (const [esq, dir, nome] of PARES) {
      if (!num(per[esq]) || !num(per[dir])) continue;
      const dif = Math.abs(per[esq] - per[dir]);
      const conferir = dif >= LIMITES.ladosConferir - 1e-9;
      lados.push({ medida: nome, esquerdo: per[esq], direito: per[dir], diferenca: Math.round(dif * 10) / 10, conferir });
      if (conferir) add('R6', 'conferir', `${nome}: diferença entre lados`,
        `${nome} esquerdo ${fmt(per[esq])} cm e direito ${fmt(per[dir])} cm: diferença de ${fmt(dif)} cm.`,
        'Repita a medida nos dois lados, no mesmo ponto. A diferença sozinha não indica desequilíbrio muscular.');
    }
    // R11: peso perto do limite inferior do IMC (ou abaixo dele)
    if (num(a.peso) && num(pesoMin)) {
      const margem = a.peso - pesoMin;
      if (margem < 0) add('R11', 'atencao', 'Peso abaixo da faixa do IMC',
        `O peso (${fmt(a.peso)} kg) está ${fmt(-margem)} kg abaixo do limite inferior da faixa do IMC (${fmt(pesoMin)} kg).`,
        'Considere isso no plano, principalmente se o objetivo envolve perder peso. O IMC é referência, não diagnóstico.');
      else if (margem < LIMITES.margemImcInferior) add('R11', 'atencao', 'Peso perto do limite inferior do IMC',
        `O peso (${fmt(a.peso)} kg) está ${fmt(margem)} kg acima do limite inferior da faixa do IMC (${fmt(pesoMin)} kg).`,
        `Uma pequena queda de peso leva o aluno para a faixa de baixo peso pelo IMC.${a.objetivo === 'muscleGain' ? ' Com objetivo de ganhar massa muscular, isso reforça a atenção ao ganho de peso na forma de massa livre.' : ''}`,
        'Seu peso está dentro da faixa pelo IMC, mas perto do limite inferior. Vamos acompanhar para o peso não cair.');
    }
    // R9 e R8: comparação com a avaliação anterior
    const comp = comparavel(a, anterior);
    let evolucao = { disponivel: false, motivo: comp.motivo, linhas: [], leitura: [] };
    if (anterior) {
      if (!comp.sim) add('R9', 'conferir', 'Comparação limitada',
        (comp.motivo === 'equação diferente'
          ? `A avaliação anterior (${dataBr(anterior.data)}) usou a equação ${anterior.sexo === 'male' ? 'masculina' : 'feminina'} e esta usa a ${a.sexo === 'male' ? 'masculina' : 'feminina'}.`
          : `A avaliação anterior (${dataBr(anterior.data)}) usou ${PROTOCOLOS[anterior.protocolo || 'jp7'] || 'outro protocolo'} e esta usa ${PROTOCOLOS[a.protocolo || 'jp7'] || 'outro protocolo'}.`)
          + ' Gordura estimada, massas e soma das dobras não são comparáveis entre as duas.',
        'Compare só peso e perímetros. Para voltar a comparar a composição, mantenha o mesmo protocolo e os mesmos pontos de coleta.');
      const linhas = [];
      const linha = (nome, ant, atu, unidade, casas, so) => { if (num(ant) && num(atu)) linhas.push({ indicador: nome, anterior: ant, atual: atu, variacao: Math.round((atu - ant) * 10 ** casas) / 10 ** casas, unidade, comparavel: so ? comp.sim : true }); };
      linha('Peso', anterior.peso, a.peso, 'kg', 1, false);
      linha('Gordura estimada', anterior.gordura, a.gordura, 'pontos percentuais', 1, true);
      linha('Massa gorda estimada', anterior.massaGorda, a.massaGorda, 'kg', 1, true);
      linha('Massa livre estimada', anterior.massaLivre, a.massaLivre, 'kg', 1, true);
      linha('Cintura', (anterior.perimetros || {}).waist, per.waist, 'cm', 1, false);
      linha('Soma das dobras', anterior.somaDobras, a.somaDobras, 'mm', 1, true);
      const leitura = [`Comparação entre ${dataBr(anterior.data)} e ${dataBr(a.data)}. São mudanças medidas, não conclusões: mudança de peso ou de perímetro não indica sozinha ganho de músculo ou perda de gordura.`];
      if (comp.sim && num(anterior.somaDobras) && num(a.somaDobras)) {
        const d = a.somaDobras - anterior.somaDobras;
        if (Math.abs(d) < LIMITES.dobrasRuido) {
          add('R8', 'info', 'Variação pequena nas dobras',
            `A soma das dobras variou ${fmt(Math.abs(d))} mm (de ${fmt(anterior.somaDobras)} para ${fmt(a.somaDobras)} mm), dentro do que pode ser apenas variação da técnica de medida.`,
            'Não trate essa diferença como mudança real. Uma tendência só aparece com mais avaliações no mesmo protocolo.',
            'A mudança nas dobras foi pequena e pode ser só variação da medida. Precisamos de mais avaliações para ver a tendência.');
          leitura.push(`A soma das dobras mudou ${sinal(d)} mm, variação pequena que pode ser da técnica de medida.`);
        } else leitura.push(`A soma das dobras mudou ${sinal(d)} mm, acima do que costuma ser variação da técnica (${LIMITES.dobrasRuido} mm).`);
      }
      if (!comp.sim) leitura.push('Gordura, massas e soma das dobras não entram na comparação por causa da mudança de protocolo ou de equação.');
      evolucao = { disponivel: linhas.length > 0, motivo: comp.sim ? '' : comp.motivo, linhas, leitura };
    }
    // R10: RCQ sem classificação de risco
    if (num(a.rcq)) add('R10', 'info', 'Relação cintura-quadril', `RCQ de ${fmt(a.rcq, 2)}. A razão descreve a distribuição das medidas e não classifica, sozinha, o risco clínico.`, 'Use a RCQ para comparar o mesmo aluno ao longo do tempo, não para classificá-lo.');
    if (faltando.length) add('DADOS', 'conferir', 'Dados ausentes', `Faltam: ${lista(faltando)}.`, 'As regras que dependem desses dados não foram aplicadas. Complete a avaliação para ter a leitura completa.');

    const indicadores = montarIndicadores(a, { imc, ref, stImc, faixas, ffmi, per });
    const resumo = montarResumo(a, anterior, comp, { imc, stImc, ref, faixas, obj, alertas, faltando });
    const roteiro = montarRoteiro(a, anterior, comp, { obj, alertas, evolucao, per });
    const conclusao = {
      sintese: resumo.oQueMostra,
      conferencias: alertas.filter(x => x.nivel === 'conferir').map(x => x.texto),
      acompanhamento: obj ? obj.acompanhar.slice() : ['peso', 'gordura estimada', 'cintura', 'soma das dobras'],
      devolutiva: roteiro.map(p => p.paraAluno).filter(Boolean).join(' ')
    };
    return { versao: 1, modo: anterior ? 'reavaliacao' : 'ponto-inicial', resumo, alertas, indicadores, lados, evolucao, roteiro, conclusao };
  }

  function montarIndicadores(a, c) {
    const out = [];
    const ind = (id, nome, valor, unidade, significado, interpretacao, limitacao, paraAluno) => { if (num(valor)) out.push({ id, nome, valor, unidade, significado, interpretacao, limitacao, paraAluno }); };
    if (num(a.peso)) ind('peso', 'Peso corporal', a.peso, 'kg', 'Massa total do corpo: músculo, gordura, ossos, órgãos e água.',
      `${fmt(a.peso)} kg${num(a.altura) ? ` com estatura de ${fmt(a.altura, 0)} cm` : ''}.`, 'Sozinho, não mostra o que mudou na composição do corpo.',
      `Seu peso hoje é ${fmt(a.peso)} kg. Vamos olhar o peso junto com as medidas e as dobras.`);
    if (num(c.imc)) ind('imc', 'IMC', Math.round(c.imc * 100) / 100, 'kg/m²', 'Peso dividido pela altura ao quadrado.',
      `${fmt(c.imc, 2)}: ${c.stImc} da faixa de referência (${c.ref.faixa}).`, 'Não separa músculo de gordura; serve como referência geral, não como meta.',
      `Seu IMC é ${fmt(c.imc, 2)}. É uma conta de peso e altura que não diferencia músculo de gordura.`);
    if (c.faixas) ind('gordura', 'Gordura estimada', a.gordura, '%', 'Estimativa da proporção de gordura no peso, calculada pelas dobras (Jackson-Pollock) e pela conversão de Siri.',
      num(a.gordura) ? `${fmt(a.gordura)}%, ${posicaoGordura(Math.round(a.gordura * 10) / 10, c.faixas)} (atlética ${c.faixas.athlete[0]}–${c.faixas.athlete[1]}%, fitness ${c.faixas.fitness[0]}–${c.faixas.fitness[1]}%).` : '',
      'É uma estimativa com margem de erro de alguns pontos percentuais e depende da técnica de medida.',
      num(a.gordura) ? `Sua gordura estimada é ${fmt(a.gordura)}%. É uma estimativa, por isso vamos comparar sempre do mesmo jeito.` : '');
    if (num(a.massaGorda)) ind('massaGorda', 'Massa gorda estimada', a.massaGorda, 'kg', 'Quantos quilos do peso são gordura, pela estimativa.', `${fmt(a.massaGorda)} kg.`, 'Herda a margem de erro da gordura estimada.', null);
    if (num(a.massaLivre)) ind('massaLivre', 'Massa livre de gordura estimada', a.massaLivre, 'kg', 'Tudo o que não é gordura: músculos, ossos, órgãos e água. Não é só músculo.',
      `${fmt(a.massaLivre)} kg${num(c.ffmi) ? `; índice de massa livre ${fmt(c.ffmi)} kg/m²` : ''}.`, 'Mudanças podem vir de água e glicogênio, não só de músculo.',
      `Sua massa livre de gordura estimada é ${fmt(a.massaLivre)} kg; ela inclui músculo, ossos e água.`);
    if (num(a.rcq)) ind('rcq', 'Relação cintura-quadril', a.rcq, '', 'Cintura dividida pelo quadril.', `${fmt(a.rcq, 2)}.`, 'Não é diagnóstico isolado.', null);
    if (num(a.somaDobras)) ind('somaDobras', 'Soma das dobras', a.somaDobras, 'mm', 'Soma da espessura das dobras de gordura medidas no protocolo.',
      `${fmt(a.somaDobras)} mm no protocolo ${PROTOCOLOS[a.protocolo || 'jp7'] || 'informado'}.`, 'Só compare com avaliações do mesmo protocolo e dos mesmos pontos.',
      `A soma das suas dobras é ${fmt(a.somaDobras)} mm; é um dos melhores números para comparar nas próximas avaliações.`);
    ind('cintura', 'Cintura', c.per.waist, 'cm', 'Perímetro da cintura.', num(c.per.waist) ? `${fmt(c.per.waist)} cm.` : '', 'Varia com respiração, alimentação e ponto de medida.',
      num(c.per.waist) ? `Sua cintura mede ${fmt(c.per.waist)} cm; vamos medir no mesmo ponto na próxima.` : null);
    return out;
  }

  function montarResumo(a, anterior, comp, c) {
    const oQueMostra = [];
    if (num(a.gordura) && num(a.massaGorda) && num(a.massaLivre)) oQueMostra.push(`Gordura estimada de ${fmt(a.gordura)}% (${fmt(a.massaGorda)} kg de massa gorda e ${fmt(a.massaLivre)} kg de massa livre de gordura).`);
    if (num(a.peso) && num(c.imc)) oQueMostra.push(`Peso de ${fmt(a.peso)} kg e IMC de ${fmt(c.imc, 2)} (${c.stImc} da faixa de referência).`);
    oQueMostra.push(anterior ? (comp.sim ? `Reavaliação comparável com ${dataBr(anterior.data)}.` : `Reavaliação com comparação limitada: ${comp.motivo}.`) : 'Esta avaliação é o ponto inicial: ainda não há evolução para comparar.');
    const conferir = c.alertas.filter(x => x.nivel === 'conferir').map(x => x.titulo);
    const naoConcluir = ['As estimativas por dobras têm margem de erro e dependem da técnica de medida.', 'Mudança de perímetro não indica sozinha ganho de músculo ou perda de gordura.'];
    if (!anterior) naoConcluir.unshift('Ainda não dá para falar em melhora ou piora: é a primeira avaliação.');
    return {
      objetivo: c.obj ? c.obj.rotulo : 'não informado', protocolo: PROTOCOLOS[a.protocolo || 'jp7'] || 'não informado', data: dataBr(a.data),
      oQueMostra, conferir, naoConcluir, acompanhar: c.obj ? c.obj.acompanhar.slice() : ['peso', 'gordura estimada', 'cintura', 'soma das dobras']
    };
  }

  function montarRoteiro(a, anterior, comp, c) {
    const passos = [];
    const passo = (titulo, paraVoce, paraAluno) => passos.push({ titulo, paraVoce, paraAluno: paraAluno || null });
    let principal;
    if (!anterior) principal = num(a.gordura) && num(a.massaGorda) && num(a.massaLivre)
      ? `Esta avaliação é nosso ponto de partida. Sua gordura estimada é ${fmt(a.gordura)}%: ${fmt(a.massaGorda)} kg de gordura e ${fmt(a.massaLivre)} kg de massa livre de gordura, que inclui músculos, ossos, órgãos e água.`
      : 'Esta avaliação é nosso ponto de partida.';
    else {
      const l = c.evolucao.linhas.filter(x => x.comparavel);
      const unidade = x => x.unidade !== 'pontos percentuais' ? x.unidade : (Math.abs(x.variacao) === 1 ? 'ponto percentual' : 'pontos percentuais');
      const partes = l.filter(x => ['Peso', 'Gordura estimada', 'Cintura'].includes(x.indicador)).map(x => `${x.indicador.toLowerCase()} ${sinal(x.variacao)} ${unidade(x)}`);
      const r8 = c.alertas.find(x => x.id === 'R8');
      principal = `Comparando com a avaliação de ${dataBr(anterior.data)}: ${partes.length ? lista(partes) : 'não há medidas comparáveis'}.${r8 ? ' ' + r8.paraAluno : ''}`;
    }
    passo('Resultado principal', anterior ? 'Comece pelas diferenças medidas, com as datas. Não diga ainda o que causou a mudança.' : 'Deixe claro que é o ponto de partida: não fale em melhora nem piora.', principal);
    passo('Indicadores que ajudam a entender', 'Explique que nenhum número sozinho conta a história: peso, dobras, cintura e gordura estimada se complementam.',
      `O peso sozinho não mostra o que mudou no corpo, por isso olhamos também ${lista([num(a.somaDobras) ? `as dobras (${fmt(a.somaDobras)} mm)` : null, num(c.per.waist) ? `a cintura (${fmt(c.per.waist)} cm)` : null, 'a gordura estimada'].filter(Boolean))}.`);
    // IMC: R1 já explica tudo o que R4 diria ao aluno; não repetir
    const alerta = id => c.alertas.find(x => x.id === id && x.paraAluno);
    const imcAluno = alerta('R1') || alerta('R4');
    passo('Resultados que parecem contraditórios', imcAluno ? 'Leia antes os alertas desta avaliação: eles explicam por que alguns números parecem não combinar.' : 'Nenhum resultado contraditório foi identificado nesta avaliação.',
      imcAluno ? imcAluno.paraAluno : null);
    // objetivo: quando a regra R5 ou R11 tem algo a dizer, a fala vem delas (evita dizer "reduzir gordura" para quem já está na faixa atlética)
    const objAluno = [alerta('R5'), alerta('R11'), alerta('R12')].filter(Boolean).map(x => x.paraAluno);
    passo('Relação com o objetivo', c.obj ? `Objetivo registrado: ${c.obj.rotulo}. Ligue os números ao que o aluno quer${objAluno.length ? ' e use os alertas de objetivo desta avaliação' : ''}.` : 'O objetivo não foi registrado; combine com o aluno antes de definir metas.',
      objAluno.length ? objAluno.join(' ') : (c.obj ? `Como seu objetivo é ${c.obj.rotulo.toLowerCase()}, os números mais importantes para você são: ${lista(c.obj.acompanhar)}.` : null));
    passo('O que vamos acompanhar', 'Feche dizendo o que será comparado e quando.', `Na próxima avaliação vamos comparar os mesmos pontos, com o mesmo método, para ver se os resultados caminham na direção do seu objetivo.`);
    return passos;
  }

  const api = { interpretar, LIMITES, REFERENCIAS, OBJETIVOS };
  raiz.ApRelatorioProfessor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
