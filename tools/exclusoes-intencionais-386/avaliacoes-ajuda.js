  const AP_MARCAS_K = 'agenda_marcas_exclusao_v1_R2EmnDVcvMWt7TjPxOP6DjW1VOn1';
  function apMarcasLer() { try { const v = JSON.parse(localStorage.getItem(AP_MARCAS_K) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } }
  function apMarcarAvaliacoes(ids) {
    // Chamada só depois de gravar a exclusão. A marca fica fora do backup e é reunida à agenda pela página do professor.
    try {
      const atual = apMarcasLer(), agora = new Date().toISOString(), mapa = { ...(atual.assessments && typeof atual.assessments === 'object' ? atual.assessments : {}) };
      for (const id of ids) if (typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,160}$/.test(id) && !['__proto__', 'prototype', 'constructor'].includes(id) && !Object.hasOwn(mapa, id)) mapa[id] = agora;
      localStorage.setItem(AP_MARCAS_K, JSON.stringify({ ...atual, assessments: mapa }));
    } catch (_) { /* a exclusão já foi gravada; sem a marca ela só não é protegida contra restauração */ }
  }
  function apFiltrarMarcas(state) {
    const mapa = apMarcasLer().assessments;
    if (!mapa || typeof mapa !== 'object' || !state || !Array.isArray(state.clients)) return state;
    for (const client of state.clients) if (Array.isArray(client.assessments)) client.assessments = client.assessments.filter(item => !(item && Object.hasOwn(mapa, item.id)));
    return state;
  }
