/* 1.12.429: aba Músculos com o corpo do próprio app (APWorkoutMuscleArt), o músculo do exercício na cor do aluno e, em peito, ombro e tríceps, a parte mais exigida em destaque. Só desenha: não lê nem grava dados. */
(function () {
  'use strict';
  const arte = window.APWorkoutMuscleArt, original = window.renderExerciseDetail;
  if (!arte || typeof original !== 'function') return;
  // Nome do músculo no cadastro -> regiões. A ordem não importa: um exercício pode ter mais de um músculo.
  const NOMES = [
    [/peit|pector/, ['chest']], [/dorsa/, ['lats']], [/\bcostas\b/, ['lats', 'upper_back', 'lower_back']], [/trapezio|romboid/, ['upper_back']],
    [/lombar/, ['lower_back']], [/coluna toracica/, ['coluna']], [/coluna(?! toracica)/, ['coluna', 'lower_back']], [/cervical|pescoco/, ['pescoco']],
    [/ombro|deltoid/, ['shoulders']], [/biceps(?! femoral)/, ['biceps']], [/triceps/, ['triceps']], [/antebraco/, ['forearms']],
    [/abdom|\bcore\b/, ['abs', 'obliques']], [/obliquo/, ['obliques']], [/quadriceps|anterior(?:es)? (?:da |de )?coxa/, ['quads']],
    [/posterior(?:es)? (?:da |de )?coxa|isquio|femora/, ['hamstrings']], [/glute/, ['glutes']], [/panturrilh|gastrocnemio|soleo/, ['calves']],
    [/adutor/, ['adutores']], [/flexor(?:es)? do quadril/, ['quadril']], [/^(?!.*flexor).*quadril/, ['quadril', 'glutes']], [/tornozelo/, ['tornozelo']],
    [/inferiores|\bpernas?\b/, ['quads', 'hamstrings', 'glutes', 'calves']], [/superiores/, ['chest', 'lats', 'upper_back', 'shoulders', 'biceps', 'triceps']]];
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
    peitoCima: {texto: 'mais a parte de cima', male: {front: [154, 137, 152, 122]}, female: {front: [163, 153, 161, 136]}},
    peitoBaixo: {texto: 'mais a parte de baixo', male: {front: [152, 126, 153, 141]}, female: {front: [161, 140, 162, 157]}},
    ombroFrente: {texto: 'mais a parte da frente', male: {front: [108, 121, 126, 126]}, female: {front: [127, 135, 143, 139]}},
    ombroLado: {texto: 'mais a parte do lado', male: {front: [124, 126, 105, 121], back: [120, 124, 101, 119]}, female: {front: [140, 139, 124, 135], back: [135, 136, 120, 132]}},
    ombroTras: {texto: 'mais a parte de trás', male: {back: [104, 119, 122, 124]}, female: {back: [122, 132, 138, 136]}},
    tricepsLonga: {texto: 'mais a cabeça longa', male: {back: [101, 157, 112, 160]}, female: {back: [115, 162, 125, 165]}},
    tricepsLateral: {texto: 'mais a cabeça lateral', male: {back: [114, 160, 103, 157]}, female: {back: [127, 165, 117, 162]}}};
  function parte(nome, grupo) {
    const t = semAcento(nome).replace(/\s+/g, ' ');
    return SEM_PARTE.test(t) ? '' : (REGRAS[grupo] || []).find(([r]) => r.test(t))?.[1] || '';
  }
  function formas(genero, vista, grupos) {
    const quer = g => grupos.includes('*') || grupos.includes(g), x = EXTRAS[genero];
    return arte.masks.filter(m => m.gender === genero && m.view === vista && (quer(m.group) || (m.group === 'upper_back' && vista === 'back' && grupos.includes('coluna')))).map(m => `<path data-muscle="${m.group}" transform="translate(${m.x} ${m.y})" d="${m.d}"/>`).join('') +
      Object.entries(x[vista]).filter(([g]) => grupos.includes(g) || (g === 'adutores' && grupos.includes('*'))).map(([g, d]) => `<path data-muscle="${g}" d="${d}"/><path data-muscle="${g}" transform="translate(${2 * x.eixo} 0) scale(-1 1)" d="${d}"/>`).join('');
  }
  function figura(genero, vista, inteiros, partes) {
    const eixo = EXTRAS[genero].eixo, caixa = 'x="50" y="12" width="262" height="520"', foto = `href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"`;
    // corpo apagado; por cima, só dentro do músculo, o mesmo corpo aceso e tingido com a cor do aluno
    const camada = (id, f, forca, mascara) => f ? `<clipPath id="${id}">${f}</clipPath><g clip-path="url(#${id})"${mascara ? ` mask="url(#${mascara})"` : ''} style="isolation:isolate"><image ${foto}/><rect class="ap-corpo-cor" ${caixa} style="mix-blend-mode:color"/><rect class="ap-corpo-cor" ${caixa} opacity="${forca}"/></g>` : '';
    let svg = camada('apCorpo-' + vista, formas(genero, vista, inteiros), .5);
    for (const [grupo, id] of partes) {
      const f = formas(genero, vista, [grupo]), g = PARTES[id][genero][vista], nome = `apCorpo-${vista}-${id}`; if (!f) continue;
      svg += `<g opacity=".3">${camada(nome + '-todo', f, .1)}</g>`; // o músculo inteiro trabalha: fica aceso, mais fraco
      if (g) svg += `<linearGradient id="${nome}-cor" gradientUnits="userSpaceOnUse" x1="${g[0]}" y1="${g[1]}" x2="${g[2]}" y2="${g[3]}"><stop offset=".25" stop-color="#000"/><stop offset=".7" stop-color="#fff"/></linearGradient>` +
        `<mask id="${nome}-onde" maskUnits="userSpaceOnUse" ${caixa}><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)"/><rect x="50" y="12" width="${eixo - 50}" height="520" fill="url(#${nome}-cor)" transform="translate(${2 * eixo} 0) scale(-1 1)"/></mask>` + camada(nome, f, .6, nome + '-onde');
    }
    return `<figure><svg viewBox="50 12 262 520" aria-hidden="true" focusable="false"><image ${foto}/>${svg}</svg><figcaption>${vista === 'front' ? 'Frente' : 'Costas'}</figcaption></figure>`;
  }
  const informado = m => { const t = String(m || '').trim(); return t && semAcento(t) !== 'nao informado' && semAcento(t) !== 'geral' ? t : ''; };
  function montar(exercicios) {
    const lista = exercicios.map(e => { const musculo = informado(e.muscles), grupos = regioes(musculo); return {nome: e.name, musculo, grupos, partes: grupos.map(g => [g, parte(e.name, g)]).filter(([, p]) => p)}; }), dupla = lista.length > 1;
    // no bi-set, se um dos exercícios pega o músculo inteiro, ele acende inteiro
    const inteiros = [...new Set(lista.flatMap(e => e.grupos.filter(g => !e.partes.some(([x]) => x === g))))], tudo = inteiros.includes('*');
    const partes = [...new Map(lista.flatMap(e => e.partes).filter(([g]) => !tudo && !inteiros.includes(g)).map(p => [p[1], p])).values()], tem = inteiros.length + partes.length;
    const genero = typeof currentProfileGender === 'function' && currentProfileGender() === 'Masculino' ? 'male' : 'female';
    return `<div class="ex-info-body ap-corpo"><h3>${dupla ? 'Músculos do bi-set' : 'Músculo trabalhado'}</h3>` +
      lista.map(e => `<p class="ap-corpo-nome">${dupla ? `<small>${htmlSafe(e.nome)}</small>` : ''}${htmlSafe(e.musculo || 'Não informado')}${e.partes.length ? `<small class="ap-corpo-parte">${e.partes.map(([, p]) => PARTES[p].texto).join(' · ')}</small>` : ''}</p>`).join('') +
      (tem ? `<div class="ap-corpo-figuras">${figura(genero, 'front', inteiros, partes)}${figura(genero, 'back', inteiros, partes)}</div>` : '') + '</div>';
  }
  let ultimo = '', pronto = null; // a tela é refeita a cada carga salva: o mesmo desenho volta sem piscar
  window.renderExerciseDetail = function () {
    const r = original.apply(this, arguments);
    try {
      const alvo = document.getElementById('exTabContent');
      if (exTab !== 'muscles' || !alvo) return r;
      const lista = exercisesFor(exActiveId), par = biSetCompanionIndex(exIndex), dono = par === null ? null : biSetSourceIndex(exIndex);
      const exercicios = par === null ? [lista[exIndex]] : [lista[dono], lista[lista[dono].paired]], antigo = alvo.querySelector('.ex-info-body'), html = montar(exercicios);
      if (!antigo) return r;
      if (html !== ultimo) { const t = document.createElement('template'); t.innerHTML = html; pronto = t.content.firstChild; ultimo = html; }
      antigo.replaceWith(pronto);
    } catch (e) { console.error('ap-musculos-corpo', e); } // fica a tela de sempre
    return r;
  };
  window.APMusculosCorpo = Object.freeze({regioes, parte, montar});
})();
