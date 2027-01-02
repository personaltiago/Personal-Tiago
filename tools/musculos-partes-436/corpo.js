/* 1.12.436: aba Músculos com o corpo do próprio app, o músculo do exercício na cor do aluno e a parte mais exigida em destaque. Se o professor marcou no cadastro, vale a marca dele: o principal forte e os que ajudam mais claros. Só desenha: não lê nem grava dados do aluno. */
(function () {
  'use strict';
  const M = window.APMusculos, original = window.renderExerciseDetail;
  if (!M || typeof original !== 'function') return;
  const informado = m => { const t = String(m || '').trim(); return t && !/^(nao informado|geral)$/.test(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) ? t : ''; };
  // a marca vem com a ficha, fora dos treinos: {nome do exercício: marca}
  function marcado(nome) { const m = window.__AP_STUDENT_CONTEXT?.area?.muscleMaps; return m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, nome) ? M.ler(m[nome]) : null; }
  function montar(exercicios) {
    const lista = exercicios.map(e => {
      const musculo = informado(e.muscles), m = marcado(e.name), {fortes, fracos} = m || M.automatico(musculo, e.name);
      const doCadastro = M.regioes(musculo), igual = m && fortes.length === doCadastro.length && fortes.every(([g]) => doCadastro.includes(g));
      return {nome: e.name, musculo: m && (!igual || fortes.some(([, p]) => p.length)) ? M.nomes(fortes) : musculo, fortes, fracos};
    }), dupla = lista.length > 1;
    // no bi-set, as partes do mesmo músculo se somam; se um dos exercícios pega ele inteiro, acende inteiro; o que é principal num deles não fica fraco
    const junta = (l, fora) => { const r = new Map(), tudo = l.some(([g]) => g === '*'); for (const [g, p, auto] of l) { if (fora(g) || tudo && g !== '*') continue; const a = r.get(g); r.set(g, a ? [g, a[1].length && p.length ? M.arruma(g, [...a[1], ...p]) : [], a[2] && auto] : [g, p, auto]); } return [...r.values()]; };
    const fortes = junta(lista.flatMap(e => e.fortes), () => false), fracos = junta(lista.flatMap(e => e.fracos), g => fortes.some(([x]) => x === g || x === '*'));
    const genero = typeof currentProfileGender === 'function' && currentProfileGender() === 'Masculino' ? 'male' : 'female';
    const maiuscula = t => t && t[0].toUpperCase() + t.slice(1), textos = e => [...new Set(e.fortes.filter(([, p]) => p.length).map(([, p, auto]) => auto ? M.PARTES[p[0]].texto : maiuscula(M.qual(p))))].filter(Boolean).join(' · '), ajuda = e => e.fracos.length ? 'Também trabalha: ' + M.nomes(e.fracos, true).toLowerCase() : '';
    return `<div class="ex-info-body ap-corpo"><h3>${dupla ? 'Músculos do bi-set' : 'Músculo trabalhado'}</h3>` +
      lista.map(e => `<p class="ap-corpo-nome">${dupla ? `<small>${htmlSafe(e.nome)}</small>` : ''}${htmlSafe(e.musculo || 'Não informado')}${[textos(e), ajuda(e)].filter(Boolean).map(t => `<small class="ap-corpo-parte">${htmlSafe(t)}</small>`).join('')}</p>`).join('') +
      (fortes.length ? `<div class="ap-corpo-figuras">${['front', 'back'].map(v => M.figura(genero, v, {fortes, fracos})).join('')}</div>` : '') + '</div>';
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
  window.APMusculosCorpo = Object.freeze({regioes: M.regioes, parte: M.parte, montar});
})();
