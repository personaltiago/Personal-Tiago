  const compare = new Intl.Collator('pt-BR', {numeric:true, sensitivity:'base'}).compare;
  const undeterminedGroup = 'Sem grupo muscular';
  // Ordem do corpo, de cima para baixo. Grupo fora da lista entra depois, em ordem alfabética; "Sem grupo muscular" é sempre o último.
  const groupOrder = ['Peito','Dorsal','Ombros','Trapézio','Bíceps','Tríceps','Antebraço','Abdômen','Lombar','Quadríceps','Posterior de coxa',
    'Glúteos','Adutores','Panturrilhas','Inferiores','Quadril','Flexores do quadril','Tornozelo','Cervical','Coluna','Coluna torácica','Corpo inteiro'];

  function text(value){
    return String(value ?? '').normalize('NFC').replace(/\r\n?/g, '\n').trim();
  }

  // Alongamento e mobilidade têm partes próprias, com os seus grupos musculares. Vale a categoria escolhida no exercício;
  // só quando ela está vazia o nome decide ("Alongamento de…", "Mobilidade de…").
  const sectionNames = ['Exercícios', 'Alongamento', 'Mobilidade'];
  function sectionOf(exercise){
    const category = text(exercise.category);
    if (category) return Math.max(0, sectionNames.indexOf(category));
    const name = text(exercise.name).toLowerCase();
    return name.startsWith('alongamento') ? 1 : name.startsWith('mobilidade') ? 2 : 0;
  }

  function catalogSections(){
    const sections = sectionNames.map(name => ({name, grouped: new Map()}));
    for (const exercise of workoutCatalogItems()) {
      if (exercise.catalogRemoved === true) continue;
      const {grouped} = sections[sectionOf(exercise)];
      const group = [exercise.muscle, ...(Array.isArray(exercise.muscles) ? exercise.muscles : [])].map(text).find(Boolean) || undeterminedGroup;
      if (!grouped.has(group)) grouped.set(group, []);
      grouped.get(group).push({
        id: String(exercise.id),
        name: text(exercise.name) || 'Exercício sem nome',
        how: text(exercise.notes),
        note: text(exercise.observations),
        link: normalizedWorkoutVideoUrl(exercise.video)
      });
    }
    const rank = group => group === undeterminedGroup ? 1000 : (groupOrder.indexOf(group) + 1 || 900);
    return sections.filter(section => section.grouped.size).map(({name, grouped}) => {
      const groups = [...grouped]
        .sort(([a], [b]) => rank(a) - rank(b) || compare(a, b))
        .map(([group, items]) => ({name: group, items: items.sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id))}));
      return {name, groups, total: groups.reduce((sum, group) => sum + group.items.length, 0)};
    });
  }

  // Inter e Manrope (SIL Open Font License 1.1), só com os caracteres do português: B = Inter Bold, R = Inter Regular, T = Manrope Bold.
  const FONTS = /*FONTES*/;
  const CP1252 = {8364:128,8218:130,8222:132,8230:133,710:136,8249:139,338:140,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,8250:155,339:156};
  const REPLACE = {'\u2212':'-','\u2010':'-','\u2011':'-','\u2264':'<=','\u2265':'>=','\u2192':'->','\u2190':'<-','\u2032':"'",'\u2033':'"','\u2713':'x'};
  const C = {bar:'.0784 .1725 .2314', mint:'.6235 .9176 .8392', green:'0 .4157 .3961', title:'.0824 .1804 .2275', body:'.1333 .2235 .2667',
    gray:'.3059 .4039 .451', rule:'.8039 .8627 .8627', soft:'.9255 .9647 .9569', field:'.9529 .9686 .9725', white:'1 1 1'};
  const HOME_ROWS = 26; // com 23 grupos a capa fica no espaçamento normal; até 26 ele aperta um pouco, depois disso vira segunda página
  const LEFT = 24, RIGHT = 396, WIDTH = 372, LEADING = 1.37;
  const n = value => String(Math.round(value * 1000) / 1000);

  function byteOf(char){
    const code = char.codePointAt(0);
    const byte = code < 256 && (code < 127 || code > 159) ? code : CP1252[code];
    return byte >= 32 && FONTS.R.w[byte - 32] ? byte : 0;
  }
  // Texto que a fonte sabe desenhar: troca símbolos equivalentes, tira acento raro e descarta emoji, em vez de imprimir quadradinhos.
  function printable(value){
    let out = '';
    for (const char of value.replace(/[\t\u00a0\u2000-\u200a\u202f]/g, ' ')) {
      if (char === '\n' || byteOf(char)) out += char;
      else for (const part of REPLACE[char] || char.normalize('NFKD')) if (byteOf(part)) out += part;
    }
    return out.replace(/ {2,}/g, ' ').trim();
  }
  function widthOf(value, font, size){
    let total = 0;
    for (const char of value) total += FONTS[font].w[byteOf(char) - 32] || 0;
    return total * size / 1000;
  }
  function wrap(value, font, size, limit){
    const lines = [];
    for (const paragraph of value.split('\n')) {
      let current = '';
      for (let word of paragraph.split(' ').filter(Boolean)) {
        if (current && widthOf(current + ' ' + word, font, size) <= limit) { current += ' ' + word; continue; }
        if (current) lines.push(current);
        while (widthOf(word, font, size) > limit) {
          let cut = word.length - 1;
          while (cut > 1 && widthOf(word.slice(0, cut), font, size) > limit) cut--;
          lines.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        current = word;
      }
      lines.push(current);
    }
    return lines;
  }
  // Primeiro tamanho em que o texto cabe em "max" linhas; se nem no menor couber, termina em reticências.
  function fit(value, font, sizes, limit, max){
    for (const size of sizes) {
      const lines = wrap(value, font, size, limit);
      if (lines.length <= max(size)) return {size, lines};
    }
    const size = sizes[sizes.length - 1], lines = wrap(value, font, size, limit).slice(0, max(size));
    let last = lines[lines.length - 1];
    while (last && widthOf(last + '…', font, size) > limit) last = last.slice(0, -1);
    lines[lines.length - 1] = last + '…';
    return {size, lines};
  }
  function pdfString(value){
    let out = '';
    for (const char of value) {
      const byte = byteOf(char);
      out += byte === 40 || byte === 41 || byte === 92 ? '\\' + char : byte > 126 ? '\\' + byte.toString(8) : byte ? char : '';
    }
    return '(' + out + ')';
  }
  function unicodeString(value){
    let hex = 'FEFF';
    for (let i = 0; i < value.length; i++) hex += value.charCodeAt(i).toString(16).padStart(4, '0');
    return '<' + hex + '>';
  }

  class Page {
    constructor(){ this.ops = []; this.annots = []; }
    text(x, y, font, size, color, value){
      this.ops.push(color + ' rg BT /' + font + ' ' + n(size) + ' Tf ' + n(x) + ' ' + n(y) + ' Td ' + pdfString(value) + ' Tj ET');
    }
    right(x, y, font, size, color, value){ this.text(x - widthOf(value, font, size), y, font, size, color, value); }
    center(x, y, font, size, color, value){ this.text(x - widthOf(value, font, size) / 2, y, font, size, color, value); }
    rect(x, y, width, height, color){ this.ops.push(color + ' rg ' + [x, y, width, height].map(n).join(' ') + ' re f'); }
    rule(y, x = LEFT){ this.rect(x, y, RIGHT - x, .7, C.rule); }
    box(x, y, width, height, color){
      const r = 4, k = 1.7888, X = x + width, Y = y + height;
      this.ops.push(color + ' rg ' + [[x + r, y, 'm'], [X - r, y, 'l'], [X - k, y, X, y + k, X, y + r, 'c'], [X, Y - r, 'l'], [X, Y - k, X - k, Y, X - r, Y, 'c'],
        [x + r, Y, 'l'], [x + k, Y, x, Y - k, x, Y - r, 'c'], [x, y + r, 'l'], [x, y + k, x + k, y, x + r, y, 'c']]
        .map(step => step.map(v => typeof v === 'number' ? n(v) : v).join(' ')).join(' ') + ' h f');
    }
    tabs(items){
      const width = (WIDTH - 4 * (items.length - 1)) / items.length;
      items.forEach(({label, active, target}, i) => {
        const x = LEFT + i * (width + 4), size = Math.min(10, 10 * (width - 4) / widthOf(label, 'B', 10));
        this.box(x, 615, width, 26, active ? C.green : C.soft);
        this.center(x + width / 2, 624, 'B', size, active ? C.white : C.green, label);
        this.link([x, 615, x + width, 641], target);
      });
    }
    link(rect, target){ this.annots.push({rect, target}); }
    field(rect, name, label, size, max){ this.annots.push({rect, name, label, size, max}); }
    frame(right){
      this.rect(0, 717, 420, 43, C.bar);
      this.text(LEFT, 733, 'B', 11, C.white, 'AGENDA PERSONAL');
      this.right(RIGHT, 733, 'B', 10, C.mint, right);
    }
    footer(number, home, label, target){
      this.rule(44.3);
      this.text(LEFT, 19, 'B', 11, C.green, 'Todos os grupos');
      this.right(RIGHT, 19, 'B', 11, C.green, label);
      this.center(210, 19, 'R', 10, C.gray, String(number));
      this.link([21, 3, 191, 43], home);
      this.link([258, 3, 401, 43], target);
    }
  }
  const pad = value => String(value).padStart(2, '0');
  const plural = count => count + (count === 1 ? ' registro' : ' registros');
  const chunks = (list, size) => Array.from({length: Math.ceil(list.length / size)}, (_, i) => list.slice(i * size, (i + 1) * size));

  // Capa de cada parte. Com mais de uma parte, as abas levam de uma para a outra e a tabela desce para dar lugar a elas.
  function drawHome(section, sections, total, date, hasFields){
    const tabs = sections.length > 1, down = tabs ? 33 : 0, top = 603.1 - down;
    chunks(section.groups, HOME_ROWS).forEach((part, index) => {
      const page = section.pages[index], step = Math.min(24.55, (top - 63) / (part.length - 1 || 1));
      page.frame(date);
      page.text(LEFT, 678, 'T', 27, C.title, 'Catálogo de exercícios');
      page.text(LEFT, 655, 'R', 12, C.gray, plural(total) + '. Toque em um grupo para ver a lista.');
      if (tabs) page.tabs(sections.map(other => ({label: other.name + '  ' + other.total, active: other === section, target: other.pages[0]})));
      page.text(LEFT, 628 - down, 'B', 9.6, C.green, 'GRUPO OU REGIÃO');
      page.right(372, 628 - down, 'B', 9.6, C.green, 'REGISTROS');
      page.rule(619.3 - down);
      part.forEach((group, row) => {
        const y = top - row * step;
        page.text(LEFT, y, 'B', 12.4, C.title, fit(group.label, 'B', [12.4, 10.5], 300, () => 1).lines[0]);
        page.right(372, y, 'R', 12, C.gray, String(group.items.length));
        page.text(387.533, y - .1, 'B', 15, C.green, '›');
        page.rule(y - 8.35 * step / 24.55);
        page.link([LEFT, y - 7.6, RIGHT, y - 7.6 + step - .05], group.pages[0]);
      });
      const next = section.pages[index + 1];
      if (next) { page.right(RIGHT, 27, 'B', 11, C.green, 'Mais grupos'); page.link([258, 11, 401, 47], next); }
      if (hasFields) page.text(LEFT, 27, 'R', 11, C.gray, 'Os campos em branco podem ser preenchidos no PDF.');
    });
  }

  function drawGroup(group, home){
    const parts = chunks(group.items, 20), count = group.items.length;
    parts.forEach((part, index) => {
      const page = group.pages[index], tabs = parts.length > 1;
      page.frame(group.section ? group.section.toUpperCase() : 'ÍNDICE DO GRUPO');
      const title = fit(group.label.toUpperCase(), 'T', [24.5, 21, 18, 15, 12], WIDTH, () => 1);
      page.text(LEFT, 678, 'T', title.size, C.title, title.lines[0]);
      page.text(LEFT, 655, 'R', 11.6, C.gray, plural(count) + '   /   Toque no nome para abrir a ficha.');
      if (tabs) page.tabs(parts.map((items, tab) => {
        const first = tab * 20 + 1, last = first + items.length - 1;
        return {label: first === last ? String(first) : first + '–' + last, active: tab === index, target: group.pages[tab]};
      }));
      const top = tabs ? 586 : 613;
      page.rule(top + 17.3);
      part.forEach((entry, row) => {
        const y = top - row * 27.5, name = fit(entry.title, 'R', [12.2, 10.9, 9.4], 343, size => size > 12 ? 1 : 2);
        page.text(LEFT, y, 'B', 10.1, C.green, pad(index * 20 + row + 1));
        if (name.lines.length === 1) page.text(53, y + (name.size > 12 ? 0 : .5), 'R', name.size, C.title, name.lines[0]);
        else { page.text(53, y + 6.9, 'R', name.size, C.title, name.lines[0]); page.text(53, y - 5.6, 'R', name.size, C.title, name.lines[1]); }
        page.rule(y - 10.2);
        page.link([LEFT, y - 9.4, RIGHT, y + 18], entry.pages[0]);
      });
      const next = group.pages[index + 1];
      page.footer(page.number, home, next ? 'Próxima lista' : 'Primeira ficha', next || group.items[0].pages[0]);
    });
  }

  // Desenha a ficha e devolve as páginas dela: uma, ou mais se o professor escreveu um texto que não cabe na primeira.
  function drawEntry(entry, group, position, serial){
    const pages = [];
    let page, y;
    const start = () => {
      page = new Page();
      pages.push(page);
      page.frame(pad(position) + '  /  ' + pad(group.items.length));
      const label = fit((group.section ? group.section + '  /  ' : '').toUpperCase() + group.label.toUpperCase(), 'B', [12, 9], WIDTH, () => 1);
      page.text(LEFT, 687, 'B', label.size, C.green, label.lines[0]);
      const title = fit(entry.title, 'T', [23.6, 20.4, 17, 14], WIDTH, size => size > 21 ? 2 : size > 16 ? 3 : 4);
      title.lines.forEach((line, i) => page.text(LEFT, 656 - 28 * i, 'T', title.size, C.title, line));
      y = 656 - 28 * (title.lines.length - 1);
    };
    const heading = (label, suffix = '') => {
      page.text(LEFT, y, 'B', 10.7, C.green, label + suffix);
      page.rule(y + 2.9, LEFT + widthOf(label + suffix, 'B', 10.7) + 9);
    };
    start();
    page.text(LEFT, y - 29, 'B', 10.7, C.green, 'LINK');
    if (entry.link) {
      const shown = fit(printable(entry.link).replace(/\n/g, ''), 'R', [10.5, 10.2, 9.9, 9.6, 9.3, 8.6, 8], 317, () => 1);
      page.box(67, y - 39, 329, 27, C.soft);
      page.text(75, y - 29, 'R', shown.size, C.green, shown.lines[0]);
      page.link([67, y - 39, RIGHT, y - 12], entry.link);
      y -= 70;
    } else {
      page.field([LEFT, y - 66, RIGHT, y - 36], 'link_' + serial, 'Link | ' + entry.title, 10, 255);
      y -= 97;
    }

    const how = entry.how ? printable(entry.how) : '', note = entry.note ? printable(entry.note) : '';
    // O corpo é 14,2; só diminui (até 11,8) quando isso evita uma segunda página.
    const room = size => {
      const height = value => wrap(value, 'R', size, WIDTH).length * size * LEADING;
      return y - (how ? 24.2 + height(how) : 100) - (note ? 40 + height(note) : 120);
    };
    const size = [14.2, 13.4, 12.6, 11.8].find(value => room(value) > 42) || 14.2, step = size * LEADING;
    const paragraph = (value, label) => {
      heading(label);
      y -= 24.2;
      for (const line of wrap(value, 'R', size, WIDTH)) {
        if (y < 58) { start(); y -= 42; heading(label, ' (CONTINUAÇÃO)'); y -= 24.2; }
        if (line) page.text(LEFT, y, 'R', size, C.body, line);
        y -= step;
      }
      y += step;
    };
    const blank = (label, name, height) => {
      heading(label);
      page.field([LEFT, y - 10 - height, RIGHT, y - 10], name + '_' + serial, label + ' | ' + entry.title, 12, 1200);
      y -= 10 + height;
    };
    const newPageUnless = space => { if (y - space < 58) { start(); y -= 42; } };

    if (how) { paragraph(how, 'COMO FAZER'); y -= 35.254; }
    else {
      const noteHeight = note ? 40 + wrap(note, 'R', size, WIDTH).length * step : 0;
      blank('COMO FAZER', 'how', note ? Math.max(60, Math.min(234, y - 10 - 30 - 24.2 - noteHeight - 20)) : Math.floor((y - 10 - 67 - 40) / 2));
      y -= 30;
    }
    if (note) { newPageUnless(24.2); paragraph(note, 'OBSERVAÇÃO'); }
    else { newPageUnless(90); blank('OBSERVAÇÃO', 'obs', y - 10 - 67); }
    return pages;
  }

  async function deflate(bytes){
    if (typeof CompressionStream !== 'function') return null;
    try { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); }
    catch (_) { return null; }
  }

  async function writePdf(pages, sections, now){
    const encoder = new TextEncoder(), chunksOut = [], offsets = [];
    let length = 0, last = 0;
    const put = part => { const bytes = typeof part === 'string' ? encoder.encode(part) : part; chunksOut.push(bytes); length += bytes.length; };
    const id = () => ++last;
    const object = (ref, body) => { offsets[ref] = length; put(ref + ' 0 obj\n' + body + '\nendobj\n'); };
    const stream = (ref, dict, bytes, filter) => {
      offsets[ref] = length;
      put(ref + ' 0 obj\n<<' + dict + (filter ? '/Filter/FlateDecode' : '') + '/Length ' + bytes.length + '>>\nstream\n');
      put(bytes);
      put('\nendstream\nendobj\n');
    };
    put('%PDF-1.7\n');
    put(new Uint8Array([37, 226, 227, 207, 211, 10]));

    const catalog = id(), tree = id(), resources = id(), helvetica = id(), info = id(), form = id(), fieldRefs = [];
    for (const page of pages) page.ref = id();
    const fontRefs = Object.entries(FONTS).map(([key, font]) => {
      const file = id(), descriptor = id(), ref = id(), flat = Uint8Array.from(atob(font.z), char => char.charCodeAt(0));
      stream(file, '/Length1 ' + font.l, flat, true);
      object(descriptor, '<</Type/FontDescriptor/FontName/AGENDA+' + font.n + '/Flags 32/ItalicAngle 0/StemV ' + (key === 'R' ? 87 : 165) + '/Ascent ' + font.a +
        '/Descent ' + font.d + '/CapHeight ' + font.c + '/FontBBox[' + font.b.join(' ') + ']/FontFile2 ' + file + ' 0 R>>');
      object(ref, '<</Type/Font/Subtype/TrueType/BaseFont/AGENDA+' + font.n + '/Encoding/WinAnsiEncoding/FirstChar 32/LastChar 255/Widths[' + font.w.join(' ') +
        ']/FontDescriptor ' + descriptor + ' 0 R>>');
      return '/' + key + ' ' + ref + ' 0 R';
    });
    object(helvetica, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
    object(resources, '<</Font<<' + fontRefs.join('') + '>>>>');

    const contents = [];
    for (let i = 0; i < pages.length; i += 40) {
      contents.push(...await Promise.all(pages.slice(i, i + 40).map(async page => {
        const raw = encoder.encode(page.ops.join('\n')), packed = await deflate(raw);
        return packed ? [packed, true] : [raw, false];
      })));
    }
    const destination = page => '[' + page.ref + ' 0 R/Fit]';
    pages.forEach((page, index) => {
      const content = id(), annots = [];
      stream(content, '', ...contents[index]);
      for (const item of page.annots) {
        const ref = id(), rect = '/Rect[' + item.rect.map(n).join(' ') + ']';
        annots.push(ref + ' 0 R');
        if (item.name) {
          const look = id(), box = '0 0 ' + n(item.rect[2] - item.rect[0]) + ' ' + n(item.rect[3] - item.rect[1]);
          stream(look, '/Type/XObject/Subtype/Form/BBox[' + box + ']/Resources<</Font<</Helv ' + helvetica + ' 0 R>>>>', encoder.encode(C.field + ' rg ' + box + ' re f\n/Tx BMC\nEMC'), false);
          object(ref, '<</Type/Annot/Subtype/Widget/FT/Tx/Ff 4096/F 4' + rect + '/P ' + page.ref + ' 0 R/T(' + item.name + ')/TU' + unicodeString(item.label) + '/MaxLen ' + item.max +
            '/V()/DV()/DA(/Helv ' + item.size + ' Tf ' + C.body + ' rg)/MK<</BG[' + C.field + ']>>/AP<</N ' + look + ' 0 R>>>>');
          fieldRefs.push(ref + ' 0 R');
        } else {
          object(ref, '<</Type/Annot/Subtype/Link/Border[0 0 0]' + rect + (typeof item.target === 'string'
            ? '/A<</S/URI/URI(' + item.target.replace(/[\\()]/g, '\\$&') + ')>>'
            : '/Dest' + destination(item.target)) + '>>');
        }
      }
      object(page.ref, '<</Type/Page/Parent ' + tree + ' 0 R/MediaBox[0 0 420 760]/Resources ' + resources + ' 0 R/Contents ' + content + ' 0 R' +
        (annots.length ? '/Annots[' + annots.join(' ') + ']' : '') + '>>');
    });
    object(tree, '<</Type/Pages/Count ' + pages.length + '/Kids[' + pages.map(page => page.ref + ' 0 R').join(' ') + ']>>');

    // Marcadores: cada parte, os grupos dela e as fichas de cada grupo, todos fechados.
    const outline = id();
    const level = (parent, nodes) => {
      const refs = nodes.map(id);
      nodes.forEach((node, i) => {
        const kids = node.kids && level(refs[i], node.kids);
        object(refs[i], '<</Title' + unicodeString(node.title) + '/Parent ' + parent + ' 0 R/Dest' + destination(node.page) + (i ? '/Prev ' + refs[i - 1] + ' 0 R' : '') +
          (i < refs.length - 1 ? '/Next ' + refs[i + 1] + ' 0 R' : '') + (kids ? kids + '/Count -' + node.kids.length : '') + '>>');
      });
      return '/First ' + refs[0] + ' 0 R/Last ' + refs[refs.length - 1] + ' 0 R';
    };
    const roots = sections.map(section => ({title: section.name, page: section.pages[0],
      kids: section.groups.map(group => ({title: group.name.replace(/\n/g, ' '), page: group.pages[0],
        kids: group.items.map(entry => ({title: entry.name.replace(/\n/g, ' '), page: entry.pages[0]}))}))}));
    object(outline, '<</Type/Outlines' + level(outline, roots) + '/Count ' + roots.length + '>>');

    const stamp = String(now.getFullYear()) + [now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join('');
    object(info, '<</Title' + unicodeString('Agenda Personal | Catálogo de exercícios por grupo muscular') + '/Author(Agenda Personal)/CreationDate(D:' + stamp + ')>>');
    object(form, '<</Fields[' + fieldRefs.join(' ') + ']/DA(/Helv 0 Tf 0 g)/DR<</Font<</Helv ' + helvetica + ' 0 R>>>>>>');
    object(catalog, '<</Type/Catalog/Lang(pt-BR)/Pages ' + tree + ' 0 R/Outlines ' + outline + ' 0 R/PageMode/UseNone/ViewerPreferences<</DisplayDocTitle true>>' +
      (fieldRefs.length ? '/AcroForm ' + form + ' 0 R' : '') + '>>');

    const table = length;
    let xref = 'xref\n0 ' + (last + 1) + '\n0000000000 65535 f \n';
    for (let ref = 1; ref <= last; ref++) xref += String(offsets[ref]).padStart(10, '0') + ' 00000 n \n';
    put(xref + 'trailer\n<</Size ' + (last + 1) + '/Root ' + catalog + ' 0 R/Info ' + info + ' 0 R>>\nstartxref\n' + table + '\n%%EOF\n');

    const bytes = new Uint8Array(length);
    let at = 0;
    for (const part of chunksOut) { bytes.set(part, at); at += part.length; }
    return bytes;
  }
  async function buildCatalogPdf(now){
    const sections = catalogSections(), total = sections.reduce((sum, section) => sum + section.total, 0);
    if (!total) throw Error('Catálogo vazio.');
    for (const section of sections) section.pages = chunks(section.groups, HOME_ROWS).map(() => new Page());
    const pages = [];
    let serial = 0;
    // Primeiro as fichas, porque uma ficha longa pode ocupar mais de uma página e mudar a numeração.
    for (const section of sections) {
      pages.push(...section.pages);
      for (const group of section.groups) {
        group.section = section.name === sectionNames[0] ? '' : section.name;
        group.label = printable(group.name).replace(/\n/g, ' ') || undeterminedGroup;
        group.pages = chunks(group.items, 20).map(() => new Page());
        group.items.forEach((entry, i) => {
          entry.title = printable(entry.name).replace(/\n/g, ' ') || 'Exercício sem nome';
          entry.pages = drawEntry(entry, group, i + 1, ++serial);
        });
        pages.push(...group.pages, ...group.items.flatMap(entry => entry.pages));
      }
    }
    pages.forEach((page, i) => { page.number = i + 1; });
    const date = pad(now.getDate()) + '/' + pad(now.getMonth() + 1) + '/' + now.getFullYear();
    const hasFields = pages.some(page => page.annots.some(item => item.name));
    for (const section of sections) {
      for (const group of section.groups) {
        drawGroup(group, section.pages[0]);
        group.items.forEach((entry, i) => entry.pages.forEach(page =>
          page.footer(page.number, section.pages[0], 'Lista do grupo', group.pages[Math.floor(i / 20)])));
      }
      drawHome(section, sections, total, date, hasFields);
    }
    return writePdf(pages, sections, now);
  }

  let building = false;
  async function downloadCatalog(){
    if (building) return;
    building = true;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    toast('Montando o PDF do catálogo…');
    try {
      await new Promise(resolve => setTimeout(resolve, 60));
      const now = new Date();
      const time = now.toTimeString().slice(0, 8).replace(/:/g, '-');
      const filename = 'Agenda-Personal-Catalogo-por-Grupo_' + iso(now) + '_' + time + '.pdf';
      const bytes = await buildCatalogPdf(now);
      if (typeof window.Android?.saveBase64File === 'function') {
        if (window.Android.saveBase64File(filename, 'application/pdf', workoutImportBytesToBase64(bytes)) === false) {
          throw Error('Não foi possível salvar o catálogo.');
        }
        toast('Catálogo em PDF preparado. Aguarde a confirmação do Android em Downloads/Agenda Personal.');
        return;
      }

      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      link.download = filename;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      }
      toast('Download do catálogo em PDF iniciado.');
    } catch (error) {
      console.warn('Falha no download do catálogo:', error);
      toast('Não foi possível baixar o catálogo. Tente novamente.', 6500);
    } finally {
      building = false;
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }

