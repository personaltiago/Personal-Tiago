'use strict';
// "Baixar catálogo" em PDF por grupo (professor-catalogo-pdf e professor-catalogo-pdf-secoes) no Chromium: página real da referência, exercícios fictícios, sem rede.
// Uso (da raiz): node equipe/testes/navegador/catalogo-pdf/catalogo-pdf-chrome.cjs [pasta-de-saida]   (grava os PDFs e a captura)
// Bancada: Chromium headless, não é o Xiaomi.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), zlib = require('node:zlib');
const {chromium} = require('playwright');
const RAIZ = path.resolve(__dirname, '../../../..'); process.chdir(RAIZ);
const L = require(path.join(RAIZ, 'equipe/canonico/lib.cjs'));
const base = L.referenciaEfetiva(L.lerJson('equipe/canonico/manifesto.json'));
const novo = L.aplicarCorrecao(base, L.lerJson('AgendaPersonal-Professor-Catalogo-PDF-Secoes-Para-Revisar.agenda.json'));
const paginas = {'/': '<!doctype html>', '/prof.html': novo.files['professor.html']};
const saida = process.argv[2]; if (saida) fs.mkdirSync(saida, {recursive: true});
let total = 0, falhas = 0;
const ok = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 900))); };

// Leitor mínimo do PDF: objetos pela tabela xref (se um deslocamento estiver errado, falha aqui), textos na ordem de desenho e destinos.
function lerPdf(buf) {
  const s = buf.toString('latin1'), xref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(s)[1]);
  const linhas = s.slice(xref).split('\n'), qtd = Number(linhas[1].split(' ')[1]), obj = {};
  for (let i = 1; i < qtd; i++) { const de = Number(linhas[2 + i].slice(0, 10)), cab = i + ' 0 obj\n'; if (s.slice(de, de + cab.length) !== cab) throw Error('xref errado no objeto ' + i); obj[i] = de + cab.length; }
  const corpo = r => s.slice(obj[r], s.indexOf('\nendobj', obj[r]));
  const raiz = corpo(Number(/\/Root (\d+)/.exec(s.slice(xref))[1]));
  const arvore = corpo(Number(/\/Pages (\d+)/.exec(raiz)[1])), kids = [.../(\d+) 0 R/g[Symbol.matchAll](/\/Kids\[(.*?)\]/.exec(arvore)[1])].map(x => +x[1]);
  const dec = new TextDecoder('windows-1252');
  const paginas = kids.map(k => {
    const p = corpo(k), c = Number(/\/Contents (\d+)/.exec(p)[1]), d = corpo(c), tam = Number(/\/Length (\d+)/.exec(d)[1]), ini = obj[c] + d.indexOf('stream\n') + 7;
    let raw = buf.subarray(ini, ini + tam); if (/FlateDecode/.test(d.slice(0, 80))) raw = zlib.inflateSync(raw);
    const textos = [...raw.toString('latin1').matchAll(/BT \/(\w) ([\d.]+) Tf ([\d.-]+) ([\d.-]+) Td \(((?:\\.|[^\\)])*)\) Tj/g)].map(t => ({f: t[1], z: +t[2], x: +t[3], y: +t[4],
      t: dec.decode(Buffer.from(t[5].replace(/\\(\d{3}|.)/g, (_, e) => e.length === 3 ? String.fromCharCode(parseInt(e, 8)) : e), 'latin1'))}));
    const an = /\/Annots\[(.*?)\]/.exec(p), anots = an ? [...an[1].matchAll(/(\d+) 0 R/g)].map(x => { const a = corpo(+x[1]), dest = /\/Dest\[(\d+)/.exec(a), uri = /\/URI\(((?:\\.|[^\\)])*)\)/.exec(a), campo = /\/T\((.*?)\)/.exec(a);
      return {r: /\/Rect\[(.*?)\]/.exec(a)[1].split(' ').map(Number), dest: dest ? kids.indexOf(+dest[1]) : null, uri: uri && uri[1].replace(/\\(.)/g, '$1'), campo: campo && campo[1]}; }) : [];
    return {textos, anots, tudo: textos.map(t => t.t).join('\n')};
  });
  return {paginas, texto: s};
}
(async () => {
  const srv = http.createServer((q, r) => { const h = paginas[q.url]; r.writeHead(h ? 200 : 404, {'content-type': 'text/html; charset=utf-8'}); r.end(h || ''); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port, nav = await chromium.launch();
  const c = await nav.newContext({viewport: {width: 393, height: 851}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', acceptDownloads: true});
  await c.route(u => u.hostname !== '127.0.0.1' && /^http/.test(u.protocol), r => r.abort());
  const pg = await c.newPage(), erros = []; pg.on('pageerror', e => erros.push(e.message));
  try {
    await pg.goto(U + '/prof.html'); await pg.waitForTimeout(900);
    const antesErros = erros.length;
    // Caminho do Android: a ponte recebe o arquivo.
    const baixar = async nome => { const r = await pg.evaluate(async () => { const g = []; window.Android = {saveBase64File: (...a) => { g.push(a); }}; const b = document.getElementById('workoutCatalogDownload'), t0 = performance.now(); b.click(); b.click(); const preso = b.disabled;
      while (b.disabled) await new Promise(r => setTimeout(r, 20)); delete window.Android; return {g, preso, ms: Math.round(performance.now() - t0)}; });
      const buf = r.g[0] && Buffer.from(r.g[0][2], 'base64'); if (saida && buf) fs.writeFileSync(path.join(saida, nome + '.pdf'), buf); return {...r, buf}; };
    const itens = () => pg.evaluate(() => workoutCatalogItems().filter(e => e.catalogRemoved !== true).map(e => ({nome: String(e.name).trim(), grupo: e.muscle || (e.muscles || [])[0] || 'Sem grupo muscular', cat: e.category || '', como: e.notes || '', obs: e.observations || '', link: normalizedWorkoutVideoUrl(e.video)})));
    const conferir = (rotulo, pdf, lista) => {
      const P = pdf.paginas, parte = e => e.cat ? (/^(Alongamento|Mobilidade)$/.test(e.cat) ? e.cat : 'Exercícios') : (/^(alongamento|mobilidade)/i.exec(e.nome) || ['Exercícios'])[0].replace(/^./, c => c.toUpperCase());
      const capas = P.map((p, i) => ({p, i})).filter(x => x.p.textos.some(t => t.t === 'GRUPO OU REGIÃO')), partes = ['Exercícios', 'Alongamento', 'Mobilidade'].filter(s => lista.some(e => parte(e) === s));
      ok(rotulo + ': uma capa por parte', capas.length === partes.length, [capas.length, partes]);
      ok(rotulo + ': total na capa', capas.every(({p}) => p.tudo.includes(lista.length + ' registros. Toque em um grupo')));
      capas.forEach(({p}, k) => { const nome = partes[k], daqui = lista.filter(e => parte(e) === nome), nomes = new Map(); for (const e of daqui) nomes.set(e.grupo, (nomes.get(e.grupo) || 0) + 1);
        const linhas = p.textos.filter(t => t.f === 'B' && t.z === 12.4).map(t => [t.t, +p.textos.find(q => q.f === 'R' && q.y === t.y).t]), grupos = p.anots.filter(a => a.dest !== null && a.r[1] < 614), abas = p.anots.filter(a => a.r[1] === 615);
        ok(`${rotulo}, ${nome}: grupos e contagens`, linhas.length === nomes.size && linhas.every(([g, q]) => nomes.get(g) === q), linhas);
        ok(`${rotulo}, ${nome}: abas com os totais levam a cada parte`, abas.length === partes.length && abas.every((a, i) => a.dest === capas[i].i) && partes.every(s => p.tudo.includes(s + '  ' + lista.filter(e => parte(e) === s).length)));
        ok(`${rotulo}, ${nome}: cada grupo abre a lista da própria parte`, grupos.length === linhas.length && grupos.every((a, i) => { const x = P[a.dest].textos; return x[2].t === linhas[i][0].toUpperCase() && x[1].t === (k ? nome.toUpperCase() : 'ÍNDICE DO GRUPO') && x[3].t.startsWith(linhas[i][1] + ' registro'); }));
        const fim = k + 1 < capas.length ? capas[k + 1].i : P.length, tits = P.slice(capas[k].i, fim).flatMap(q => q.textos[1].t.includes('  /  ') && !q.tudo.includes('(CONTINUAÇÃO)') ? [q.textos[2].t] : []);
        ok(`${rotulo}, ${nome}: só as fichas dela, com o grupo escrito`, tits.length === daqui.length && tits.every(t => k ? t.startsWith(nome.toUpperCase() + ' / ') : !/^(ALONGAMENTO|MOBILIDADE)/.test(t)), [tits.length, daqui.length]);
        ok(`${rotulo}, ${nome}: "Todos os grupos" volta para a capa dela`, P.slice(capas[k].i + 1, fim).every(q => q.anots.some(a => a.r[0] === 21 && a.dest === capas[k].i))); });
      let ruins = [], vistos = 0;
      P.forEach((p, i) => { if (!p.tudo.includes('Toque no nome para abrir a ficha')) return; const itensLista = p.anots.filter(a => a.dest !== null && a.r[0] === 24 && a.r[2] === 396 && a.r[1] > 45 && a.r[1] < 612);
        for (const a of itensLista) { vistos++; const num = p.textos.find(t => t.f === 'B' && t.x === 24 && t.y > a.r[1] && t.y < a.r[3]), alvo = P[a.dest], cont = alvo.textos[1].t.split('  /  ')[0];
          const nome = p.textos.filter(t => t.x === 53 && t.y > a.r[1] && t.y < a.r[3]).map(t => t.t).join(' '), tit = alvo.textos.filter(t => t.f === 'T').map(t => t.t).join(' ');
          if (num.t !== cont || nome.replace(/ /g, '') !== tit.replace(/ /g, '')) ruins.push([i + 1, num.t, cont, nome, tit]); } });
      ok(rotulo + ': todo nome da lista abre a própria ficha', vistos === lista.length && !ruins.length, [vistos, ruins.slice(0, 3)]);
      ok(rotulo + ': numeração das páginas', P.every((p, i) => capas.some(c => c.i === i) || p.textos.some(t => t.y === 19 && t.t === String(i + 1))));
      ok(rotulo + ': nada fora das margens nem sobre o rodapé', P.every(p => p.textos.every(t => t.x >= 24 && t.y >= 19 && (t.y >= 57 || t.y <= 27))), P.map((p, i) => [i + 1, p.textos.find(t => t.x < 24 || (t.y < 57 && t.y > 27))]).filter(x => x[1]).slice(0, 4));
      const uris = P.flatMap(p => p.anots.filter(a => a.uri).map(a => a.uri)), cl = lista.filter(e => e.link).map(e => e.link);
      ok(rotulo + ': todos os links, sem perder nem trocar', [...uris].sort().join('\n') === cl.sort().join('\n'), [uris.length, cl.length]);
      const campos = P.flatMap(p => p.anots.filter(a => a.campo).map(a => a.campo)), q = k => lista.filter(e => !String(e[k]).trim()).length;
      ok(rotulo + ': um campo para cada item em branco', new Set(campos).size === campos.length && campos.filter(x => /^link/.test(x)).length === q('link') && campos.filter(x => /^how/.test(x)).length === q('como') && campos.filter(x => /^obs/.test(x)).length === q('obs'), [campos.length, q('link'), q('como'), q('obs')]);
    };
    const a = await baixar('catalogo-do-app'); ok('Android: um arquivo só, mesmo com dois toques; botão travado enquanto monta', a.g.length === 1 && a.preso, [a.g.length, a.preso]);
    ok('Android: nome e tipo', /^Agenda-Personal-Catalogo-por-Grupo_\d{4}-\d\d-\d\d_[\d-]+\.pdf$/.test(a.g[0][0]) && a.g[0][1] === 'application/pdf', a.g[0].slice(0, 2));
    let lista = await itens(), pdf = lerPdf(a.buf); conferir('catálogo do app', pdf, lista);
    console.log(`       ${lista.length} exercícios, ${pdf.paginas.length} páginas, ${a.buf.length} bytes, ${a.ms} ms`);
    ok('textos inteiros: como fazer e observação de cada exercício', (() => { const t = pdf.paginas.map(p => p.tudo).join('\n').replace(/\s+/g, ''); return lista.every(e => [e.como, e.obs].every(v => t.includes(v.normalize('NFC').replace(/\s+/g, '')))); })());
    // Exercício criado à mão, pelo formulário da tela, entra no próximo download; editado, sai com o texto novo.
    await pg.evaluate(() => openWorkoutCatalog()); await pg.click('#workoutCatalogDialog button:has-text("+ Criar exercício")');
    const preencher = async (nome, como) => { await pg.fill('#workoutExerciseName', nome); await pg.selectOption('#workoutExerciseMuscle', 'Peito'); await pg.fill('#workoutExerciseVideo', 'https://youtu.be/zzTESTEzz01');
      await pg.fill('#workoutExerciseNotes', como); await pg.fill('#workoutExerciseObservations', 'Cuidado fictício.'); await pg.evaluate(() => document.getElementById('workoutExerciseForm').requestSubmit()); await pg.waitForTimeout(400); };
    await preencher('Aaa Exercício Manual', 'Primeiro texto.');
    const m1 = lerPdf((await baixar('manual')).buf), lm = await itens(); conferir('criado à mão', m1, lm);
    const ficha = pdf => pdf.paginas.find(p => p.textos.some(t => t.f === 'T' && /^Aaa Exercício/.test(t.t)));
    ok('criado à mão: um a mais, no grupo certo, com link, como fazer e observação', lm.length === lista.length + 1 && ficha(m1) && ficha(m1).textos[2].t === 'PEITO' && /Primeiro texto\.[\s\S]*Cuidado fictício\./.test(ficha(m1).tudo) && ficha(m1).anots.some(x => x.uri === 'https://youtu.be/zzTESTEzz01'), ficha(m1) && ficha(m1).tudo);
    await pg.evaluate(() => openCatalogExerciseEditor(state.exerciseCatalog.find(e => e.name === 'Aaa Exercício Manual').id)); await preencher('Aaa Exercício Editado', 'Segundo texto.');
    const m2 = lerPdf((await baixar('manual-editado')).buf);
    ok('editado: sai com o nome e o texto novos, sem duplicar', (await itens()).length === lm.length && ficha(m2) && /Editado[\s\S]*Segundo texto/.test(ficha(m2).tudo) && !m2.paginas.some(p => p.tudo.includes('Primeiro texto.') || p.tudo.includes('Exercício Manual')));
    // Alongamento e mobilidade criados à mão: vale a categoria; sem categoria, o começo do nome; categoria escolhida ganha do nome.
    await pg.evaluate(() => { state.exerciseCatalog.push({id: 'p1', name: 'Zz fictício A', muscle: 'Peito', category: 'Alongamento'}, {id: 'p2', name: 'Mobilidade fictícia B', muscle: 'Tríceps', category: ''},
      {id: 'p3', name: 'Alongamento fictício C', muscle: 'Peito', category: 'Funcional'}, {id: 'p4', name: 'Zz fictício D', muscle: '', category: 'Mobilidade'}); });
    const ps = lerPdf((await baixar('partes')).buf); conferir('partes', ps, await itens());
    const rot = n => { const p = ps.paginas.find(p => p.textos.some(t => t.f === 'T' && t.t === n)); return p && p.textos[2].t; };
    ok('partes: cada um no lugar certo', rot('Zz fictício A') === 'ALONGAMENTO / PEITO' && rot('Mobilidade fictícia B') === 'MOBILIDADE / TRÍCEPS' && rot('Alongamento fictício C') === 'PEITO' && rot('Zz fictício D') === 'MOBILIDADE / SEM GRUPO MUSCULAR', ['Zz fictício A', 'Mobilidade fictícia B', 'Alongamento fictício C', 'Zz fictício D'].map(rot));
    // Casos difíceis, com dados fictícios.
    await pg.evaluate(() => { const longo = Array.from({length: 60}, (_, i) => `Passo ${i + 1}: mantenha o controle e respire.`).join('\n');
      state.exerciseCatalog.push(...[
        {id: 'f1', name: 'Exercício 💪 Fictício (teste) \\ barra', muscle: 'Peito', notes: 'Suba → desça ≥ 3 s 🔥 “aspas” — travessão', observations: '', video: 'youtu.be/abcdefghijk'},
        {id: 'f2', name: 'Texto muito longo', muscle: 'Zona inventada', notes: longo, observations: longo, video: 'https://example.com/a_(b)?q=' + 'x'.repeat(200)},
        {id: 'f3', name: 'Nome '.repeat(40).trim(), muscle: '', muscles: ['Dorsal'], notes: '', observations: 'Só observação.', video: ''},
        {id: 'f4', name: 'X'.repeat(120), muscle: '', notes: '', observations: '', video: ''},
        {id: 'f5', name: '🔥', muscle: 'Peito', notes: 'Médio. '.repeat(110), observations: '', video: 'javascript:alert(1)'},
        {id: 'f6', name: 'Apagado do catálogo', muscle: 'Peito', catalogRemoved: true}]); });
    const b = await baixar('casos-dificeis'); lista = await itens(); pdf = lerPdf(b.buf); 
    const tudo = pdf.paginas.map(p => p.tudo).join('\n');
    ok('difíceis: texto longo continua em outra página, sem perder linha', Array.from({length: 60}, (_, i) => `Passo ${i + 1}: mantenha`).every(p => tudo.split(p).length === 3) && tudo.includes('(CONTINUAÇÃO)'));
    ok('difíceis: emoji sai, símbolo vira equivalente', tudo.includes('Exercício Fictício (teste) \\ barra') && tudo.includes('Suba -> desça >= 3 s “aspas” — travessão'));
    ok('difíceis: grupo desconhecido antes de "Sem grupo muscular"', /Flexores[\s\S]*Zona inventada[\s\S]*Sem grupo muscular/.test(pdf.paginas[0].tudo), pdf.paginas[0].tudo);
    ok('difíceis: apagado não aparece e link inválido não vira link', !tudo.includes('Apagado do catálogo') && !pdf.texto.includes('javascript:'));
    ok('difíceis: nada fora das margens', pdf.paginas.every(p => p.textos.every(t => t.x >= 24 && (t.y >= 57 || t.y <= 27))));
    ok('difíceis: campos dentro da página e com altura útil', pdf.paginas.every(p => p.anots.filter(x => x.campo).every(x => x.r[1] >= 57 && x.r[3] - x.r[1] >= 30)), pdf.paginas.flatMap(p => p.anots.filter(x => x.campo && (x.r[1] < 57 || x.r[3] - x.r[1] < 30))));
    ok('difíceis: links com parênteses preservados', pdf.paginas.some(p => p.anots.some(x => x.uri && x.uri.startsWith('https://example.com/a_(b)?q=xxx'))));
    // Só uma parte no catálogo: sem abas, capa como no modelo.
    const um = await pg.evaluate(() => { window._wi = workoutCatalogItems; workoutCatalogItems = () => window._wi().filter(e => !/^(Alongamento|Mobilidade)/.test(e.category || '') && !/^(along|mobil)/i.test(e.name)); }).then(() => baixar('so-exercicios')); await pg.evaluate(() => { workoutCatalogItems = window._wi; });
    ok('uma parte só: sem abas', !lerPdf(um.buf).paginas[0].anots.some(a => a.r[1] === 615));
    // WebView sem CompressionStream e navegador comum.
    const s = await pg.evaluate(() => { window._cs = window.CompressionStream; window.CompressionStream = undefined; }).then(() => baixar('sem-compressao')); await pg.evaluate(() => { window.CompressionStream = window._cs; });
    ok('sem CompressionStream: PDF válido e igual em conteúdo', lerPdf(s.buf).paginas.map(p => p.tudo).join() === pdf.paginas.map(p => p.tudo).join(), s.buf.length);
    await pg.evaluate(() => { openWorkoutCatalog(); }); await pg.waitForTimeout(500);
    const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('#workoutCatalogDownload')]); const f = fs.readFileSync(await d.path());
    ok('navegador: baixa o PDF', /\.pdf$/.test(d.suggestedFilename()) && f.subarray(0, 5).toString() === '%PDF-', d.suggestedFilename());
    const x = await pg.evaluate(() => { const e = document.getElementById('workoutCatalogDownload'); return [e.textContent, e.getAttribute('aria-label'), e.disabled, e.hasAttribute('aria-busy')]; });
    ok('botão: mesmo texto, rótulo em PDF, liberado no fim', x[0] === 'Baixar catálogo' && /PDF/.test(x[1]) && !x[2] && !x[3], x);
    if (saida) await pg.screenshot({path: path.join(saida, 'tela.png')});
    // Falha ao salvar: avisa e libera.
    const e = await pg.evaluate(async () => { window.Android = {saveBase64File: () => false}; const bt = document.getElementById('workoutCatalogDownload'); bt.click(); while (bt.disabled) await new Promise(r => setTimeout(r, 20)); delete window.Android; return document.body.innerText.includes('Não foi possível baixar o catálogo'); });
    ok('falha ao salvar: avisa e o botão volta', e);
    ok('nenhum erro de JS novo', erros.length === antesErros, erros);
  } finally { await nav.close(); srv.close(); }
  console.log(`${total - falhas}/${total}`); process.exit(falhas ? 1 : 0);
})();
