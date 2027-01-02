/* 1.12.436: desenho dos músculos no corpo, com as partes de cada um. Mesmo texto no app do professor (cadastro do exercício) e no do aluno (aba Músculos). Só desenha: não lê nem grava dados. */
(function () {
  'use strict';
  const arte = window.APMusculosArte || window.APWorkoutMuscleArt;
  if (!arte) return;
  // Nome do músculo no cadastro -> regiões. A ordem não importa: um exercício pode ter mais de um músculo.
  const NOMES = [
    [/peit|pector/, ['chest']], [/dorsa/, ['lats']], [/\bcostas\b/, ['lats', 'upper_back', 'lower_back']], [/trapezio|romboid/, ['upper_back']],
    [/lombar/, ['lower_back']], [/coluna toracica/, ['coluna']], [/coluna(?! toracica)/, ['coluna', 'lower_back']], [/cervical|pescoco/, ['pescoco']],
    [/ombro|deltoid/, ['shoulders']], [/biceps(?! femoral)/, ['biceps']], [/triceps/, ['triceps']], [/antebraco/, ['forearms']],
    [/abdom|\bcore\b/, ['abs', 'obliques']], [/obliquo/, ['obliques']], [/quadriceps|anterior(?:es)? (?:da |de )?coxa/, ['quads']],
    [/posterior(?:es)? (?:da |de )?coxa|isquio|femora/, ['hamstrings']], [/glute/, ['glutes']], [/panturrilh|gastrocnemio|soleo/, ['calves']],
    [/adutor/, ['adutores']], [/flexor(?:es)? do quadril/, ['quadril']], [/^(?!.*flexor).*quadril/, ['quadril', 'glutes']], [/tornozelo/, ['tornozelo']],
    [/inferiores|\bpernas?\b/, ['quads', 'hamstrings', 'glutes', 'calves']], [/superiores/, ['chest', 'lats', 'upper_back', 'shoulders', 'biceps', 'triceps']]];
  // Região -> [nome na tela, nome no campo "Grupo muscular"]
  const REGIOES = {
    chest: ['Peito', 'Peito'], shoulders: ['Ombros', 'Ombros'], biceps: ['Bíceps', 'Bíceps'], triceps: ['Tríceps', 'Tríceps'], forearms: ['Antebraço', 'Antebraço'],
    abs: ['Abdômen', 'Abdômen'], obliques: ['Oblíquos', 'Abdômen'], serratil: ['Serrátil', 'Abdômen'], lats: ['Dorsal', 'Dorsal'], upper_back: ['Trapézio', 'Trapézio'], lower_back: ['Lombar', 'Lombar'],
    coluna: ['Coluna torácica', 'Coluna torácica'], pescoco: ['Pescoço', 'Cervical'], quads: ['Quadríceps', 'Quadríceps'], hamstrings: ['Posterior de coxa', 'Posterior de coxa'],
    glutes: ['Glúteos', 'Glúteos'], adutores: ['Adutores', 'Adutores'], quadril: ['Flexores do quadril', 'Flexores do quadril'], calves: ['Panturrilhas', 'Panturrilhas'], tibial: ['Tibial anterior', 'Tornozelo'], tornozelo: ['Tornozelo', 'Tornozelo']};
  // Regiões que a arte dos cartões não tem. Metade esquerda; a direita é o espelho em volta do eixo do corpo.
  const EXTRAS = {
    male: {eixo: 180.7,
      front: {quadril: 'M138 234L148 243L160 254L165 262L160 270L154 262L147 256L139 262L133.5 256Z', tornozelo: 'M130.5 478H145L146 490L144.5 501H128L130.5 490Z',
        tibial: 'M126 386C129 391 130.6 400 131.2 412L132.4 432L134.4 454L136 473L133.6 473L129.6 454L125.6 434C123.4 422 122.6 408 123.4 398C124 393 125 389 126 386Z', soleo: 'M141 425L144.5 433L148.8 442.5L147.3 453L145.6 466L142.6 476L141.4 455Z'},
      back: {pescoco: 'M178 60C174 59 169 60 167.5 63L163.5 66V80L156 86L166 88L178 84Z', tornozelo: 'M129.5 482H143L143.5 500L142.5 511L130 509L129 502L130.5 490Z'}},
    female: {eixo: 181.5,
      front: {quadril: 'M145 239L154 248L163 258L167 264L162 272L156 264L150 255L143 262L139 256Z', tornozelo: 'M138.5 480H151.5L153 492L152.5 503H137L137.5 492Z',
        tibial: 'M137 389C139.5 394 141 402 141.6 412L142.4 432L143.4 452L144.6 474L142 474L138 455L134 437C132.4 426 132.2 411 133 402C134 396 135.4 392 137 389Z', soleo: 'M150 426L153 436L155.6 443.5L156.4 445L154.6 456L152.4 468L150.4 476L149.4 455Z'},
      back: {pescoco: 'M178.5 75C174 74 169 75 167.5 78L166 82L167 98L160 103L170 104L178.5 100Z', tornozelo: 'M137.5 482H147L147.5 500L146 511L138 509L137.5 502L138.5 490Z'}}};
  // Linhas que dividem um músculo (metade esquerda; a direita é o espelho). As do peito, do ombro, do tríceps e do trapézio são aproximadas: o desenho não tem risco ali.
  const CORTES = {male: {peitoCima: 'M113.1 103.1L181 103.1L181 120.3L165.8 120.9L150.6 122.8L137.4 125.8L125.3 129.5L113.1 130.5Z', peitoMeio: 'M113.1 130.5L125.3 129.5L137.4 125.8L150.6 122.8L165.8 120.9L181 120.3L181 139.2L165.8 139.2L151.6 138.2L137.4 135.7L124.3 133.3L113.1 132.3Z', peitoBaixo: 'M113.1 132.3L124.3 133.3L137.4 135.7L151.6 138.2L165.8 139.2L181 139.2L181 157.8L113.1 157.8Z', ombroFrente: 'M143.5 101.1L155.7 101.1L113.1 147.7L100.9 147.7L105 134.5L113.1 123.4L125.3 113.2Z', ombroLado: 'M143.5 101.1L125.3 113.2L113.1 123.4L105 134.5L100.9 147.7L74.6 147.7L74.6 95Z', quadsReto: 'M146.9 255.5L140 266.3L132.4 274.9L129.6 286.8L129.6 306.3L132.4 324.7L137.2 346.3L141.1 346.3L144.3 330.1L150.8 310.6L154.7 295.9L151.9 278.2L148.4 260.9Z', quadsLateral: 'M125.9 279.3L132.4 274.9L129.6 286.8L129.6 306.3L132.4 324.7L137.2 346.3L132.4 364.7L113 360.4L113 286.8Z', quadsMedial: 'M154.9 297.6L159.2 310.6L162.7 330.1L163.8 364.7L142.2 364.7L143.2 336.6L150.8 312.8Z', adutores: 'M161.6 252.2L181.1 278.2L181.1 317.1L165.9 336.6L163.4 314.9L161.4 297.6L158.8 278.2L157.9 263.1Z', trapCima: 'M105 34.5L181 34.5L181 111.1L105 111.1Z', trapBaixo: 'M105 111.1L181 111.1L181 176.4L105 176.4Z', costasFora: 'M121 114L109 124L101 140L85 145L85 100Z', costasDentro: 'M121 114L109 124L101 140L98 150L150 150L150 100Z', tricLonga: 'M120 125L116 140L110 160L106 195L140 195L140 125Z', tricLateral: 'M120 125L116 140L110 160L106 195L60 195L60 125Z', hamFora: 'M111.9 282.1L149.1 282.1L146.4 304L144 330.8L143 345.4L131.4 386.7L111.9 386.7Z', hamDentro: 'M149.1 282.1L181.2 274.8L181.2 386.7L131.4 386.7L143 345.4L144 330.8L146.4 304Z'},
    female: {peitoCima: 'M120 100L185 100L185 134.5L172 135L160 136.5L149 139L139 143L120 144Z', peitoMeio: 'M120 144L139 143L149 139L160 136.5L172 135L185 134.5L185 153L172 153L160 152L149 150L139 147.5L120 147Z', peitoBaixo: 'M120 147L139 147.5L149 150L160 152L172 153L185 153L185 175L120 175Z', ombroFrente: 'M147 110L160 110L160 165L115 165L124 148L131 134L138 125Z', ombroLado: 'M147 110L138 125L131 134L124 148L115 165L105 165L105 110Z', quadsReto: 'M147 248L141 265L137 283L137 300L139 318L145 342L149 352L153 342L158 326L164 306L162 293L156 278L152 262Z', quadsLateral: 'M133 281L137 283L137 300L139 318L145 342L147 375L120 375L120 288Z', quadsMedial: 'M164 307L168 325L170 345L168 385L150 385L152 345L158 328Z', adutores: 'M155 246L185 275L185 310L172 334L170 314L167 292L162 276L157 262Z', trapCima: 'M100 60L181 60L181 120L100 120Z', trapBaixo: 'M100 120L181 120L181 190L100 190Z', costasFora: 'M140 110L129 127L120 145L117 160L100 160L100 110Z', costasDentro: 'M140 110L129 127L120 145L117 160L165 160L165 110Z', tricLonga: 'M133 140L129 155L123.5 173L122 205L150 205L150 140Z', tricLateral: 'M133 140L129 155L123.5 173L122 205L95 205L95 140Z', hamFora: 'M154 285L151 310L149 330L147 345L147 385L120 385L120 285Z', hamDentro: 'M154 285L151 310L149 330L147 345L147 385L181 385L181 275Z'}};
  // De onde sai cada região e cada parte: [máscara da arte ou extra, pedaços dela (vazio = toda), linha de corte]. Duas colunas: homem e mulher.
  const so = (vista, arte, h, m = h, corte) => ({male: {[vista]: [[arte, h, corte]]}, female: {[vista]: [[arte, m, corte]]}}), corte = (vista, arte, c) => so(vista, arte, null, null, c);
  const mais = (...l) => { const r = {male: {}, female: {}}; for (const x of l) for (const s of ['male', 'female']) for (const v of Object.keys(x[s])) r[s][v] = [...(r[s][v] || []), ...x[s][v]]; return r; };
  const flanco = so('back', 'lower_back', [0, 3], [0, 1]);
  const ONDE = {serratil: so('front', 'obliques', [0, 1, 2, 3, 5, 13, 14, 15, 16, 17], [8, 9, 10, 11, 12, 13, 14, 15, 16]), obliques: mais(so('front', 'obliques', [4, 6, 7, 8, 9, 10, 11, 12], [0, 1, 2, 3, 4, 5, 6, 7]), flanco), lower_back: so('back', 'lower_back', [1, 2], [2, 3]), adutores: corte('front', 'quads', 'adutores'),
    peitoCima: corte('front', 'chest', 'peitoCima'), peitoMeio: corte('front', 'chest', 'peitoMeio'), peitoBaixo: corte('front', 'chest', 'peitoBaixo'),
    ombroFrente: corte('front', 'shoulders', 'ombroFrente'), ombroLado: mais(corte('front', 'shoulders', 'ombroLado'), corte('back', 'shoulders', 'costasFora')), ombroTras: corte('back', 'shoulders', 'costasDentro'),
    tricepsLonga: corte('back', 'triceps', 'tricLonga'), tricepsLateral: corte('back', 'triceps', 'tricLateral'), absCima: so('front', 'abs', [0, 1, 2, 3, 4, 5], [2, 3, 4, 5, 6, 7, 8]), absBaixo: so('front', 'abs', [6, 7], [0, 1]),
    trapezioCima: mais(so('front', 'upper_back', null), corte('back', 'upper_back', 'trapCima')), trapezioBaixo: corte('back', 'upper_back', 'trapBaixo'), dorsal: so('back', 'lats', [0, 3], [0, 1]), redondo: so('back', 'lats', [1, 2], [2, 3]),
    quadsReto: corte('front', 'quads', 'quadsReto'), quadsLateral: corte('front', 'quads', 'quadsLateral'), quadsMedial: corte('front', 'quads', 'quadsMedial'), posteriorFora: corte('back', 'hamstrings', 'hamFora'), posteriorDentro: corte('back', 'hamstrings', 'hamDentro'),
    gluteoMaximo: so('back', 'glutes', [0, 3], [0, 1]), gluteoMedio: so('back', 'glutes', [1, 2], [2, 3]), panturrilhaFora: so('back', 'calves', [0, 2], [1, 3]), panturrilhaDentro: mais(so('front', 'calves', null), so('back', 'calves', [1, 3], [0, 2])), soleo: so('front', 'soleo', null)};
  ONDE.quads = mais(ONDE.quadsReto, ONDE.quadsLateral, ONDE.quadsMedial); ONDE.calves = mais(so('front', 'calves', null), so('back', 'calves', null), ONDE.soleo);
  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function regioes(texto) {
    const t = semAcento(texto);
    if (/corpo (?:todo|inteiro)|full.?body/.test(t)) return ['*'];
    return [...new Set(NOMES.flatMap(([r, g]) => r.test(t) ? g : []))];
  }
  // Parte mais exigida, tirada do nome do exercício. Só onde o nome basta; na dúvida, o músculo inteiro. A primeira regra que serve vale.
  const SEM_PARTE = /along|mobilidade|liberacao|rotacao|rotador/;
  const REGRAS = {
    chest: [[/declinad|(?:cross ?over|crucifixo).*polia alta/, 'peitoBaixo'], [/inclinad|(?:cross ?over|crucifixo).*polia baixa/, 'peitoCima']],
    shoulders: [[/crucifixo (?:inverso|invertido)|voador (?:inverso|invertido)|face ?pull/, 'ombroTras'], [/elevacao frontal/, 'ombroFrente'], [/elevacao lateral|remada alta/, 'ombroLado'], [/^(?!.*atras).*(?:desenvolvimento|arnold)/, 'ombroFrente']],
    triceps: [[/frances|testa.*inclinad/, 'tricepsLonga'], [/^(?!.*(?:coice|testa|cruzad|invertid|supinad|paralel)).*(?:polia|pulley)/, 'tricepsLateral']]};
  // Onde fica cada parte: vista -> degradê do apagado ao aceso, no lado esquerdo do desenho [x1, y1, x2, y2]; o direito é o espelho.
  const PARTES = {
    peitoCima: {de: 'chest', curto: 'Cima', qual: 'parte de cima', texto: 'mais a parte de cima', male: {front: [154, 137, 152, 122]}, female: {front: [163, 153, 161, 136]}},
    peitoMeio: {de: 'chest', curto: 'Meio', qual: 'parte do meio'},
    peitoBaixo: {de: 'chest', curto: 'Baixo', qual: 'parte de baixo', texto: 'mais a parte de baixo', male: {front: [152, 126, 153, 141]}, female: {front: [161, 140, 162, 157]}},
    ombroFrente: {de: 'shoulders', curto: 'Frente', qual: 'parte da frente', texto: 'mais a parte da frente', male: {front: [108, 121, 126, 126]}, female: {front: [127, 135, 143, 139]}},
    ombroLado: {de: 'shoulders', curto: 'Lado', qual: 'parte do lado', texto: 'mais a parte do lado', male: {front: [124, 126, 105, 121], back: [120, 124, 101, 119]}, female: {front: [140, 139, 124, 135], back: [135, 136, 120, 132]}},
    ombroTras: {de: 'shoulders', curto: 'Trás', qual: 'parte de trás', texto: 'mais a parte de trás', male: {back: [104, 119, 122, 124]}, female: {back: [122, 132, 138, 136]}},
    tricepsLonga: {de: 'triceps', curto: 'Longa', qual: 'cabeça longa', texto: 'mais a cabeça longa', male: {back: [101, 157, 112, 160]}, female: {back: [115, 162, 125, 165]}},
    tricepsLateral: {de: 'triceps', curto: 'Lateral', qual: 'cabeça lateral', texto: 'mais a cabeça lateral', male: {back: [114, 160, 103, 157]}, female: {back: [127, 165, 117, 162]}},
    absCima: {de: 'abs', curto: 'Cima', qual: 'parte de cima'}, absBaixo: {de: 'abs', curto: 'Baixo', qual: 'parte de baixo'},
    trapezioCima: {de: 'upper_back', curto: 'Cima', qual: 'parte de cima'}, trapezioBaixo: {de: 'upper_back', curto: 'Meio e baixo', qual: 'meio e parte de baixo'},
    dorsal: {de: 'lats', curto: 'Dorsal', nome: 'Dorsal'}, redondo: {de: 'lats', curto: 'Redondo', nome: 'Redondo e infraespinhal'},
    quadsReto: {de: 'quads', curto: 'Reto femoral', nome: 'Reto femoral'}, quadsLateral: {de: 'quads', curto: 'Vasto lateral', nome: 'Vasto lateral'}, quadsMedial: {de: 'quads', curto: 'Vasto medial', nome: 'Vasto medial'},
    posteriorFora: {de: 'hamstrings', curto: 'Fora', qual: 'lado de fora'}, posteriorDentro: {de: 'hamstrings', curto: 'Dentro', qual: 'lado de dentro'},
    gluteoMaximo: {de: 'glutes', curto: 'Máximo', nome: 'Glúteo máximo'}, gluteoMedio: {de: 'glutes', curto: 'Médio', nome: 'Glúteo médio'},
    panturrilhaFora: {de: 'calves', curto: 'Fora', qual: 'lado de fora'}, panturrilhaDentro: {de: 'calves', curto: 'Dentro', qual: 'lado de dentro'}, soleo: {de: 'calves', curto: 'Sóleo', nome: 'Sóleo'}};
  const partesDe = g => Object.keys(PARTES).filter(p => PARTES[p].de === g);
  function parte(nome, grupo) {
    const t = semAcento(nome).replace(/\s+/g, ' ');
    return SEM_PARTE.test(t) ? '' : (REGRAS[grupo] || []).find(([r]) => r.test(t))?.[1] || '';
  }
  const todas = [...new Set(arte.masks.map(m => m.group)), 'adutores', 'serratil', 'tibial']; // o que "Corpo inteiro" acende
  // A marca do professor: "principais|auxiliares", cada região com as partes opcionais. Ex.: "chest:peitoCima+peitoMeio|triceps,shoulders:ombroFrente".
  // Na memória, cada item é [região, partes (vazio = o músculo inteiro), automático].
  const vale = g => g === '*' || Object.hasOwn(REGIOES, g), arruma = (g, l) => { const todas = partesDe(g), q = todas.filter(p => l.includes(p)); return q.length === todas.length ? [] : q; };
  function ler(marca) {
    if (typeof marca !== 'string' || !marca || marca.length > 900) return null;
    const vistos = new Set(), [fortes, fracos] = marca.split('|', 2).concat('').map(t => t.split(',').map(x => x.split(':')).filter(([g]) => vale(g) && !vistos.has(g) && vistos.add(g)).map(([g, p]) => [g, arruma(g, (p || '').split('+')), false]));
    return fortes.length ? {fortes, fracos} : null;
  }
  const junta = l => l.map(([g, p]) => p.length ? g + ':' + p.join('+') : g).join(',');
  const escrever = ({fortes, fracos}) => fortes.length ? junta(fortes) + (fracos.length ? '|' + junta(fracos) : '') : '';
  const automatico = (musculo, nome) => ({fortes: regioes(musculo).map(g => { const p = parte(nome, g); return [g, p ? [p] : [], true]; }), fracos: []});
  // ---------- formas: cada uma é {d: caminhos prontos, corte: linha de corte (ou vazio)}
  const espelho = (genero, d, g) => `<path${g ? ` data-muscle="${g}"` : ''} d="${d}"/><path${g ? ` data-muscle="${g}"` : ''} transform="translate(${2 * EXTRAS[genero].eixo} 0) scale(-1 1)" d="${d}"/>`;
  function daArte(genero, vista, nome, pedacos, g) {
    const extra = EXTRAS[genero][vista][nome]; if (extra) return espelho(genero, extra, g);
    return arte.masks.filter(m => m.gender === genero && m.view === vista && m.group === nome).map(m => { const s = m.d.split(/(?=M)/); return `<path data-muscle="${g}" transform="translate(${m.x} ${m.y})" d="${pedacos ? pedacos.map(i => s[i]).join('') : m.d}"/>`; }).join('');
  }
  // as formas de uma região, inteira ou só as partes pedidas
  function formas(genero, vista, g, partes = []) {
    const lista = partes.length ? partes.flatMap(p => ONDE[p][genero][vista] || []) : g === '*' ? [...new Set(arte.masks.map(m => m.group))].map(x => [x]) : g === 'coluna' ? (vista === 'back' ? [['upper_back']] : []) : ONDE[g] ? ONDE[g][genero][vista] || [] : [[g]];
    return lista.map(([nome, pedacos, corte]) => ({d: daArte(genero, vista, nome, pedacos, g === '*' ? nome : g), corte: corte ? espelho(genero, CORTES[genero][corte]) : ''})).filter(x => x.d);
  }
  // o que dá para tocar numa vista: cada parte sozinha; músculo sem partes, inteiro
  const alvos = (genero, vista) => Object.keys(REGIOES).filter(g => g !== 'coluna').flatMap(g => (partesDe(g).length ? partesDe(g) : ['']).map(p => ({g, p, formas: formas(genero, vista, g, p ? [p] : [])}))).filter(a => a.formas.length);
  const caixa = 'x="50" y="12" width="262" height="520"';
  // Camadas acesas de uma vista
  function camadas(genero, vista, {fortes, fracos = []}, pre = 'apCorpo-') {
    const eixo = EXTRAS[genero].eixo, foto = `href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"`; let n = 0;
    // corpo apagado; por cima, só dentro do músculo, o mesmo corpo aceso e tingido com a cor do app
    const camada = (f, forca, mascara, corte) => { if (!f) return ''; const id = pre + vista + '-' + n++; const s = `<clipPath id="${id}">${f}</clipPath><g clip-path="url(#${id})"${mascara ? ` mask="url(#${mascara})"` : ''} style="isolation:isolate"><image ${foto}/><rect class="ap-corpo-cor" ${caixa} style="mix-blend-mode:color"/><rect class="ap-corpo-cor" ${caixa} opacity="${forca}"/></g>`; return corte ? `<clipPath id="${id}-corte">${corte}</clipPath><g clip-path="url(#${id}-corte)">${s}</g>` : s; };
    // formas sem corte vão juntas; as cortadas, uma camada por músculo com todas as linhas dele, para não aparecer emenda
    const acende = (l, forca) => { const f = l.flatMap(([g, p]) => formas(genero, vista, g, p)), porForma = new Map(); for (const x of f) if (x.corte) porForma.set(x.d, (porForma.get(x.d) || '') + x.corte); return camada(f.filter(x => !x.corte).map(x => x.d).join(''), forca) + [...porForma].map(([d, c]) => camada(d, forca, '', c)).join(''); };
    const suave = x => x[2] && x[1].length, ajuda = acende(fracos, .3); let svg = (ajuda ? `<g opacity=".42">${ajuda}</g>` : '') + acende(fortes.filter(x => !suave(x)), .5);
    // automático, pelo nome do exercício: o músculo inteiro fica aceso mais fraco e a parte mais exigida, forte
    for (const [g, ps] of fortes.filter(suave)) {
      const f = formas(genero, vista, g).map(x => x.d).join(''); if (!f) continue; svg += `<g opacity=".3">${camada(f, .1)}</g>`;
      for (const p of ps) { const q = PARTES[p][genero]?.[vista], nome = `${pre}${vista}-${p}`; if (!q) continue;
        svg += `<linearGradient id="${nome}-cor" gradientUnits="userSpaceOnUse" x1="${q[0]}" y1="${q[1]}" x2="${q[2]}" y2="${q[3]}"><stop offset=".25" stop-color="#000"/><stop offset=".7" stop-color="#fff"/></linearGradient>` +
          `<mask id="${nome}-onde" maskUnits="userSpaceOnUse" ${caixa}><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)"/><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)" transform="translate(${2 * eixo} 0) scale(-1 1)"/></mask>` + camada(f, .6, nome + '-onde'); }
    }
    return svg;
  }
  function figura(genero, vista, estado, pre) {
    return `<figure><svg viewBox="50 12 262 520" aria-hidden="true" focusable="false"><image href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"/>${camadas(genero, vista, estado, pre)}</svg><figcaption>${vista === 'front' ? 'Frente' : 'Costas'}</figcaption></figure>`;
  }
  const lista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);
  // parte com nome de músculo aparece pelo nome dela ("Reto femoral"); as outras, como detalhe ("Peito (parte de cima)")
  const qual = ps => lista(ps.filter(p => PARTES[p].qual).map(p => PARTES[p].qual));
  const nomeDe = ([g, ps], detalhe) => { const proprios = ps.filter(p => PARTES[p].nome); if (proprios.length) return [...(proprios.length < ps.length ? [REGIOES[g][0] + (detalhe ? ` (${qual(ps)})` : '')] : []), ...proprios.map(p => PARTES[p].nome)];
    const q = detalhe && qual(ps); return [(g === '*' ? 'Corpo inteiro' : REGIOES[g][0]) + (q ? (ps.length > 1 ? ` (${q})` : ` (${q})`.replace(/ /g, '\u00a0')) : '')]; }; // uma parte só não se separa do músculo na quebra de linha
  const nomes = (l, detalhe) => { const t = lista(l.flatMap(x => nomeDe(x, detalhe)).map(x => x.toLowerCase())); return t && t[0].toUpperCase() + t.slice(1); };
  window.APMusculos = Object.freeze({REGIOES, PARTES, todas, regioes, parte, ler, escrever, automatico, partesDe, arruma, formas, alvos, camadas, figura, qual, nomes, lista});
})();
