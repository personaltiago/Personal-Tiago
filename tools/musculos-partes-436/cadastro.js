/* 1.12.436: no cadastro do exercício, o professor toca no corpo para marcar os músculos, parte por parte. A marca fica no exercício (catálogo) e vale em todas as fichas que usam ele.
   Sem marca, o desenho continua saindo do grupo muscular e do nome. A ficha do aluno leva as marcas fora dos treinos (area.muscleMaps): trocar o desenho não avisa "Treino atualizado". */
(function () {
  'use strict';
  const M = window.APMusculos, el = s => document.getElementById('workoutExercise' + s), grupo = el('Muscle'), nome = el('Name');
  if (!M || !grupo || !nome || typeof fillWorkoutExerciseFields !== 'function' || typeof workoutExerciseFormValue !== 'function' || typeof workoutCatalogChanges !== 'function') return;
  // músculos pequenos no desenho: ficam por cima e com folga em volta, para o dedo acertar
  const GENERO = 'male', PEQUENOS = {front: ['obliques', 'serratil', 'trapezioCima', 'quadril', 'tibial', 'soleo', 'tornozelo'], back: ['lower_back', 'gluteoMedio', 'pescoco', 'tornozelo']}, esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  // ---------- qual marca vale: a dos exercícios do catálogo que respondem por aquele nome; sem nenhum no catálogo, a da própria ficha
  const valida = x => M.ler(x?.muscleMap) ? x.muscleMap : '';
  let indice = null, de = [];
  // nome igual vale antes de apelido; exercício do catálogo, antes do que foi apagado dele (as fichas continuam usando)
  function donos(nome, estado) {
    const c = estado.exerciseCatalog || [], o = estado.exerciseCatalogOverrides || {};
    if (!indice || de[0] !== c || de[1] !== o) {
      const novo = new Map();
      for (const x of [...WORKOUT_STARTER_EXERCISES.map(x => o[x.id] ? {...x, ...o[x.id], id: x.id} : x), ...c]) [x.name, ...(Array.isArray(x.aliases) ? x.aliases : [])].forEach((n, i) => {
        const k = workoutSearchKey(n), nivel = (i ? 2 : 0) + (x.catalogRemoved === true ? 1 : 0), d = novo.get(k); if (!k || d && d.nivel < nivel) return;
        if (d && d.nivel === nivel) d.itens.push(x); else novo.set(k, {nivel, itens: [x]});
      });
      indice = novo; de = [c, o];
    }
    return indice.get(workoutSearchKey(nome))?.itens;
  }
  const marcaDe = (ex, estado = state) => { const d = donos(ex?.name, estado); return d ? d.map(valida).find(Boolean) || '' : valida(ex); };

  // ---------- a tela
  const alvo = (v, peq) => { const l = M.alvos(GENERO, v).filter(a => PEQUENOS[v].includes(a.p || a.g) === peq); return `<g class="ap-musc-alvo${peq ? ' ap-musc-pequenos' : ''}">${l.map((a, i) => a.formas.map((f, j) => { const id = `apMuscAlvo-${v}-${+peq}-${i}-${j}`, g = `<g data-muscle="${a.g}" data-parte="${a.p}">${f.d}</g>`; return f.corte ? `<clipPath id="${id}">${f.corte}</clipPath><g clip-path="url(#${id})">${g}</g>` : g; }).join('')).join('')}</g>`; };
  const campo = document.createElement('div'); campo.id = 'apMusculosCampo'; campo.className = 'field full ap-musc'; campo.setAttribute('role', 'group'); campo.setAttribute('aria-labelledby', 'apMusculosTitulo');
  campo.innerHTML = '<span id="apMusculosTitulo">Desenho dos músculos</span><div class="ap-musc-caixa"><button type="button" class="ap-musc-topo" aria-controls="apMusculosAberto"><span aria-live="polite"></span>' +
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6 8 10.5 12.5 6"/></svg></button><div id="apMusculosAberto" class="ap-musc-aberto" hidden>' +
    `<div class="ap-musc-vistas" role="group" aria-label="Lado do corpo"><button type="button" data-vista="front">Frente</button><button type="button" data-vista="back">Costas</button></div><div class="ap-musc-figuras">${['front', 'back'].map(v => M.figura(GENERO, v, {fortes: [], fracos: []}, 'apMusc-').replace('</svg>', `<g class="ap-musc-luz"></g>${alvo(v, false)}${alvo(v, true)}</svg>`)).join('')}</div>` +
    '<p class="ap-musc-dica"></p><div class="ap-musc-partes"></div></div></div>';
  grupo.closest('label').after(campo);
  const topo = campo.querySelector('.ap-musc-topo'), resumo = topo.firstElementChild, aberto = campo.querySelector('.ap-musc-aberto'), figuras = campo.querySelector('.ap-musc-figuras'), luzes = [...campo.querySelectorAll('.ap-musc-luz')], partes = campo.querySelector('.ap-musc-partes'), dica = campo.querySelector('.ap-musc-dica'), vistas = [...campo.querySelectorAll('[data-vista]')], lados = [...figuras.children];
  const noLado = (v, l) => l.some(([g, p]) => M.formas(GENERO, v, g, p).length);
  function ver(v) { vistas.forEach((b, i) => { const sim = b.dataset.vista === v; b.setAttribute('aria-pressed', String(sim)); lados[i].hidden = !sim; }); }
  const ladoCerto = () => ver(fortes.length && !noLado('front', fortes.slice(0, 1)) ? 'back' : 'front');

  let fortes = [], fracos = [], mexeu = false, tocados = new Set(), escolhidas = new Set(); // escolhidas: regiões com a parte decidida na mão
  const tem = (l, g) => l.some(([x]) => x === g), atual = () => M.escrever({fortes, fracos}), automatica = () => M.escrever(M.automatico(grupo.value, nome.value));
  const marca = () => { const m = atual(); return m === automatica() && fortes.every(([, p, auto]) => auto || !p.length) ? '' : m; }; // parte escolhida na mão fica guardada mesmo igual à do nome
  function abrir(sim) { aberto.hidden = !sim; topo.setAttribute('aria-expanded', String(sim)); }
  function desenhar() {
    ['front', 'back'].forEach((v, i) => { luzes[i].innerHTML = M.camadas(GENERO, v, {fortes, fracos}, 'apMusc-'); });
    const p = M.nomes(fortes, true), a = M.nomes(fracos, true).toLowerCase();
    vistas.forEach(b => b.classList.toggle('tem', noLado(b.dataset.vista, [...fortes, ...fracos])));
    resumo.innerHTML = fortes.length ? `<b>${esc(p)}</b>${a ? ` <em>+ ${esc(a)}</em>` : ''}` : '<em>Nenhum músculo marcado</em>';
    dica.textContent = !fortes.length ? 'Toque nos músculos. O primeiro é o principal.' : 'Toque para marcar ou tirar.' + (workoutExerciseMode !== 'catalog' ? ' Vale em todas as fichas com este exercício.' : '');
    partes.innerHTML = [...fortes, ...fracos].map(([g, p]) => { const l = M.partesDe(g); return l.length ? `<div><span>${esc(M.REGIOES[g][0])}</span><div role="group" aria-label="Partes: ${esc(M.REGIOES[g][0])}">${['', ...l].map(id => `<button type="button" data-regiao="${g}" data-parte="${id}" aria-pressed="${id ? p.includes(id) : !p.length}">${id ? M.PARTES[id].curto : 'Inteiro'}</button>`).join('')}</div></div>` : ''; }).join('');
    partes.hidden = !partes.firstChild;
  }
  // grupo e nome mudaram: sem toque, o desenho acompanha; com toque, só o músculo principal troca
  function acompanhar(trocouGrupo) {
    const auto = M.automatico(grupo.value, nome.value).fortes;
    if (!mexeu) { fortes = auto; fracos = []; }
    else {
      if (trocouGrupo) { const saiu = fortes.filter(([g]) => tocados.has(g)); fortes = auto; fracos = [...fracos, ...saiu].filter(([g]) => !tem(auto, g) && !tem(auto, '*')); if (!fortes.length && fracos.length) fortes = [fracos.shift()]; }
      fortes = fortes.map(x => { if (escolhidas.has(x[0])) return x; const p = M.parte(nome.value, x[0]); return [x[0], p ? [p] : [], true]; });
    }
    desenhar();
  }
  // um toque liga ou desliga só aquela parte; com o músculo inteiro aceso, fica só ela. Músculo sem partes, ou no corpo inteiro: o músculo todo
  function tocar(g, p) {
    mexeu = true;
    if (g === 'upper_back' && !tem([...fortes, ...fracos], g) && tem([...fortes, ...fracos], 'coluna')) g = 'coluna';
    if (tem(fortes, '*')) { fortes = M.todas.map(x => [x, [], false]); p = ''; }
    const item = [...fortes, ...fracos].find(([x]) => x === g), resta = item && p ? item[1].length ? M.partesDe(g).filter(x => item[1].includes(x) !== (x === p)) : g === 'coluna' ? [] : [p] : [];
    if (p) escolhidas.add(g);
    if (resta.length) { const troca = l => l.map(x => x === item ? [g, M.arruma(g, resta), false] : x); fortes = troca(fortes); fracos = troca(fracos); }
    else if (item) {
      fortes = fortes.filter(([x]) => x !== g); fracos = fracos.filter(([x]) => x !== g); tocados.delete(g); escolhidas.delete(g);
      if (!fortes.length) { if (fracos.length) fortes = [fracos.shift()]; grupo.value = fortes.length ? M.REGIOES[fortes[0][0]][1] : ''; }
    } else { tocados.add(g); if (fortes.length) fracos = [...fracos, [g, p ? [p] : [], false]]; else { fortes = [[g, p ? [p] : [], false]]; grupo.value = M.REGIOES[g][1]; } }
    desenhar();
  }
  // o dedo não é uma ponta: se o ponto exato não cai num músculo, vale o mais perto (até 14 px)
  function achar(x, y) {
    for (const r of [0, 5, 10, 14]) {
      const votos = {}; for (let i = 0; i < (r ? 12 : 1); i++) { const t = document.elementFromPoint(x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6)), q = t?.closest?.('.ap-musc-alvo') && campo.contains(t) && t.closest('[data-parte]'), k = q && q.dataset.muscle + ':' + q.dataset.parte; if (k) votos[k] = (votos[k] || 0) + 1; }
      const melhor = Object.keys(votos).sort((a, b) => votos[b] - votos[a])[0]; if (melhor) return melhor;
    }
    return '';
  }
  figuras.addEventListener('click', e => { const k = achar(e.clientX, e.clientY); if (k) tocar(...k.split(':')); });
  vistas.forEach(b => b.addEventListener('click', () => ver(b.dataset.vista)));
  partes.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const {regiao: g, parte: p} = b.dataset, troca = l => l.map(x => x[0] !== g ? x : [g, !p ? [] : M.arruma(g, x[1].includes(p) ? x[1].filter(y => y !== p) : [...x[1], p]), false]); mexeu = true; escolhidas.add(g); fortes = troca(fortes); fracos = troca(fracos); desenhar(); partes.querySelector(`[data-regiao="${g}"][data-parte="${p}"]`)?.focus({preventScroll: true}); });
  topo.addEventListener('click', () => abrir(aberto.hidden));
  grupo.addEventListener('change', () => acompanhar(true)); nome.addEventListener('input', () => acompanhar(false));

  // ---------- preencher, salvar e publicar
  const preencher = fillWorkoutExerciseFields;
  fillWorkoutExerciseFields = function (ex = {}) {
    const r = preencher.apply(this, arguments);
    try { const m = M.ler(marcaDe(ex)); mexeu = !!m; tocados = new Set(m ? [...m.fortes, ...m.fracos].map(([g]) => g) : []); escolhidas = new Set(tocados); fortes = m?.fortes || []; fracos = m?.fracos || []; if (m) desenhar(); else acompanhar(); ladoCerto(); abrir(true); } catch (e) { console.error('ap-musculos-cadastro', e); }
    return r;
  };
  const valor = workoutExerciseFormValue;
  workoutExerciseFormValue = function () {
    const v = valor.apply(this, arguments); if (!v) return v;
    const m = marca(); if (m) v.muscleMap = m; else { const p = workoutPlanById(el('PlanId').value), antes = p?.days.find(d => d.id === el('DayId').value)?.exercises.find(x => x.id === el('EditId').value); if (workoutExerciseMode !== 'catalog' && antes?.muscleMap) v.muscleMap = ''; }
    return v;
  };
  const catalogo = workoutCatalogChanges;
  workoutCatalogChanges = function (ex) {
    const r = catalogo.apply(this, arguments), id = r?.catalogId, m = valida(ex); if (!id || !r.changes) return r;
    // grava em quem responde por este nome: o exercício salvo e os de mesmo nome que já tinham marca (nunca duas marcas para um nome)
    const c = r.changes.exerciseCatalog || state.exerciseCatalog, o = r.changes.exerciseCatalogOverrides || state.exerciseCatalogOverrides, d = donos(ex.name, {exerciseCatalog: c, exerciseCatalogOverrides: o}) || [], salvo = d.some(x => x.id === id);
    const mudam = new Set(d.filter(x => (!salvo || x.id === id || x.muscleMap) && (x.muscleMap || '') !== m).map(x => x.id)), com = x => { const y = {...x}; if (m) y.muscleMap = m; else delete y.muscleMap; return y; };
    const doApp = WORKOUT_STARTER_EXERCISES.filter(x => mudam.has(x.id));
    if (c.some(x => mudam.has(x.id))) r.changes.exerciseCatalog = c.map(x => mudam.has(x.id) ? com(x) : x);
    if (doApp.length) r.changes.exerciseCatalogOverrides = {...o, ...Object.fromEntries(doApp.map(x => [x.id, com(o[x.id] || {})]))};
    return r;
  };
  const modelo = window.APStudentModel, LIMITE = 650000; // o mesmo de assertArea e das regras do Firebase
  if (modelo && typeof modelo.makeArea === 'function') {
    const publicar = modelo.makeArea, makeArea = function (estado) {
      const area = publicar.apply(this, arguments);
      try {
        const mapas = {}; for (const p of area?.plans || []) { const fonte = estado?.workoutPlans?.find(x => x.id === p.id); for (const d of p.days || []) { const dia = fonte?.days?.find(x => x.id === d.id); for (const e of d.exercises || []) { const m = marcaDe({name: e.name, muscleMap: dia?.exercises?.find(x => x.id === e.id)?.muscleMap}, estado); if (m) mapas[e.name] = m; } } }
        if (area) { delete area.muscleMaps; if (Object.keys(mapas).length) { area.muscleMaps = mapas; if (new TextEncoder().encode(JSON.stringify(area)).byteLength > LIMITE) delete area.muscleMaps; } } // numa ficha no limite de envio, vai o treino sem o desenho
      } catch (e) { console.error('ap-musculos-cadastro', e); }
      return area;
    };
    for (const k of Object.keys(publicar)) makeArea[k] = publicar[k];
    window.APStudentModel = Object.freeze({...modelo, makeArea});
  }
  window.APMusculosCadastro = Object.freeze({marcaDe, marca});
})();
