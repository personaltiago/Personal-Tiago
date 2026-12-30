/* 1.12.428: aba Músculos com o corpo do próprio app (APWorkoutMuscleArt) e o músculo do exercício na cor do aluno. Só desenha: não lê nem grava dados. */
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
  function formas(genero, vista, grupos) {
    const quer = g => grupos.includes('*') || grupos.includes(g), x = EXTRAS[genero];
    return arte.masks.filter(m => m.gender === genero && m.view === vista && (quer(m.group) || (m.group === 'upper_back' && vista === 'back' && grupos.includes('coluna')))).map(m => `<path data-muscle="${m.group}" transform="translate(${m.x} ${m.y})" d="${m.d}"/>`).join('') +
      Object.entries(x[vista]).filter(([g]) => grupos.includes(g) || (g === 'adutores' && grupos.includes('*'))).map(([g, d]) => `<path data-muscle="${g}" d="${d}"/><path data-muscle="${g}" transform="translate(${2 * x.eixo} 0) scale(-1 1)" d="${d}"/>`).join('');
  }
  function figura(genero, vista, grupos) {
    const f = formas(genero, vista, grupos), id = 'apCorpo-' + vista, foto = `href="${arte.images[genero + '-' + vista]}" width="361.15625" height="541.86667"`;
    // corpo apagado; por cima, só dentro do músculo, o mesmo corpo aceso e tingido com a cor do aluno
    return `<figure><svg viewBox="50 12 262 520" aria-hidden="true" focusable="false"><image ${foto}/>` +
      (f ? `<clipPath id="${id}">${f}</clipPath><g clip-path="url(#${id})" style="isolation:isolate"><image ${foto}/><rect class="ap-corpo-cor" x="50" y="12" width="262" height="520" style="mix-blend-mode:color"/><rect class="ap-corpo-cor" x="50" y="12" width="262" height="520" opacity=".5"/></g>` : '') +
      `</svg><figcaption>${vista === 'front' ? 'Frente' : 'Costas'}</figcaption></figure>`;
  }
  const informado = m => { const t = String(m || '').trim(); return t && semAcento(t) !== 'nao informado' && semAcento(t) !== 'geral' ? t : ''; };
  function montar(exercicios) {
    const lista = exercicios.map(e => ({nome: e.name, musculo: informado(e.muscles)})), dupla = lista.length > 1, grupos = [...new Set(lista.flatMap(e => regioes(e.musculo)))];
    const genero = typeof currentProfileGender === 'function' && currentProfileGender() === 'Masculino' ? 'male' : 'female';
    return `<div class="ex-info-body ap-corpo"><h3>${dupla ? 'Músculos do bi-set' : 'Músculo trabalhado'}</h3>` +
      lista.map(e => `<p class="ap-corpo-nome">${dupla ? `<small>${htmlSafe(e.nome)}</small>` : ''}${htmlSafe(e.musculo || 'Não informado')}</p>`).join('') +
      (grupos.length ? `<div class="ap-corpo-figuras">${figura(genero, 'front', grupos)}${figura(genero, 'back', grupos)}</div>` : '') + '</div>';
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
  window.APMusculosCorpo = Object.freeze({regioes, montar});
})();
