// Guia do professor no PDF da avaliação (1.12.357). Usa o motor ApRelatorioProfessor (acima, no mesmo bloco).
// Chamado por avaliacoes.html em separateIndividualReportPages: devolve páginas extras logo depois da síntese.
// Duas versões (Tiago, 08/12/2026 07:08): "versão do aluno" (padrão, a que ele manda ao aluno) leva só as falas "Para falar com o
// aluno", numa página "Entendendo sua avaliação"; "versão do professor" leva o guia completo e o arquivo termina em _PROFESSOR.
// Nada aqui grava dados de alunos, usa rede ou mexe em descanso, alarmes ou notificações. Preferência local: só a versão escolhida.
(function () {
  'use strict';
  const CHAVE = 'ap-guia-versao';
  let ultimoRoteiro = '', ultimaPagina = null;
  // padrão: versão do aluno (se esquecer de trocar, o aluno nunca recebe as explicações que são só do professor)
  const versao = () => { try { return localStorage.getItem(CHAVE) === 'professor' ? 'professor' : 'aluno'; } catch (_) { return 'aluno'; } };
  const guardar = valor => { try { localStorage.setItem(CHAVE, valor); } catch (_) {} };
  const ligado = () => true;
  const TITULO_ALUNO = ['Seu resultado', 'Por que olhamos vários números', 'Números que parecem não combinar', 'Seu objetivo', 'Próximos passos'];
  const NIVEL = { conferir: 'Conferir', atencao: 'Atenção', info: 'Para saber' };

  function entrada(dados, sexo, data, skinfoldResult, protocolOf) {
    const protocolo = protocolOf(dados);
    const r = skinfoldResult(sexo, dados.age, dados.folds, protocolo);
    const h = Number.isFinite(dados.height) ? dados.height / 100 : null;
    const per = dados.circumference || {};
    const peso = dados.weight;
    const massaGorda = r && Number.isFinite(peso) ? peso * r.bodyFat / 100 : null;
    return {
      sexo, idade: dados.age, objetivo: dados.objective, data, protocolo, peso, altura: dados.height,
      imc: Number.isFinite(peso) && h ? peso / (h * h) : null,
      gordura: r ? r.bodyFat : null, massaGorda, massaLivre: massaGorda === null ? null : peso - massaGorda,
      rcq: Number.isFinite(per.waist) && Number.isFinite(per.hip) && per.hip ? per.waist / per.hip : null,
      somaDobras: r ? r.sum : null, perimetros: per
    };
  }

  function caixas(esc, paraVoce, paraAluno) {
    return (paraVoce ? `<div class="apg-box apg-voce"><b>Para você</b>${esc(paraVoce)}</div>` : '')
      + (paraAluno ? `<div class="apg-box apg-aluno"><b>Para falar com o aluno</b>“${esc(paraAluno)}”</div>` : '');
  }
  const secao = (classe, titulo, corpo) => `<section class="report-section ${classe}"><h2 class="report-section-title">${titulo}</h2>${corpo}</section>`;
  const listaHtml = (esc, itens) => itens.length ? `<ul>${itens.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>Nada a apontar.</p>';
  const num = v => typeof v === 'number' && Number.isFinite(v);
  // Mesmo arredondamento do relatório (Intl pt-BR), como o fmt do motor.
  const br = (v, casas = 1) => num(v) ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v).replace(/^-0(,0+)?$/, '0$1') : '—';

  function paginas({ d, anterior, create, skinfoldResult, protocolOf, escapeHTML }) {
    if (!ligado() || !window.ApRelatorioProfessor) return [];
    const esc = escapeHTML;
    const atual = entrada(d, d.equation, d.date, skinfoldResult, protocolOf);
    const ant = anterior ? entrada(anterior, d.equation, anterior.date, skinfoldResult, protocolOf) : null;
    const rel = window.ApRelatorioProfessor.interpretar(atual, ant);
    const add = (pagina, html) => { pagina.insertAdjacentHTML('beforeend', html); return pagina; };
    const rs = rel.resumo;
    ultimoRoteiro = [`Roteiro da conversa · ${d.clientName || 'aluno'} · ${rs.data}`, ...rel.roteiro.filter(p => p.paraAluno).map((p, i) => `${i + 1}. ${p.titulo}: ${p.paraAluno}`)].join('\n\n');

    // versão do aluno: só as falas "Para falar com o aluno", sem nada do que é só para o professor
    if (versao() === 'aluno') {
      const pa = create('aluno', 'ENTENDENDO SUA AVALIAÇÃO', 'Entendendo sua avaliação.', 'O que os seus resultados mostram e o que vamos acompanhar.');
      rel.roteiro.forEach((passo, i) => { if (passo.paraAluno) add(pa, secao('apg-fala', esc(TITULO_ALUNO[i] || passo.titulo), `<p class="apg-fala-texto">${esc(passo.paraAluno)}</p>`)); });
      ultimaPagina = pa;
      return [pa];
    }

    // 1. Resumo e pontos de atenção
    const p1 = create('guia', 'GUIA DO PROFESSOR', 'Como ler esta avaliação.', 'Explicações para você e falas prontas para a conversa com o aluno, montadas com os números desta avaliação.');
    // 1.12.358: no guia do professor o resumo vai em quatro quadros em sequência (uma coluna), cada um numa seção própria, para a
    // paginação poder passar para a folha seguinte o que não couber com a letra maior
    add(p1, secao('apg-resumo', 'Resumo', `<p class="apg-meta">Objetivo: <strong>${esc(rs.objetivo)}</strong> · Protocolo: ${esc(rs.protocolo)} · ${esc(rs.data)}</p>`));
    [['O que a avaliação mostra', rs.oQueMostra], ['O que conferir', rs.conferir], ['O que ainda não dá para concluir', rs.naoConcluir], ['O que acompanhar', rs.acompanhar]]
      .forEach(([titulo, itens]) => add(p1, `<section class="report-section apg-resumo-item"><div class="apg-cell"><h3>${titulo}</h3>${listaHtml(esc, itens)}</div></section>`));
    const alertas = rel.alertas.filter(a => a.id !== 'R10');
    if (!alertas.length) add(p1, secao('apg-alerta', 'Pontos de atenção', '<p class="apg-texto">Nenhum ponto de atenção nesta avaliação. Os números combinam entre si.</p>'));
    for (const a of alertas) add(p1, secao('apg-alerta apg-' + a.nivel, `${esc(a.titulo)}<span class="apg-tag apg-tag-${a.nivel}">${NIVEL[a.nivel] || ''}</span>`,
      `<p class="apg-texto">${esc(a.texto)}</p>${caixas(esc, a.paraVoce, a.paraAluno)}`));

    // 2. Roteiro da conversa
    const p2 = create('roteiro', 'COMO EXPLICAR AO ALUNO', 'Como explicar ao aluno.', 'Roteiro em cinco passos. Adapte as falas ao seu jeito; os números são desta avaliação.');
    rel.roteiro.forEach((passo, i) => add(p2, secao('apg-passo', `${i + 1}. ${esc(passo.titulo)}`, caixas(esc, passo.paraVoce, passo.paraAluno))));

    // 3. Indicadores, lados e evolução
    const p3 = create('explicados', 'INDICADORES EXPLICADOS', 'O que cada número quer dizer.', 'Significado, leitura nesta avaliação e o cuidado ao interpretar.');
    for (const ind of rel.indicadores) add(p3, secao('apg-indicador', `${esc(ind.nome)}<span class="apg-valor">${esc(br(ind.valor, ind.id === 'imc' || ind.id === 'rcq' ? 2 : 1))}${ind.unidade ? (ind.unidade === '%' ? '' : ' ') + esc(ind.unidade) : ''}</span>`,
      `<p><b>O que é:</b> ${esc(ind.significado)}</p><p><b>Nesta avaliação:</b> ${esc(ind.interpretacao)}</p><p class="apg-cuidado"><b>Cuidado:</b> ${esc(ind.limitacao)}</p>`));
    if (rel.lados.length) add(p3, secao('apg-lados', 'Diferença entre lados',
      `<table class="report-table apg-tabela"><thead><tr><th>Medida</th><th>Esquerdo</th><th>Direito</th><th>Diferença</th></tr></thead><tbody>${rel.lados.map(l => `<tr${l.conferir ? ' class="apg-marcar"' : ''}><td>${esc(l.medida)}</td><td>${br(l.esquerdo)} cm</td><td>${br(l.direito)} cm</td><td>${br(l.diferenca)} cm${l.conferir ? ' · conferir' : ''}</td></tr>`).join('')}</tbody></table><p class="apg-cuidado">A diferença sozinha não indica desequilíbrio muscular. A partir de 2 cm, vale medir de novo os dois lados.</p>`));
    const ev = rel.evolucao;
    if (ev.disponivel) {
      const unidade = l => l.unidade === 'pontos percentuais' ? 'p.p.' : l.unidade;
      add(p3, secao('apg-evolucao', 'Evolução desde a avaliação anterior',
        `<table class="report-table apg-tabela"><thead><tr><th>Indicador</th><th>Anterior</th><th>Atual</th><th>Variação</th></tr></thead><tbody>${ev.linhas.map(l => `<tr${l.comparavel ? '' : ' class="apg-fora"'}><td>${esc(l.indicador)} (${esc(l.unidade === 'pontos percentuais' ? '%' : l.unidade)})</td><td>${br(l.anterior)}</td><td>${br(l.atual)}</td><td>${l.comparavel ? (l.variacao > 0 ? '+' : l.variacao < 0 ? '−' : '') + br(Math.abs(l.variacao)) + ' ' + esc(unidade(l)) : 'não comparável'}</td></tr>`).join('')}</tbody></table>${ev.leitura.map(t => `<p class="apg-cuidado">${esc(t)}</p>`).join('')}`));
    } else add(p3, secao('apg-evolucao', 'Evolução', `<p class="apg-texto">${ant ? 'Não há medidas comparáveis com a avaliação anterior.' : 'Esta é a primeira avaliação: ainda não há evolução para comparar. Não preencha com zeros nem fale em melhora ou piora.'}</p>`));

    // anotações no fim do guia (separadas do texto automático)
    add(p3, secao('apg-notas-secao', 'Anotações do professor',
      `<p class="apg-texto">Suas decisões e combinados com o aluno. Este espaço não é preenchido pelo app.</p><div class="apg-notas">${d.notes ? esc(String(d.notes)) : ''}</div>`));

    // 1.12.358: marca as seções do professor (apg-prof) para a letra maior seguir com elas quando a paginação as leva para uma folha de
    // continuação; as anotações (texto livre do professor, pode ser longo) ficam no tamanho de antes
    for (const p of [p1, p2, p3]) p.querySelectorAll('.report-section:not(.apg-notas-secao)').forEach(s => s.classList.add('apg-prof'));
    ultimaPagina = p1;
    return [p1, p2, p3];
  }

  // Barra do relatório: [Guia do professor: ligado/desligado] [Copiar roteiro]
  function atualizarBarra() {
    const acoes = document.querySelector('#report-shell .toolbar-actions');
    if (!acoes) return;
    let alternar = document.getElementById('apg-alternar'), copiar = document.getElementById('apg-copiar');
    if (!alternar) {
      alternar = document.createElement('button'); alternar.type = 'button'; alternar.id = 'apg-alternar'; alternar.className = 'secondary-button';
      alternar.addEventListener('click', () => { guardar(versao() === 'aluno' ? 'professor' : 'aluno'); atualizarBarra(); if (typeof window.apRefazerRelatorio === 'function') window.apRefazerRelatorio(); });
      copiar = document.createElement('button'); copiar.type = 'button'; copiar.id = 'apg-copiar'; copiar.className = 'secondary-button';
      copiar.addEventListener('click', copiarRoteiro);
      acoes.prepend(alternar, copiar);
    }
    const professor = versao() === 'professor';
    // só no relatório individual (a comparação de duas avaliações não tem guia); o roteiro só vale enquanto a página dele estiver aberta
    const conteudo = document.getElementById('report-content');
    alternar.hidden = !(conteudo && conteudo.querySelector('[data-individual-page]'));
    alternar.textContent = professor ? 'PDF: versão do professor' : 'PDF: versão do aluno';
    alternar.setAttribute('aria-pressed', String(professor));
    alternar.classList.toggle('apg-versao-professor', professor);
    alternar.title = professor ? 'Guia completo, só para você. Toque para voltar à versão do aluno antes de enviar.' : 'Pronto para enviar ao aluno: leva só as falas para ele. Toque para ver o guia completo.';
    copiar.textContent = 'Copiar roteiro';
    copiar.hidden = alternar.hidden || !ultimoRoteiro || !(ultimaPagina && ultimaPagina.isConnected);
  }

  async function copiarRoteiro() {
    const botao = document.getElementById('apg-copiar');
    if (!ultimoRoteiro || !botao) return;
    let ok = false;
    try { await navigator.clipboard.writeText(ultimoRoteiro); ok = true; } catch (_) {
      const area = document.createElement('textarea'); area.value = ultimoRoteiro; area.setAttribute('readonly', ''); area.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(area); area.select();
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      area.remove();
    }
    botao.textContent = ok ? 'Roteiro copiado' : 'Não foi possível copiar';
    setTimeout(() => { botao.textContent = 'Copiar roteiro'; }, 2200);
  }

  // nome do arquivo: a versão do professor termina em _PROFESSOR, para não ser enviada por engano
  const sufixoArquivo = () => versao() === 'professor' ? '_PROFESSOR' : '';
  window.ApGuiaProfessor = { paginas, ligado, versao, sufixoArquivo, roteiro: () => ultimoRoteiro };
  function iniciar() {
    atualizarBarra();
    const conteudo = document.getElementById('report-content');
    if (conteudo && typeof MutationObserver === 'function') new MutationObserver(atualizarBarra).observe(conteudo, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
