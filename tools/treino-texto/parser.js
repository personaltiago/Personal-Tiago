'use strict';
// Leitor do texto de uma prescrição de treino (1.12.314). Função pura: recebe o texto colado e devolve o que reconheceu.
// Formato de referência: o texto que o ChatGPT devolve ao Tiago (cabeçalho com nome e objetivo; "### DIA A — …" com tabela
// "Exercício | Séries × repetições | Descanso"; "Como fazer e observações"; "Orientações Gerais"; "Cardio e aplicação").
// Aceita também tabelas separadas por tabulação (texto copiado da tela) e títulos sem "#".
// Não usa DOM nem lookbehind (o iPhone com Safari mais antigo não aceita). Este arquivo é embutido no bloco ap-treino-texto
// do professor e carregado como módulo CommonJS nos testes.

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const chave = s => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const limpa = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const traco = s => String(s ?? '').replace(/[–—−]/g, '-');

function normalizar(texto) {
  let t = String(texto ?? '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ');
  t = t.replace(/\\([.\-()#*_!+>~`[\]])/g, '$1'); // escapes do markdown: "1\." "\-"
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
  return t;
}

// Tempo em segundos: "75 s", "45–60 s", "1 min", "1:30", "1 min 30 s", "10 a 15 minutos". Devolve {min,max} ou null.
// unidadePadrao: 's' (descanso) ou 'min' (cardio) quando o texto vem sem unidade.
function lerTempo(texto, unidadePadrao = 's') {
  const t = semAcento(traco(texto)).toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const fator = u => {
    if (!u) return unidadePadrao === 'min' ? 60 : 1;
    if (/^(s|seg|segs|segundo|segundos)$/.test(u)) return 1;
    if (/^(m|min|mins|minuto|minutos|')$/.test(u)) return 60;
    if (/^(h|hr|hrs|hora|horas)$/.test(u)) return 3600;
    return 0;
  };
  const ok = (a, b) => {
    const min = Math.round(a), max = Math.round(b);
    return Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min && max <= 86400 ? { min, max } : null;
  };
  let m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (m && Number(m[2]) < 60) return ok(Number(m[1]) * 60 + Number(m[2]), Number(m[1]) * 60 + Number(m[2]));
  m = t.match(/^(\d+)\s*(?:min|m|minutos?)\s*(\d+)\s*(?:s|seg|segs|segundos?)?(?:\s|$)/);
  if (m) return ok(Number(m[1]) * 60 + Number(m[2]), Number(m[1]) * 60 + Number(m[2]));
  m = t.match(/^(\d+(?:\.\d+)?)\s*(?:-|a|ate)\s*(\d+(?:\.\d+)?)\s*([a-z']*)/);
  if (m) {
    const f = fator(m[3]);
    return f ? ok(Number(m[1]) * f, Number(m[2]) * f) : null;
  }
  m = t.match(/^(\d+(?:\.\d+)?)\s*([a-z']*)/);
  if (m) {
    const f = fator(m[2]);
    return f ? ok(Number(m[1]) * f, Number(m[1]) * f) : null;
  }
  return null;
}

// Escolhe um único valor de descanso em segundos (o app guarda um número só por exercício). modo: 'max' | 'min' | 'media'.
function descansoEmSegundos(ex, modo = 'max') {
  if (!ex || !ex.descansoMin) return 0;
  if (modo === 'min') return ex.descansoMin;
  if (modo === 'media') return Math.round((ex.descansoMin + ex.descansoMax) / 2);
  return ex.descansoMax;
}

function celulas(linha) {
  if (/\|/.test(linha)) {
    const partes = linha.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|');
    return partes.map(limpa);
  }
  if (/\t/.test(linha)) return linha.split('\t').map(limpa);
  return null;
}
const separador = c => c.length > 0 && c.every(x => /^:?-{2,}:?$/.test(x) || x === '');

const TIPOS_SECAO = [
  ['estrutura', /^estrutura semanal/],
  ['classificacao', /^classificacao (das|de) orientacoes/],
  ['orientacoes', /^orientacoes(?: gerais| para o aluno| do treino)?$/],
  ['treinos', /^treinos? por dias?/],
  ['cardio', /^cardio/],
  ['resumo', /^(resumo tecnico|resumo do volume)/],
  ['progressao', /^progressao/],
  ['volume', /^volume semanal/],
  ['observacoesProfessor', /^observacoes do professor/],
  ['descanso', /^descanso(?: semanal)?/],
  ['auditoria', /^auditoria/]
];

function cabecalhoSecao(linha) {
  const reservado = limpa(linha).match(/^(?:#+\s*|\d+[.)-]\s*)?observa(?:ç|c)(?:ões|oes|ão|ao)\s+(?:do|da)\s+professor[a]?\s*(?::\s*(.*))?$/i);
  if (reservado) return { tipo:'observacoesProfessor', titulo:'Observações do professor', inicio:reservado[1] || '' };
  const m = linha.match(/^\s*(#{1,6})\s+(.*\S)\s*$/);
  const n = !m && linha.match(/^\s*(\d{1,2})\s*[.)]\s+(\S.{0,90})$/);
  const texto = (m ? m[2] : n ? n[2] : limpa(linha)).replace(/:$/, '');
  if ((!m && !n && (/:|\||\t/.test(texto) || texto.length > 90)) || !texto) return null;
  const titulo = limpa(texto.replace(/^\d+\s*[.)]?\s*/, ''));
  if (!m && !n && /^\d+\s*[-–—]/.test(texto)) return null;
  const k = chave(titulo);
  for (const [tipo, re] of TIPOS_SECAO) if (re.test(k)) return { tipo, titulo };
  if (m) return { tipo: 'outro', titulo };
  if (/^(como fazer|observacoes por exercicio)$/.test(k)) return { tipo: 'outro', titulo };
  return null;
}

function cabecalhoDia(linha) {
  const m = linha.match(/^\s*(?:#{1,6}\s*)?(?:DIA|Dia|TREINO|Treino)\s+([A-Z]|\d{1,2})\b\s*(?:[—–:\-]+\s*)?(.*)$/);
  if (!m) return null;
  const letra = /^\d+$/.test(m[1]) ? LETRAS[Number(m[1]) - 1] || m[1] : m[1];
  return { letra, titulo: limpa(m[2]).replace(/[\s—–:\-]+$/, '') };
}
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function listarItens(linhas) {
  const itens = [];
  let aberto = false;
  for (const l of linhas) {
    const m = l.match(/^\s*(?:[*•·▪●◦-]|\d{1,2}\s*[.)-])\s+(\S.*)$/);
    if (m) { itens.push(limpa(m[1])); aberto = true; continue; }
    if (!l.trim()) { aberto = false; continue; }
    if (aberto && itens.length) itens[itens.length - 1] = limpa(itens[itens.length - 1] + ' ' + l); // linha quebrada do mesmo item
  }
  return itens;
}

function paragrafos(linhas) {
  const saida = [];
  let atual = [];
  for (const l of linhas) {
    if (!l.trim()) { if (atual.length) saida.push(limpa(atual.join(' '))); atual = []; continue; }
    if (/^\s*\|/.test(l) || /\t/.test(l)) { if (atual.length) saida.push(limpa(atual.join(' '))); atual = []; continue; }
    atual.push(l);
  }
  if (atual.length) saida.push(limpa(atual.join(' ')));
  return saida;
}

const PERFIL_ALIASES = {
  nome: ['nome', 'nome completo', 'aluno', 'aluna', 'aluno a'], idade: ['idade'], sexo: ['sexo'],
  peso: ['peso'], altura: ['altura'], imc: ['imc'], profissao: ['profissao'], nivel: ['nivel', 'nivel final', 'nivel operacional'],
  objetivo: ['objetivo', 'meta'], frequencia: ['frequencia'], horario: ['horario'], local: ['local', 'local de treino'],
  prioridadeMuscular: ['prioridade muscular', 'prioridade'], periodoInicial: ['periodo inicial', 'duracao', 'duracao inicial'],
  mobilidade: ['mobilidade'], alongamento: ['alongamento'], cardio: ['cardio', 'cardio informado'], metodo: ['metodo'], intensidade: ['intensidade']
};
// Rótulos que não são campo da ficha, mas também encerram o campo anterior quando vêm na mesma linha.
const ROTULOS_VIZINHOS = ['duracao disponivel', 'duracao da sessao', 'duracao por sessao', 'tempo disponivel', 'tempo por sessao', 'limitacoes', 'limitacao', 'restricoes', 'restricao', 'lesoes', 'lesao', 'dores', 'patologias', 'medicamentos', 'observacoes', 'observacao'];
// "Objetivo: x. Nível: y. Frequência: z." na mesma linha -> um trecho por rótulo. Só corta em rótulo conhecido, com inicial maiúscula e
// depois de pontuação, travessão ou espaço duplo. Depois de "Observações:" o texto é livre e não é cortado.
function separarRotulos(linha, conhecido) {
  const pos = linha.indexOf(':');
  const primeiro = pos > 0 ? chave(linha.slice(0, pos)) : '';
  if (!conhecido(primeiro) || /^observac/.test(primeiro)) return [linha];
  const re = /(\s*[.;,|•·]\s*|\s+[–—-]\s+|\s{2,})([A-ZÀ-Þ][A-Za-zÀ-ÿ]*(?:\([a-z]\))?(?: [A-Za-zÀ-ÿ]+){0,3})\s*:/g;
  const trechos = [];
  let inicio = 0, m;
  while ((m = re.exec(linha))) {
    if (m.index <= pos || !conhecido(chave(m[2]))) continue;
    trechos.push(linha.slice(inicio, m.index));
    inicio = m.index + m[1].length;
    if (/^observac/.test(chave(m[2]))) break;
  }
  if (!trechos.length) return [linha];
  return [...trechos, linha.slice(inicio).replace(/[\s.;,|•·]+$/, '')];
}
function lerPerfil(texto) {
  const perfil = { nome: '', idade: '', sexo: '', peso: '', altura: '', imc: '', profissao: '', nivel: '', objetivo: '', frequencia: '', horario: '', local: '', prioridadeMuscular: '', periodoInicial: '', mobilidade: '', alongamento: '', cardio: '', metodo: '', intensidade: '', campos: {} };
  const porRotulo = new Map();
  for (const [campo, aliases] of Object.entries(PERFIL_ALIASES)) for (const alias of aliases) porRotulo.set(chave(alias), campo);
  const conhecido = k => porRotulo.has(k) || ROTULOS_VIZINHOS.includes(k);
  for (const linha of String(texto || '').split('\n').flatMap(l => separarRotulos(l, conhecido))) {
    const pos = linha.indexOf(':');
    if (pos < 1) continue;
    const rotulo = limpa(linha.slice(0, pos).replace(/^\s*[-•*]+\s*/, ''));
    const valor = limpa(linha.slice(pos + 1));
    if (!rotulo || !valor) continue;
    perfil.campos[chave(rotulo)] = { rotulo, valor };
    const campo = porRotulo.get(chave(rotulo));
    if (campo) { perfil[campo] = valor; perfil.campos[chave(rotulo)].campo = campo; }
  }
  return perfil;
}

function linhasDeBloco(bloco) {
  if (!bloco) return [];
  const linhas = bloco.linhas.map(l => limpa(l)).filter(Boolean);
  return linhas.length ? linhas : (bloco.titulo ? [bloco.titulo] : []);
}

function textoDeBloco(bloco) {
  if (!bloco) return '';
  return paragrafos(bloco.linhas).join('\n').trim();
}

function lerNotasDia(linhas) {
  const campos = [];
  let atual = null;
  const rotulos = /^(aquecimento|dica(?: do dia)?|cardio|intensidade|observacao|observacoes)\s*:\s*(.*)$/i;
  for (const linha of linhas) {
    const l = limpa(linha);
    if (!l) { atual = null; continue; }
    const m = l.match(rotulos);
    if (m) {
      atual = { rotulo: m[1].toLowerCase().startsWith('dica') ? 'Dica do dia' : m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(), texto: limpa(m[2]) };
      campos.push(atual);
      continue;
    }
    if (/como fazer|observacoes por exercicio/i.test(semAcento(l))) break;
    if (atual) atual.texto = limpa(atual.texto + ' ' + l);
  }
  return campos.filter(x => x.texto);
}

function pareceNome(texto) {
  const t = limpa(texto);
  return t.length >= 5 && t.length <= 80 && t.split(' ').length >= 2 && !/\d/.test(t)
    && /^[A-Za-zÀ-ÿ'’. -]+$/.test(t) && !/(treino|ficha|prescri|orienta|estrutura|objetivo|plano)/i.test(semAcento(t));
}

// "Maria Exemplo — FASE 2", "Maria Exemplo (Fase 2)", "Ciclo 3 - Maria Exemplo": tira a fase e deixa o nome.
const FASE = '(?:fase|ciclo|mesociclo|bloco|etapa|m[eê]s|semana|periodo|per[ií]odo|vers[aã]o)\\s*(?:n[ºo°]?\\s*)?(?:\\d{1,2}|[ivx]{1,4})';
const FASE_FIM = new RegExp('[\\s—–|,:·(-]+' + FASE + '\\s*\\)?\\s*$', 'i'), FASE_INICIO = new RegExp('^\\s*\\(?' + FASE + '\\s*\\)?[\\s—–|,:·-]+', 'i');
const semFase = texto => limpa(limpa(texto).replace(FASE_FIM, '').replace(FASE_INICIO, ''));
function nomeDoTitulo(titulo) {
  const nome = semFase(titulo);
  if (nome === limpa(titulo)) return pareceNome(nome) ? nome : '';
  return pareceNome(nome) && !/(hipertrofia|emagrec|forca|condicion|avalia|musculac|programa)/i.test(semAcento(nome)) ? nome : '';
}

const CARDIO_NOME = /(esteira|bicicleta|bike|el[ií]ptico|transport|corrida|caminhada|cardio|ergom[eé]tric|escada)/i;
function textoSemTabela(linhas) { return linhas.filter(l => !celulas(l)); }

function lerSeries(celula) {
  const t = traco(celula).replace(/(\d)\s*[xX]\s*(?=\d)/g, '$1 × ');
  const m = t.match(/^\s*(\d{1,2})\s*×\s*(.+?)\s*$/);
  if (!m) return null;
  return { series: m[1], repeticoes: limpa(m[2]) };
}

// Tabela com "Séries" e "Repetições" em colunas separadas: a célula de séries traz só o número ("2", "2x", "2 séries").
function lerNumeroSeries(celula) {
  const m = semAcento(celula).match(/^\s*0?([1-9]\d?)\s*(?:x|×|series?)?\s*$/i);
  return m ? m[1] : '';
}
const TEM_TEMPO = /\d\s*(?:min|minutos?|seg|segundos?|'|h\b)/i;

// Linha "Cardio: esteira — 15 minutos. Tempo estimado: 45 minutos." escrita no dia, fora da tabela. O tempo estimado do treino não
// é tempo de cardio. Devolve null quando não há cardio e { semTempo: aviso } quando o tempo não está escrito.
const TEMPO_CARDIO = /\d+(?:[.,]\d+)?\s*(?:(?:-|a|à|até)\s*\d+(?:[.,]\d+)?\s*)?(?:min(?:utos?)?|h(?:oras?)?)(?![a-zà-ÿ])/gi;
const TEM_TEMPO_CARDIO = new RegExp(TEMPO_CARDIO.source, 'i');
const MODALIDADE_CARDIO = /^(?:esteira|bicicleta|bike|el[ií]ptico|transport|corrida|caminhada(?!\s+d[oe]\s+fazendeiro)|escada|ergom[eé]tric|spinning|simulador)/i;
const TITULO_CARDIO = /^cardio(?: (?:final|do dia|pos treino))?$/;
const COMO_FAZER = /como fazer|observacoes por exercicio/i;
const semMarca = l => limpa(String(l).replace(/^\s*(?:#{1,6}\s+)?(?:[*•·▪●◦-]\s+)?/, ''));

// Cardio escrito sem os dois-pontos: "Cardio 20 minutos", "Cardio — esteira 20 min", "20 minutos de cardio", "Esteira 20 minutos".
// Devolve { texto: "Cardio: …", certo } ou null. certo = a palavra cardio está escrita. "Cardio semanal" e "Cardio informado" não prescrevem.
function cardioSemDoisPontos(linha) {
  const t = semMarca(linha);
  if (!t || t.length > 160 || /^cardio\s*:/i.test(t)) return null;
  let m = t.match(/^cardio(?![a-zà-ÿ])(?:\s+(?:final|do dia|p[oó]s[- ]treino|no final(?: do treino)?|ao final(?: do treino)?)(?![a-zà-ÿ]))?\s*[:—–(-]?\s*(\S.*)$/i);
  if (m) {
    if (/^(?:semanal|total|informado|m[ií]nimo|por semana)(?![a-zà-ÿ])/i.test(m[1]) || /por semana|semanais/i.test(m[1])) return null;
    const resto = limpa((/^cardio[^(]*\(/i.test(t) ? m[1].replace(')', '') : m[1]).replace(/^(?:na|no|de|em)\s+/i, ''));
    return TEM_TEMPO_CARDIO.test(resto) || MODALIDADE_CARDIO.test(resto) ? { texto: 'Cardio: ' + resto, certo: true } : null;
  }
  if (t.length > 80 || !TEM_TEMPO_CARDIO.test(t)) return null;
  m = t.match(/^(\d[^,;:]*?\bmin(?:utos?)?)\s+(?:de|na|no|em)\s+(.+)$/i);
  if (m && /^cardio(?![a-zà-ÿ])/i.test(m[2])) return { texto: 'Cardio: ' + limpa(m[1] + m[2].replace(/^cardio\s*(?:(?:na|no|de|em)\s+)?/i, x => x.length > 7 ? ' de ' : ' ')), certo: true };
  if (m ? MODALIDADE_CARDIO.test(m[2]) : MODALIDADE_CARDIO.test(t)) return { texto: 'Cardio: ' + t.replace(/^([^\d:]+?)\s*:\s*/, '$1 '), certo: false };
  return null;
}

// Deixa o cardio do dia sempre como "Cardio: …", numa linha própria. Sem a palavra cardio, só vale depois da tabela e fora do aquecimento
// e do "Como fazer"; na dúvida, avisa em vez de criar o card.
function prepararCardioDoDia(linhas, rotulo) {
  const saida = [], duvidas = [];
  let tabela = false, comoFazer = false, aquecimento = 0; // aquecimento: 1 = título lido, 2 = já há conteúdo
  const LEVE = /aquec|desaquec|mobilidade|alongamento|volta a calma/i;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    if (celulas(l)) { tabela = true; comoFazer = false; aquecimento = 0; saida.push(l); continue; }
    if (!l.trim()) { if (aquecimento === 2) aquecimento = 0; saida.push(l); continue; }
    if (COMO_FAZER.test(semAcento(l))) comoFazer = true;
    const t = semMarca(l), leve = LEVE.test(semAcento(t));
    if (TITULO_CARDIO.test(chave(t))) { // "Cardio" sozinho: o texto está nas linhas de baixo
      let j = i + 1;
      while (j < linhas.length && !linhas[j].trim()) j++;
      const partes = [];
      for (; j < linhas.length && linhas[j].trim() && !celulas(linhas[j]); j++) {
        const x = semMarca(linhas[j]);
        if (COMO_FAZER.test(semAcento(x)) || /^(?:aquecimento|dica|observa|intensidade\s*:|tempo estimado)/i.test(x)) break;
        partes.push(x.replace(/^(?:cardio|modalidade(?: escolhida)?|tipo|tempo|dura[cç][aã]o)\s*:\s*/i, '').replace(/[,;]$/, ''));
      }
      if (partes.length) { saida.push('', 'Cardio: ' + partes.reduce((a, b) => a + (/[.!?]$/.test(a) ? ' ' : ', ') + b), ''); i = j - 1; continue; }
    }
    const c = cardioSemDoisPontos(l);
    if (c && c.certo) saida.push('', c.texto);
    else if (c && !leve && !aquecimento) {
      if (tabela && !comoFazer) saida.push('', c.texto);
      else { saida.push(l); duvidas.push({ nivel: 'aviso', texto: rotulo + ': "' + t + '" parece cardio, mas não virou card. Se for, escreva "Cardio: ' + t.replace(/:\s*/, ' ') + '".' }); }
    } else {
      if (/^cardio\s*:/i.test(l.trim())) saida.push(''); // não deixa a linha colar no item de cima
      saida.push(l);
    }
    if (leve) aquecimento = /\d/.test(t) ? 0 : 1; else if (aquecimento) aquecimento = 2;
  }
  return { linhas: saida, duvidas };
}

function lerCardioDoDia(linhas, rotulo, avisos) {
  const notas = lerNotasDia(linhas.map(l => COMO_FAZER.test(semAcento(l)) ? '' : l.replace(/^\s*[*•·-]\s+(?=cardio\s*:)/i, ''))).filter(x => x.rotulo === 'Cardio');
  const nota = notas[0];
  if (notas.filter(x => TEM_TEMPO_CARDIO.test(x.texto)).length > 1) avisos.push({ nivel: 'aviso', texto: rotulo + ': há mais de um cardio no dia. O card usa o primeiro ("' + nota.texto + '"); confira.' });
  if (!nota || NEGA_CARDIO.test(semAcento('Cardio: ' + nota.texto))) return null;
  const texto = limpa(traco(nota.texto).replace(/(?:tempo|dura[cç][aã]o)\s+(?:total|estimad[oa]|previst[oa])[^.;]*[.;]?/gi, ' ')
    .replace(/(\d+)\s*h(?:oras?)?\s*(?:e\s*)?(\d{1,2})(?:\s*min(?:utos?)?)?(?![\d,.]*\d|[a-zà-ÿ])/gi, (_, h, m) => Number(h) * 60 + Number(m) + ' min'));
  const tempos = texto.match(TEMPO_CARDIO) || [], tempo = tempos.length ? lerTempo(tempos[0].replace(/\s*(?:à|até)\s*/i, ' a '), 'min') : null;
  if (!tempo) return { semTempo: rotulo + ': o cardio ("' + nota.texto + '") não tem tempo em minutos. Ficou só como anotação do dia, sem card.' };
  if (tempos.length > 1) avisos.push({ nivel: 'aviso', texto: rotulo + ': o cardio tem mais de um tempo ("' + nota.texto + '"). O card usa o primeiro; confira.' });
  const corte = texto.indexOf(tempos[0]), aparar = s => limpa(s).replace(/^[\s,.;:()-]+|[\s,;:(-]+$/g, '');
  const valida = s => s && s.length <= 40 && !/\d/.test(s);
  let modalidade = aparar(aparar(texto.slice(0, corte)).replace(/\s+(?:por|durante|de|em)$/i, '')), resto = aparar(texto.slice(corte + tempos[0].length));
  if (!modalidade) { // "15 minutos de esteira"
    const m = resto.match(/^(?:de|na|no|em)\s+([^,.;:()-]+)/i);
    if (m && valida(limpa(m[1]))) { modalidade = limpa(m[1]); resto = aparar(resto.slice(m[0].length)); }
  }
  const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
  if (!valida(modalidade)) { resto = modalidade ? texto : resto; modalidade = 'Cardio'; }
  return { nome: maiuscula(modalidade), codigo: '', series: '', repeticoes: limpa(tempos[0]), descansoTexto: '', descansoMin: 0, descansoMax: 0, carga: '', comoFazer: maiuscula(resto), cardio: true, duracaoMin: tempo.min, duracaoMax: tempo.max };
}

function lerDia(bloco, avisos) {
  const rotulo = 'Dia ' + bloco.letra;
  const { linhas: L, duvidas } = prepararCardioDoDia(bloco.linhas, rotulo);
  let cab = -1;
  for (let i = 0; i < L.length; i++) {
    const c = celulas(L[i]);
    if (c && c.length >= 2 && c.some(x => chave(x).startsWith('exercicio'))) { cab = i; break; }
  }
  const dia = { letra: bloco.letra, titulo: bloco.titulo, nome: ('DIA ' + bloco.letra + (bloco.titulo ? ' - ' + bloco.titulo : '')), exercicios: [], cardioNaTabela: false };
  if (cab < 0) { avisos.push({ nivel: 'erro', texto: rotulo + ': não encontrei a tabela com a coluna Exercício.' }); return dia; }
  const cabecalho = celulas(L[cab]).map(chave);
  const col = { nome: 0, serie: 1, repet: -1, descanso: 2, carga: -1, obs: -1 };
  cabecalho.forEach((k, i) => {
    if (k.startsWith('exercicio')) col.nome = i;
    else if (/serie|repet/.test(k)) col.serie = i;
    else if (/descanso|intervalo|pausa/.test(k)) col.descanso = i;
    else if (/carga/.test(k)) col.carga = i;
    else if (/observ|como fazer/.test(k)) col.obs = i;
  });
  const ehRepet = k => /repet|\breps?\b/.test(k), ehSerie = k => /serie/.test(k);
  const soSeries = cabecalho.findIndex(k => ehSerie(k) && !ehRepet(k)), soRepet = cabecalho.findIndex(k => ehRepet(k) && !ehSerie(k));
  const separadas = soSeries >= 0 && soRepet >= 0;
  if (separadas) {
    col.serie = soSeries; col.repet = soRepet;
    if (!cabecalho.some(k => /descanso|intervalo|pausa/.test(k))) col.descanso = -1; // sem a coluna, a 3ª seria a de repetições
  }
  let fim = cab + 1;
  for (; fim < L.length; fim++) {
    const c = celulas(L[fim]);
    if (!c || c.length < 2) break;
    if (separador(c) || c.every(x => !x)) continue;
    const bruto = c[col.nome] || '';
    const codigo = (bruto.match(/\(\s*(E\d{1,4})\s*\)\s*$/i) || [])[1] || '';
    const nome = limpa(bruto.replace(/\(\s*E\d{1,4}\s*\)\s*$/i, ''));
    if (!nome) continue;
    const celulaSerie = c[separadas ? col.repet : col.serie] || '', numeroSeries = separadas ? c[col.serie] || '' : '';
    const celulaDescanso = col.descanso >= 0 ? c[col.descanso] || '' : '';
    const ex = { nome, codigo, series: '', repeticoes: '', descansoTexto: celulaDescanso, descansoMin: 0, descansoMax: 0, carga: col.carga >= 0 ? c[col.carga] || '' : '', comoFazer: col.obs >= 0 ? c[col.obs] || '' : '', cardio: false };
    // Cardio dentro da tabela: nome de cardio e tempo em minutos/segundos no lugar das repetições.
    if (CARDIO_NOME.test(semAcento(nome)) && TEM_TEMPO.test(separadas ? celulaSerie : celulaSerie + ' ' + celulaDescanso)) {
      const tempo = lerTempo((celulaSerie.match(/\d.*$/) || [''])[0].replace(/^\d+\s*×\s*/, ''), 'min') || lerTempo(celulaSerie.replace(/^\d+\s*×\s*/, ''), 'min');
      if (tempo) { ex.cardio = true; ex.duracaoMin = tempo.min; ex.duracaoMax = tempo.max; ex.repeticoes = limpa(celulaSerie); dia.exercicios.push(ex); continue; }
    }
    const s = separadas ? null : lerSeries(celulaSerie);
    if (separadas) {
      ex.series = lerNumeroSeries(numeroSeries); ex.repeticoes = limpa(traco(celulaSerie));
      if (!ex.series) avisos.push({ nivel: 'aviso', texto: rotulo + ' · ' + nome + ': número de séries não reconhecido ("' + limpa(numeroSeries) + '").' });
      if (!/[a-z0-9]/i.test(ex.repeticoes)) avisos.push({ nivel: 'aviso', texto: rotulo + ' · ' + nome + ': sem repetições no texto.' });
    } else if (s) { ex.series = s.series; ex.repeticoes = s.repeticoes; }
    else { ex.repeticoes = limpa(traco(celulaSerie)); avisos.push({ nivel: 'aviso', texto: rotulo + ' · ' + nome + ': séries e repetições não reconhecidas ("' + limpa(celulaSerie) + '").' }); }
    if (celulaDescanso) {
      const t = lerTempo(celulaDescanso, 's');
      if (t) { ex.descansoMin = t.min; ex.descansoMax = t.max; }
      else avisos.push({ nivel: 'aviso', texto: rotulo + ' · ' + nome + ': descanso não reconhecido ("' + celulaDescanso + '").' });
    } else avisos.push({ nivel: 'aviso', texto: rotulo + ' · ' + nome + ': sem descanso no texto.' });
    dia.exercicios.push(ex);
  }
  // "Como fazer e observações": um item por exercício, no formato "Nome do exercício: texto".
  const itens = listarItens(L.slice(fim));
  const livres = dia.exercicios.map((ex, i) => ({ ex, i, k: chave(ex.nome), usado: false }));
  for (const item of itens) {
    const d = item.indexOf(':');
    if (d < 1) continue;
    const kRotulo = chave(item.slice(0, d)), corpo = limpa(item.slice(d + 1));
    if (!corpo) continue;
    let alvo = livres.find(x => !x.usado && x.k === kRotulo)
      || livres.find(x => x.k === kRotulo)
      || livres.filter(x => kRotulo && (x.k.includes(kRotulo) || kRotulo.includes(x.k))).sort((a, b) => b.k.length - a.k.length)[0];
    if (!alvo && kRotulo === 'cardio') continue; // é o cardio do dia, não a instrução de um exercício
    if (alvo) { alvo.usado = true; alvo.ex.comoFazer = alvo.ex.comoFazer ? alvo.ex.comoFazer + ' ' + corpo : corpo; }
    else avisos.push({ nivel: 'aviso', texto: rotulo + ': a instrução "' + limpa(item.slice(0, d)) + '" não corresponde a nenhum exercício da tabela.' });
  }
  const notasDia = lerNotasDia(L.slice(fim));
  const notaCardio = notasDia.filter(x => /^(Cardio|Intensidade)$/.test(x.rotulo)).map(x => x.rotulo + ': ' + x.texto).join('\n');
  const cardioDaTabela = dia.exercicios.find(e => e.cardio);
  if (cardioDaTabela && notaCardio) cardioDaTabela.comoFazer = cardioDaTabela.comoFazer ? cardioDaTabela.comoFazer + '\n' + notaCardio : notaCardio;
  dia.instrucoes = notasDia;
  dia.notes = notasDia.map(x => '• ' + x.rotulo + ': ' + x.texto).join('\n');
  // Cardio escrito na tabela fica sempre depois da musculação.
  const musculacao = dia.exercicios.filter(e => !e.cardio), cardio = dia.exercicios.filter(e => e.cardio);
  dia.exercicios = [...musculacao, ...cardio];
  dia.cardioNaTabela = cardio.length > 0;
  if (!cardio.length) dia.cardioDoDia = lerCardioDoDia([...L.slice(fim), '', ...L.slice(0, cab)], rotulo, avisos);
  if (!cardio.length && !dia.cardioDoDia) avisos.push(...duvidas);
  if (!musculacao.length && !cardio.length) avisos.push({ nivel: 'erro', texto: rotulo + ': a tabela não tem exercícios.' });
  return dia;
}

const NEGA_CARDIO = /(sem cardio|n[aã]o (?:haver[aá]|h[aá]|ter[aá]|ser[aá] (?:feito|prescrito|inclu[ií]do)|inclu[ií]r|fazer|prescrev)\S*\s+(?:nenhum\s+)?cardio|cardio\s*:\s*(?:n[aã]o|nenhum|sem)\b|nenhum cardio)/i;
function lerCardio(blocos, perfil, avisos, temNosDias, comTempoNosDias) {
  const sec = blocos.find(b => b.tipo === 'cardio');
  const fonte = sec ? paragrafos(sec.linhas).filter(Boolean) : [];
  // "Cardio informado" é o que o aluno contou, não a prescrição: não vira card.
  const prescrito = Object.entries(perfil.campos).filter(([k, x]) => x.campo === 'cardio' && k !== 'cardio informado').map(([, x]) => x.valor).pop() || '';
  const principal = fonte.find(p => /modalidade|esteira|bicicleta|bike|caminhada|corrida|el[ií]ptico|transport|cardio/i.test(semAcento(p)) && /\d/.test(p))
    || (!comTempoNosDias && /\d/.test(prescrito) ? prescrito : '');
  if (!principal) {
    if (!temNosDias && sec && fonte.length && !fonte.some(p => NEGA_CARDIO.test(semAcento(p)))) avisos.push({ nivel: 'aviso', texto: 'Há uma seção de cardio, mas não encontrei o tempo. Nenhum card de cardio foi criado.' });
    if (!temNosDias && !sec && perfil.cardio && /\d/.test(perfil.cardio) && !NEGA_CARDIO.test(semAcento('Cardio: ' + perfil.cardio)))
      avisos.push({ nivel: 'aviso', texto: 'O cabeçalho informa cardio ("' + perfil.cardio + '"), mas nenhum treino traz cardio. Nenhum card de cardio foi criado.' });
    return null;
  }
  if (NEGA_CARDIO.test(semAcento(principal))) return null;
  const mod = principal.match(/Modalidade(?:\s+escolhida)?\s*:\s*([^,.;]+?)\s*(?=,|\.|;|\s+por\s+\d|$)/i)
    || principal.match(/^\s*(?:cardio\s*:\s*)?([^,.;]+?)\s*(?=,|\.|;|\s+\d|$)/i);
  const tempoTxt = principal.match(/(\d+(?:[.,]\d+)?\s*(?:-|–|—|a|à|até)\s*\d+(?:[.,]\d+)?\s*(?:min(?:utos?)?|h(?:oras?)?)|\d+(?:[.,]\d+)?\s*(?:min(?:utos?)?|h(?:oras?)?))/i);
  if (!tempoTxt) {
    avisos.push({ nivel: 'aviso', texto: 'O cardio do texto não tem tempo em minutos. Nenhum card de cardio foi criado.' });
    return null;
  }
  const tempo = lerTempo(tempoTxt[1].replace(/\bà\b|\baté\b/gi, 'a'), 'min');
  if (!tempo) { avisos.push({ nivel: 'aviso', texto: 'Não consegui ler o tempo do cardio ("' + tempoTxt[1] + '"). Nenhum card de cardio foi criado.' }); return null; }
  const lida = limpa(mod ? mod[1] : '').replace(/\s+(?:por|durante|de)$/i, ''), modalidade = lida && !/^\d/.test(lida) ? lida : 'Cardio'; // "10–15 minutos" é o tempo, não o nome
  const frases = principal.split(/(?:\.|!|\?)\s+/).map(limpa).filter(Boolean);
  // Orientação = o que vem depois da frase da modalidade e do tempo (ex.: "Manter ritmo confortável e interromper se …").
  const indice = frases.findIndex(f => /modalidade|por\s+\d/i.test(semAcento(f)));
  const orientacao = frases.slice(indice >= 0 ? indice + 1 : 1).filter(f => !/^m\d\b|\bm[1-9]\b/i.test(f)).join('. ').replace(/[.\s]+$/, '');
  const dias = (principal.match(/\b(?:nos|nas|no|na|em)\s+dias?\s+((?:[A-E](?:\s*(?:,|e|\/)\s*)?)+)\b/) || [])[1];
  return {
    modalidade: modalidade.charAt(0).toUpperCase() + modalidade.slice(1),
    duracaoMin: tempo.min, duracaoMax: tempo.max,
    orientacao: orientacao ? orientacao + '.' : '',
    dias: dias ? dias.match(/[A-E]/g) : null,
    textoOriginal: principal,
    informadoNoCabecalho: !!perfil.cardio
  };
}

function analisar(texto) {
  const avisos = [];
  const linhas = normalizar(texto).split('\n').map(l => l.replace(/\s+$/, ''));
  const blocos = [];
  let atual = { tipo: 'pre', titulo: '', linhas: [] };
  blocos.push(atual);
  const ultimoDia = linhas.reduce((n, l, i) => cabecalhoDia(l) ? i : n, -1);
  let tituloNosDias = false; // "Cardio" como título dentro de cada dia, e não a seção geral do fim do texto
  for (const [i, l] of linhas.entries()) {
    const dia = cabecalhoDia(l);
    if (atual.tipo === 'observacoesProfessor' && !dia) {
      atual.linhas.push(l);
      continue;
    }
    if (dia) { atual = { tipo: 'dia', ...dia, linhas: [] }; blocos.push(atual); continue; }
    const informado = atual.tipo !== 'dia' && semMarca(l).match(/^cardio informado\s*[—–-]?\s+(\S.*)$/i);
    if (informado) { atual.linhas.push('Cardio informado: ' + informado[1]); continue; }
    const sec = cabecalhoSecao(l), titulado = /^\s*(?:#|\d{1,2}\s*[.)]\s)/.test(l), solto = titulado ? null : cardioSemDoisPontos(l);
    if (solto && solto.certo) { // linha comum: é do dia; antes dos dias, é do cabeçalho
      if (atual.tipo === 'dia') { atual.linhas.push(l); continue; }
      if (!blocos.some(b => b.tipo !== 'pre' && b.tipo !== 'outro')) { atual.linhas.push(solto.texto); continue; }
    }
    if (sec && sec.tipo === 'cardio' && atual.tipo === 'dia' && (i < ultimoDia || tituloNosDias)) {
      const comTempo = cardioSemDoisPontos(sec.titulo);
      if (comTempo || TITULO_CARDIO.test(chave(sec.titulo)) || /^cardio\s*:/i.test(sec.titulo)) { tituloNosDias = true; atual.linhas.push('', comTempo ? comTempo.texto : sec.titulo); continue; }
    }
    if (sec) {
      if (sec.tipo === 'cardio') { const c = cardioSemDoisPontos(sec.titulo); if (c) sec.inicio = c.texto; else if (/^cardio\s*:.*\d/i.test(sec.titulo)) sec.inicio = sec.titulo; }
      if (sec.tipo === 'outro' && atual.tipo === 'dia' && /como fazer|observa/i.test(semAcento(sec.titulo))) { atual.linhas.push('', sec.titulo); continue; }
      atual = { ...sec, linhas: sec.inicio ? [sec.inicio] : [] };
      blocos.push(atual);
      continue;
    }
    atual.linhas.push(l);
  }
  const primeiraSecao = blocos.findIndex(b => b.tipo !== 'pre' && b.tipo !== 'outro');
  const cabecalho = blocos.slice(0, primeiraSecao < 0 ? blocos.length : primeiraSecao);
  const nomeBloco = cabecalho.find(b => b.tipo === 'outro' && nomeDoTitulo(b.titulo));
  const textoCabecalho = cabecalho.map(b => (b.tipo === 'outro' ? b.titulo + '\n' : '') + b.linhas.join('\n')).join('\n').replace(/\n+/g, '\n');
  const nomeLinha = textoCabecalho.match(/(?:Aluno\(a\)|Aluna|Aluno|Nome)\s*:\s*([^.:]{3,80}?)(?=\s{2,}|\s+(?:Objetivo|N[ií]vel|Frequ|Dura)|$)/i);
  const perfil = lerPerfil(textoCabecalho);
  const nome = semFase(perfil.nome) || (nomeBloco ? nomeDoTitulo(nomeBloco.titulo) : nomeLinha ? limpa(nomeLinha[1]) : '');

  const diasBlocos = blocos.filter(b => b.tipo === 'dia');
  const dias = [];
  const vistos = new Set();
  for (const b of diasBlocos) {
    if (vistos.has(b.letra)) { avisos.push({ nivel: 'erro', texto: 'O Dia ' + b.letra + ' aparece mais de uma vez no texto.' }); continue; }
    vistos.add(b.letra);
    dias.push(lerDia(b, avisos));
  }
  if (!dias.length) avisos.push({ nivel: 'erro', texto: 'Não encontrei os treinos por dia (títulos como "DIA A — …" com a tabela de exercícios).' });

  const bOrient = blocos.find(b => b.tipo === 'orientacoes');
  const orientacoes = bOrient ? (listarItens(bOrient.linhas).length ? listarItens(bOrient.linhas) : paragrafos(bOrient.linhas)) : [];
  const bClass = blocos.find(b => b.tipo === 'classificacao');
  const decl = bClass ? (bClass.linhas.join(' ').match(/(?:Quantidade definida|Total)\s*:\s*(\d+)/i) || bClass.linhas.join(' ').match(/(\d+)\s+orienta[cç][oõ]es/i)) : null;
  const declaradas = decl ? Number(decl[1]) : null;
  if (declaradas !== null && declaradas !== orientacoes.length)
    avisos.push({ nivel: 'aviso', texto: 'O texto declara ' + declaradas + ' orientações gerais e encontrei ' + orientacoes.length + '. Confira se o texto foi colado inteiro.' });
  if (!bOrient) avisos.push({ nivel: 'info', texto: 'Não encontrei a seção "Orientações Gerais". A ficha será criada sem orientações gerais.' });

  const bEstrutura = blocos.find(b => b.tipo === 'estrutura');
  if (bEstrutura) {
    const letras = bEstrutura.linhas.map(celulas).filter(c => c && c.length >= 2 && !separador(c) && /^[A-Z]$/.test(c[0])).map(c => c[0]);
    if (letras.length && (letras.length !== dias.length || letras.some((x, i) => dias[i]?.letra !== x)))
      avisos.push({ nivel: 'aviso', texto: 'A estrutura semanal tem ' + letras.length + ' dias (' + letras.join(', ') + ') e encontrei ' + dias.length + ' (' + dias.map(d => d.letra).join(', ') + ').' });
  }

  const cardio = lerCardio(blocos, perfil, avisos, dias.some(d => d.cardioDoDia || d.cardioNaTabela), dias.some(d => d.cardioNaTabela || (d.cardioDoDia && !d.cardioDoDia.semTempo)));
  for (const d of dias) {
    // O cardio do dia vale para o dia. Só cede ao da seção geral quando ela já cobre o dia com o mesmo tempo (e traz a orientação).
    const c = d.cardioDoDia; delete d.cardioDoDia;
    const coberto = !!cardio && (!cardio.dias || cardio.dias.includes(d.letra));
    if (!c || (coberto && (c.semTempo || (cardio.duracaoMin === c.duracaoMin && cardio.duracaoMax === c.duracaoMax)))) continue;
    if (c.semTempo) { avisos.push({ nivel: 'aviso', texto: c.semTempo }); continue; }
    d.exercicios.push(c); d.cardioNaTabela = true;
  }
  for (const d of dias) for (const ex of d.exercicios) if (!ex.cardio && CARDIO_NOME.test(semAcento(ex.nome)) && !ex.series)
    avisos.push({ nivel: 'aviso', texto: 'Dia ' + d.letra + ' · ' + ex.nome + ': parece cardio, mas sem tempo em minutos. Foi tratado como exercício comum.' });

  const guardarProfessor = new Set(['estrutura', 'classificacao', 'resumo', 'progressao', 'volume', 'observacoesProfessor', 'descanso', 'auditoria']);
  const contextoProfessor = {};
  for (const bloco of blocos) {
    if (guardarProfessor.has(bloco.tipo)) {
      const valor = bloco.linhas.join('\n').trim();
      if (valor) {
        if (!contextoProfessor[bloco.tipo]) contextoProfessor[bloco.tipo] = [];
        contextoProfessor[bloco.tipo].push({ titulo: bloco.titulo || '', texto: valor });
      }
    } else if (bloco.tipo === 'outro' && bloco.titulo && bloco.linhas.some(l => limpa(l))) {
      if (!contextoProfessor.secoesAdicionais) contextoProfessor.secoesAdicionais = [];
      contextoProfessor.secoesAdicionais.push({ titulo: bloco.titulo, texto: paragrafos(bloco.linhas).join('\n') });
    }
  }
  const ignorados = [];
  const ok = dias.some(d => d.exercicios.length > 0) && !avisos.some(a => a.nivel === 'erro' && /Não encontrei os treinos/.test(a.texto));
  return { ok, nome, perfil, dias, orientacoes, orientacoesDeclaradas: declaradas, cardio, contextoProfessor, ignorados, avisos };
}

// Nome curto do objetivo para o nome da ficha: "emagrecimento, preservando…" -> "Emagrecimento".
function objetivoCurto(objetivo) {
  const t = limpa(String(objetivo || '').split(/[,;.:(]| - /)[0]);
  return t ? t.charAt(0).toUpperCase() + t.slice(1, 60) : '';
}
function nivelCurto(nivel) {
  const k = chave(nivel);
  return /iniciante/.test(k) ? 'Iniciante' : /intermediario/.test(k) ? 'Intermediário' : /avancado/.test(k) ? 'Avançado' : '';
}
// Orientações gerais no formato guardado na ficha: uma por linha, com "• ".
function formatarOrientacoes(lista) { return lista.map(x => '• ' + limpa(x)).join('\n'); }

module.exports = { analisar, lerTempo, descansoEmSegundos, objetivoCurto, nivelCurto, formatarOrientacoes, normalizar, chave };
