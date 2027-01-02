/* 1.12.435: desenho dos músculos no corpo. Mesmo texto no app do professor (cadastro do exercício) e no do aluno (aba Músculos). Só desenha: não lê nem grava dados. */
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
    abs: ['Abdômen', 'Abdômen'], obliques: ['Oblíquos', 'Abdômen'], lats: ['Dorsal', 'Dorsal'], upper_back: ['Trapézio', 'Trapézio'], lower_back: ['Lombar', 'Lombar'],
    coluna: ['Coluna torácica', 'Coluna torácica'], pescoco: ['Pescoço', 'Cervical'], quads: ['Quadríceps', 'Quadríceps'], hamstrings: ['Posterior de coxa', 'Posterior de coxa'],
    glutes: ['Glúteos', 'Glúteos'], adutores: ['Adutores', 'Adutores'], quadril: ['Flexores do quadril', 'Flexores do quadril'], calves: ['Panturrilhas', 'Panturrilhas'], tornozelo: ['Tornozelo', 'Tornozelo']};
  // Regiões que a arte dos cartões não tem. Metade esquerda; a direita é o espelho em volta do eixo do corpo.
  const EXTRAS = {
    male: {eixo: 180.7,
      front: {adutores: 'M165 261L159.5 271L161 281L165 298L168 316L172 322L176 300L177 285L171 274Z', quadril: 'M138 234L148 243L160 254L165 262L160 270L154 262L147 256L139 262L133.5 256Z', tornozelo: 'M130.5 478H145L146 490L144.5 501H128L130.5 490Z'},
      back: {pescoco: 'M178 60C174 59 169 60 167.5 63L163.5 66V80L156 86L166 88L178 84Z', tornozelo: 'M129.5 482H143L143.5 500L142.5 511L130 509L129 502L130.5 490Z'}},
    female: {eixo: 181.5,
      front: {adutores: 'M166 262L162 269L163.5 278L168 294L171.5 312L174 316L176.5 296L178 284L171.5 273Z', quadril: 'M145 239L154 248L163 258L167 264L162 272L156 264L150 255L143 262L139 256Z', tornozelo: 'M138.5 480H151.5L153 492L152.5 503H137L137.5 492Z'},
      back: {pescoco: 'M178.5 75C174 74 169 75 167.5 78L166 82L167 98L160 103L170 104L178.5 100Z', tornozelo: 'M137.5 482H147L147.5 500L146 511L138 509L137.5 502L138.5 490Z'}}};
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
    peitoBaixo: {de: 'chest', curto: 'Baixo', qual: 'parte de baixo', texto: 'mais a parte de baixo', male: {front: [152, 126, 153, 141]}, female: {front: [161, 140, 162, 157]}},
    ombroFrente: {de: 'shoulders', curto: 'Frente', qual: 'parte da frente', texto: 'mais a parte da frente', male: {front: [108, 121, 126, 126]}, female: {front: [127, 135, 143, 139]}},
    ombroLado: {de: 'shoulders', curto: 'Lado', qual: 'parte do lado', texto: 'mais a parte do lado', male: {front: [124, 126, 105, 121], back: [120, 124, 101, 119]}, female: {front: [140, 139, 124, 135], back: [135, 136, 120, 132]}},
    ombroTras: {de: 'shoulders', curto: 'Trás', qual: 'parte de trás', texto: 'mais a parte de trás', male: {back: [104, 119, 122, 124]}, female: {back: [122, 132, 138, 136]}},
    tricepsLonga: {de: 'triceps', curto: 'Longa', qual: 'cabeça longa', texto: 'mais a cabeça longa', male: {back: [101, 157, 112, 160]}, female: {back: [115, 162, 125, 165]}},
    tricepsLateral: {de: 'triceps', curto: 'Lateral', qual: 'cabeça lateral', texto: 'mais a cabeça lateral', male: {back: [114, 160, 103, 157]}, female: {back: [127, 165, 117, 162]}}};
  function parte(nome, grupo) {
    const t = semAcento(nome).replace(/\s+/g, ' ');
    return SEM_PARTE.test(t) ? '' : (REGRAS[grupo] || []).find(([r]) => r.test(t))?.[1] || '';
  }
  const todas = [...new Set(arte.masks.map(m => m.group)), 'adutores']; // o que "Corpo inteiro" acende
  // A marca do professor: "principais|auxiliares", cada região com a parte opcional. Ex.: "chest:peitoCima|triceps,shoulders:ombroFrente".
  const vale = g => g === '*' || Object.hasOwn(REGIOES, g), parteDe = (g, p) => Object.hasOwn(PARTES, p || '') && PARTES[p].de === g ? p : '';
  function ler(marca) {
    if (typeof marca !== 'string' || !marca || marca.length > 400) return null;
    const vistos = new Set(), [fortes, fracos] = marca.split('|', 2).concat('').map(t => t.split(',').map(x => x.split(':')).filter(([g]) => vale(g) && !vistos.has(g) && vistos.add(g)).map(([g, p]) => [g, parteDe(g, p)]));
    return fortes.length ? {fortes, fracos} : null;
  }
  const junta = l => l.map(([g, p]) => p ? g + ':' + p : g).join(',');
  const escrever = ({fortes, fracos}) => fortes.length ? junta(fortes) + (fracos.length ? '|' + junta(fracos) : '') : '';
  const automatico = (musculo, nome) => ({fortes: regioes(musculo).map(g => [g, parte(nome, g)]), fracos: []});
  function formas(genero, vista, grupos) {
    const quer = g => grupos.includes('*') || grupos.includes(g), x = EXTRAS[genero];
    return arte.masks.filter(m => m.gender === genero && m.view === vista && (quer(m.group) || (m.group === 'upper_back' && vista === 'back' && grupos.includes('coluna')))).map(m => `<path data-muscle="${m.group}" transform="translate(${m.x} ${m.y})" d="${m.d}"/>`).join('') +
      Object.entries(x[vista]).filter(([g]) => grupos.includes(g) || (g === 'adutores' && grupos.includes('*'))).map(([g, d]) => `<path data-muscle="${g}" d="${d}"/><path data-muscle="${g}" transform="translate(${2 * x.eixo} 0) scale(-1 1)" d="${d}"/>`).join('');
  }
  const caixa = 'x="50" y="12" width="262" height="520"';
  // Camadas acesas de uma vista. fortes/fracos: [[região, parte]]
  function camadas(genero, vista, {fortes, fracos = []}, pre = 'apCorpo-') {
    const eixo = EXTRAS[genero].eixo, foto = `href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"`, inteiros = l => l.filter(([, p]) => !p).map(([g]) => g);
    // corpo apagado; por cima, só dentro do músculo, o mesmo corpo aceso e tingido com a cor do app
    const camada = (id, f, forca, mascara) => f ? `<clipPath id="${id}">${f}</clipPath><g clip-path="url(#${id})"${mascara ? ` mask="url(#${mascara})"` : ''} style="isolation:isolate"><image ${foto}/><rect class="ap-corpo-cor" ${caixa} style="mix-blend-mode:color"/><rect class="ap-corpo-cor" ${caixa} opacity="${forca}"/></g>` : '';
    const fraca = f => f ? `<g opacity=".42">${f}</g>` : '';
    let svg = fraca(camada(pre + vista + '-ajuda', formas(genero, vista, inteiros(fracos)), .3)) + camada(pre + vista, formas(genero, vista, inteiros(fortes)), .5);
    const comParte = (l, forte) => { for (const [grupo, id] of l) {
      const f = id && formas(genero, vista, [grupo]); if (!f) continue;
      const g = PARTES[id][genero][vista], nome = `${pre}${vista}-${id}`; let s = forte ? `<g opacity=".3">${camada(nome + '-todo', f, .1)}</g>` : ''; // no principal o músculo inteiro trabalha: fica aceso, mais fraco
      if (g) s += `<linearGradient id="${nome}-cor" gradientUnits="userSpaceOnUse" x1="${g[0]}" y1="${g[1]}" x2="${g[2]}" y2="${g[3]}"><stop offset=".25" stop-color="#000"/><stop offset=".7" stop-color="#fff"/></linearGradient>` +
        `<mask id="${nome}-onde" maskUnits="userSpaceOnUse" ${caixa}><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)"/><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)" transform="translate(${2 * eixo} 0) scale(-1 1)"/></mask>` +
        (forte ? camada(nome, f, .6, nome + '-onde') : `<g opacity=".5">${camada(nome, f, .35, nome + '-onde')}</g>`);
      svg += s;
    } };
    comParte(fracos, false); comParte(fortes, true); return svg;
  }
  function figura(genero, vista, estado, pre) {
    return `<figure><svg viewBox="50 12 262 520" aria-hidden="true" focusable="false"><image href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"/>${camadas(genero, vista, estado, pre)}</svg><figcaption>${vista === 'front' ? 'Frente' : 'Costas'}</figcaption></figure>`;
  }
  const lista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);
  const nomeDe = (g, p) => (g === '*' ? 'Corpo inteiro' : REGIOES[g][0]) + (p ? ` (${PARTES[p].qual})`.replace(/ /g, '\u00a0') : ''); // a parte não se separa do músculo na quebra de linha
  const nomes = (l, comParte) => { const t = lista(l.map(([g, p]) => nomeDe(g, comParte ? p : '').toLowerCase())); return t && t[0].toUpperCase() + t.slice(1); };
  window.APMusculos = Object.freeze({REGIOES, PARTES, todas, regioes, parte, ler, escrever, automatico, formas, camadas, figura, nomes, lista});
})();
