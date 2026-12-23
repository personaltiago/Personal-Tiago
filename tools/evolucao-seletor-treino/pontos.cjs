'use strict';
// Trocas de texto [de, para] da correção evolucao-seletor-treino em index.html / ap-progress-sync-source (módulo APEvolutionSelection).
module.exports = [
[`  function controls() {
    const section`, `  // Cada ficha passada ao aluno é um "Treino", numerado pela ordem em que ele começou a treinar; a ficha sem treino feito vem por último.
  const rawPlan = key => { const parts = text(key).split('~'); return parts.length === 2 ? parts[0] : ''; };
  const weekdayOf = item => Number.isInteger(item?.workout?.weekday) ? (item.workout.weekday + 6) % 7 : 7;
  // Copiar um dia por vez cria uma ficha para cada dia. Fichas atuais seguidas, de um dia só, com o mesmo nome e dias da semana
  // diferentes formam um Treino só; ao repetir um dia da semana, começa outro.
  function planGroups() {
    const plans = new Map(), owner = new Map();
    for (const item of available) {
      const id = rawPlan(item.key);
      if (!plans.has(id)) plans.set(id, []);
      plans.get(id).push(item);
    }
    let last = null;
    for (const [id, items] of plans) {
      const item = items[0], day = weekdayOf(item), name = norm(item.planName);
      const single = items.length === 1 && !item.historical && Boolean(name) && day < 7;
      if (single && last && last.name === name && !last.days.has(day)) { last.days.add(day); owner.set(id, last.id); }
      else { owner.set(id, id); last = single ? {id, name, days: new Set([day])} : null; }
    }
    return owner;
  }
  function plans(owner) {
    const first = new Map(), names = new Map(), order = [];
    for (const session of sessions()) {
      const id = owner.get(rawPlan(session.id)), when = Number(session.finishedAt);
      if (Number.isFinite(when) && !(first.get(id) <= when)) first.set(id, when);
    }
    for (const item of available) {
      const id = owner.get(rawPlan(item.key));
      if (!order.includes(id)) order.push(id);
      if (item.planName && !names.has(id)) names.set(id, item.planName);
    }
    const start = id => first.has(id) ? first.get(id) : Infinity;
    order.sort((a, b) => start(a) === start(b) ? 0 : start(a) - start(b));
    return order.map((id, index) => ({id, label: 'Treino ' + (index + 1), name: names.get(id) || ''}));
  }
  const daysOf = (id, owner) => available.filter(item => owner.get(rawPlan(item.key)) === id).sort((a, b) => weekdayOf(a) - weekdayOf(b) || a.label.localeCompare(b.label, 'pt-BR', {numeric: true}));
  function choose(key) {
    selected = key; evSelectedExercise = ''; evDetail = '';
    const scroll = document.getElementById('evMainScroll');
    if (scroll) scroll.scrollTop = 0;
    renderHistory();
  }
  function controls() {
    const owner = planGroups(), list = plans(owner), current = owner.get(rawPlan(selected));
    const section`],
[`    label.textContent = 'Evolução por treino';`, `    label.textContent = 'Dia';
    if (list.length) {
      const planLabel = document.createElement('label'), planSelect = document.createElement('select');
      planLabel.htmlFor = planSelect.id = 'apEvolutionPlan'; planLabel.textContent = 'Treino';
      for (const plan of list) {
        const option = document.createElement('option');
        option.value = plan.id; option.textContent = plan.label; planSelect.append(option);
      }
      planSelect.value = current;
      planSelect.addEventListener('change', () => {
        const days = daysOf(planSelect.value, owner), before = available.find(item => item.key === selected);
        const next = days.find(item => weekdayOf(item) < 7 && weekdayOf(item) === weekdayOf(before)) || days[0];
        if (next) choose(next.key);
      });
      section.append(planLabel, planSelect);
      const name = list.find(plan => plan.id === current)?.name;
      if (name) { const caption = document.createElement('small'); caption.textContent = name; section.append(caption); }
    }`],
[`    for (const item of available) {
      const option = document.createElement('option');
      option.value = item.key; option.textContent = item.label;`, `    for (const item of daysOf(current, owner)) {
      const option = document.createElement('option');
      option.value = item.key; option.textContent = item.planName && item.label.endsWith(' · ' + item.planName) ? item.label.slice(0, -item.planName.length - 3) : item.label;`],
[`      selected = select.value;
      evSelectedExercise = ''; evDetail = '';
      const scroll = document.getElementById('evMainScroll');
      if (scroll) scroll.scrollTop = 0;
      renderHistory();`, `      choose(select.value);`],
[`    const item = available.find(item => item.key === selected);
    if (item?.planName) {
      const caption = document.createElement('small');
      caption.textContent = item.planName; section.append(caption);
    }
    return section;`, `    return section;`]];
