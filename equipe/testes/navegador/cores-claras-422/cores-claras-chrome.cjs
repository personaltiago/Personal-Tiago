'use strict';
// 1.12.422: letras legíveis em qualquer cor de tema. A volta pelo app do aluno é a do tema-claro-421 (aluno fictício, sem rede). Confere, no claro e no escuro:
//  1) amarelo, ciano, verde e laranja: nenhum texto abaixo de 4,5 de contraste, incluindo os escritos na cor do aluno e sobre ela; a mesma medição reprova a 1.12.421;
//  2) essas quatro cores: mesmos textos, botões e posições de antes, só muda cor;
//  3) roxo: telas iguais ponto por ponto às da 1.12.421.
// Fora da medição: iniciais do retrato (pedido do Tiago), o G do Google, a lista transparente por cima do desenho da avaliação e o botão "Quero meu pet"
// (mascote, não mexido). Azul, vermelho e rosa têm letra branca com 3,4 a 3,9 nos botões, como antes. Uso: node equipe/testes/navegador/cores-claras-422/cores-claras-chrome.cjs [pacote.agenda.json]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../../..'), {montar} = require(path.join(root, 'site-aluno/montar.cjs')), args = process.argv.slice(2);
const pacote = n => path.join(root, fs.readdirSync(root).find(f => f.startsWith('AgendaPersonal-1.12.' + n + '-') && f.endsWith('.agenda.json')));
const VELHO = pacote(421), NOVO = path.resolve(args.find(a => a.endsWith('.agenda.json')) || pacote(422)), TELAS = process.env.TELAS;
const site = p => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')); montar(p, d); return d; };
let total = 0, falhas = 0; const ver = (nome, v, d = '') => { total++; if (!v) falhas++; console.log((v ? 'OK     ' : 'FALHOU ') + nome + (v ? '' : ' :: ' + JSON.stringify(d).slice(0, 1500))); };
const CAPA = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#2a7"/><circle cx="240" cy="180" r="90" fill="#fc3"/></svg>');
async function pagina(br, dir, largura) {
  const ctx = await br.newContext({viewport: {width: largura, height: 844}, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Cuiaba', reducedMotion: 'reduce'}), page = await ctx.newPage(), erros = [];
  page.on('pageerror', e => erros.push(e.message.slice(0, 200))); await page.clock.install({time: new Date('2026-12-30T14:00:00Z')});
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'i.ytimg.com') return r.fulfill({body: CAPA, contentType: 'image/svg+xml'}); if (u.hostname !== 'localhost') return r.abort(); const f = path.join(dir, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path: f, contentType: u.pathname === '/' ? 'text/html; charset=utf-8' : undefined}) : r.fulfill({status: 404, body: ''}); });
  await page.goto('http://localhost/?navegador=1', {waitUntil: 'domcontentloaded'}); await page.waitForFunction(() => window.APstudentUI && window.APStudentFinish, null, {timeout: 60000}); await page.clock.pauseAt(new Date('2026-12-30T14:05:00Z')); // relógio parado: só anda quando o teste manda
  return {ctx, page, erros};
}

const auditar = () => {const FORA="#apGoogleAccess .g,.home-avatar,.ap341-reference select,.pc-sim";const lum=c=>{const f=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const cv=new OffscreenCanvas(1,1).getContext('2d',{willReadFrequently:true});const cor=s=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};const sobre=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
 const out=[],vis=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const campos=[...document.querySelectorAll('input,select,textarea')];
 const mede=(e,txt)=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return;if(e.closest(FORA))return;const cs=getComputedStyle(e);if(parseFloat(cs.fontSize)<2||cs.clipPath==='inset(50%)')return;
  const cam=[];let img=false;let op=1;for(let x=e;x;x=x.parentElement){const c=getComputedStyle(x);op*=+c.opacity;const bg=cor(c.backgroundColor);if(c.backgroundImage!=='none'){const g=c.backgroundImage.match(/rgba?\([^)]*\)|color\(srgb [^)]*\)|#[0-9a-f]+/gi);img=c.backgroundImage.slice(0,40);if(g&&!c.backgroundImage.includes('url(')){cam.push(cor(g[0]))}}if(bg[3]>0)cam.push(bg);if(cam.length&&cam.at(-1)[3]===1)break}
  let f=[255,255,255,1];for(const c of cam.reverse())f=sobre(c,f);const t0=cor(e instanceof SVGElement?cs.fill:cs.webkitTextFillColor||cs.color);const t=sobre([...t0.slice(0,3),t0[3]*op],f);const a=lum(t),b=lum(f),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const cl=(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().replace(/\s+/g,'.'):'')||e.tagName.toLowerCase();const p=e.parentElement,pc=p?(p.id?'#'+p.id:'.'+String(p.className).trim().split(/\s+/)[0]):'';
  if(k<4.5){const q=pc+'>'+e.tagName.toLowerCase()+cl+'|'+k.toFixed(2);if(!vis.has(q)){vis.add(q);out.push([k.toFixed(2),pc+' > '+e.tagName.toLowerCase()+cl,txt.slice(0,34),t.slice(0,3).map(Math.round).join(','),f.slice(0,3).map(Math.round).join(','),img||''])}}};
 while(n=w.nextNode()){const x=n.data.trim();if(x&&n.parentElement&&!/^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(n.parentElement.tagName))mede(n.parentElement,x)}
 for(const c of campos)mede(c,'[campo] '+(c.value||c.placeholder));return out};
const EX=(id,o)=>({id,name:id,muscles:'Quadríceps',desc:'Descrição',video:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',rows:[{reps:'8-10',load:20,rest:70},{reps:'8-10',load:20,rest:70},{reps:'8-10',load:20,rest:70}],...o});
const PL=[{id:'f1',name:'Treino copiado',organization:'sequence',days:[{id:'d1',name:'DIA A - Quadríceps, glúteos e panturrilhas',weekday:3,exercises:[EX('Leg Press Horizontal'),EX('Cadeira Extensora',{video:''}),EX('Abdução')]},{id:'d2',name:'Peito + Tríceps',weekday:4,exercises:[EX('Supino',{pair:'p1',pairOwner:true}),EX('Tríceps corda',{pair:'p1',video:''}),EX('Crucifixo',{technique:'Drop-set',techniqueNotes:'Reduza a carga sem pausa.'})]}]}];

PL[0].days[0].exercises[2] = EX('Esteira', {muscles: 'Cardio', video: '', rows: [{reps: '10 min', load: null, rest: 0}]});const BILL={enabled:true,amountCents:15000,dueDate:'2027-01-10',startDate:'2026-01-10',manualOverdue:false,pixKey:'chave-ficticia',history:[{id:'h1',dueDate:'2026-12-10',paidAt:'2026-12-10T12:00:00.000Z',amountCents:15000},{id:'h2',dueDate:'2026-11-10',paidAt:'2026-11-10T12:00:00.000Z',amountCents:15000}]};const roteiro=async(page,t,erros)=>{const e=f=>page.evaluate(f).catch(x=>erros.push(String(f).slice(0,60)+' '+x.message.slice(0,140)));
 await e(()=>homeAction('Meu perfil'));await t('perfil');await e(()=>route('home'));await t('inicio');await e(()=>{document.getElementById('homeScroll').scrollTop=9999});await t('inicio-baixo');
 await e(()=>openWorkouts());await t('treinos');await e(()=>[...document.querySelectorAll('#workoutsScreen button')].find(b=>b.textContent.trim()==='Finalizados')?.click());await t('finalizados-vazio');
 await e(()=>openExerciseHub(workoutsForProfile()[0].id));await t('lista');await e(()=>[...document.querySelectorAll('.flow-view-tabs button')][1]?.click());await t('musculos');
 await e(()=>openExerciseDetail(0));await t('ex-video');await e(()=>document.querySelectorAll('.ex-tabs button')[1].click());await t('ex-descricao');await e(()=>document.querySelectorAll('.ex-tabs button')[2].click());await t('ex-musculos');
 const baixo=()=>e(()=>{for(const x of document.querySelectorAll('#exerciseScreen *'))if(x.scrollHeight>x.clientHeight+40&&/auto|scroll/.test(getComputedStyle(x).overflowY))x.scrollTop=9999});await baixo();await t('ex-baixo');
 await e(()=>{beginExerciseWorkout();openExerciseDetail(0)});await t('andando');await baixo();await e(()=>[...document.querySelectorAll('#exSingleLoadTable button,#exSingleLoadTable input')].find(x=>x.type==='checkbox'||/check|done/.test(x.className))?.click());await t('serie-feita');await e(()=>toggleRestTimer());await page.clock.runFor(1500);await t('descanso-trocado');
 await e(()=>openExerciseDetail(2));await t('cardio');await e(()=>openExerciseHub(workoutsForProfile()[0].id));await t('lista-andando');
 for(const k of [0,1]){await e(new Function('openExerciseHub(workoutsForProfile()['+k+'].id);if(!exStore().active[exActiveId])beginExerciseWorkout();const d=exStore();d.active[exActiveId].startedAt-=1800000;d.active[exActiveId].done={0:[true,true,true],1:[true,true,true]};d.active[exActiveId].loads={0:[2'+k+',25,30]};exSave(d);finishExerciseWorkout()'));if(!k)await t('finalizar');await e(()=>{document.getElementById('exFinishIntensity').value='Leve';document.getElementById('exFinishConfirm').click()});await page.clock.runFor(500);if(!k)await t('depois')}
 await e(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await e(()=>{openWorkouts();[...document.querySelectorAll('#workoutsScreen button')].find(b=>b.textContent.trim()==='Finalizados')?.click()});await t('finalizados');
 await e(()=>{openExerciseHub(workoutsForProfile()[1].id);beginExerciseWorkout()});await t('biset-lista');await e(()=>openExerciseDetail(0));await t('biset');await baixo();await t('biset-baixo');await e(()=>document.querySelectorAll('.ex-tabs button')[1].click());await t('biset-descricao');await e(()=>{const d=exStore();d.active[exActiveId].done={0:[true,true,true],1:[true,false,false]};exSave(d);openExerciseDetail(1)});await baixo();await t('biset-parcial');await e(()=>{openExerciseDetail(2);document.getElementById('exTechniqueCard').hidden=false;document.getElementById('exTechBody').hidden=false});await baixo();await t('tecnica');
 await e(()=>route('history'));for(const a of ['cargas','repeticoes']){await e(new Function('const b=[...document.querySelectorAll("#historyScreen button")].find(b=>b.textContent.trim().normalize("NFD").replace(/[^a-z]/gi,"").toLowerCase()==="'+a+'");b&&b.click()'));await t('evolucao-'+a);await e(()=>document.querySelector('#historyContent svg text')?.closest('svg').scrollIntoView({block:'center'}));await t('evolucao-'+a+'-grafico');await e(()=>{document.querySelector('#historyContent').parentElement.scrollTop=9999;document.querySelector('#historyContent').scrollTop=9999});await t('evolucao-'+a+'-baixo')}
 await e(()=>document.querySelector('#historyScreen .ev-ex-row')?.click());await page.waitForTimeout(700);await e(()=>document.getElementById('evOpenDetail').scrollIntoView({block:'start',behavior:'instant'}));await t('evolucao-exercicio');await e(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await e(()=>route('agenda'));await t('agenda');await e(()=>{document.getElementById('agendaScroll').scrollTop=9999});await t('agenda-baixo');
 await e(()=>route('payments'));await t('pagamentos');await e(()=>{document.getElementById('payScroll').scrollTop=9999});await t('pagamentos-baixo');await e(()=>openAssessments('resumo'));await t('avaliacoes');for(const a of ['medidas','peso','composicao']){await e(new Function('assTabChange("'+a+'")'));await t('avaliacoes-'+a)}
 await e(()=>{__AP_STUDENT_CONTEXT.area.assessments=[];openAssessments('resumo')});await t('avaliacoes-vazio');};

// Textos, estado dos botões e posição de tudo o que aparece: a parte da tela que não pode mudar.
const retrato = () => [...document.querySelectorAll('body *')].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName) && e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, e.id, e.disabled ? 'desligado' : '', e.childElementCount ? '' : (e.value ?? e.textContent), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join('|'); }).join('\n');
async function volta(br, dir, {modo, cor = '#8f35df', largura = 390, fotos}) {
  const {ctx, page, erros} = await pagina(br, dir, largura), telas = {}, baixos = {}, retratos = {};
  await page.evaluate(({plans, modo, cor, billing}) => {
    const data = {weight: 64, height: 160, age: 30, equation: 'female', folds: {triceps: 13, subscapular: 10, suprailiac: 11, pectoral: 12, midaxillary: 9, abdominal: 15, thigh: 14}, circumference: {waist: 72, hip: 90}};
    const assessments = APassessmentSync.summarize({assessments: [{date: '2026-08-01', data: {...data, protocol: 'jp3'}}, {date: '2026-09-01', data: {...data, protocol: 'jp7', weight: 70}}]});
    window.__AP_STUDENT_CONTEXT = {role: 'student', storageId: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, area: {version: 2, enabled: true, studentId: 's1', studentUid: 'uid-ficticio', profile: {name: 'Aluno Fictício'}, plans, billing, assessments, trainer: {name: 'Professor Fictício'}}};
    window.APaccounts = {...window.APaccounts, context: () => ({storageId: 'uid-ficticio'})}; savePref('mode', modo); savePref('color', cor); APstudentUI.activate();
  }, {plans: PL, modo, cor, billing: BILL});
  await page.addStyleTag({content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
  await roteiro(page, async nome => { await page.clock.runFor(400); await page.waitForTimeout(60); retratos[nome] = await page.evaluate(retrato);
    for (const [k, onde, texto, c, f] of await page.evaluate(auditar)) baixos[onde] ??= nome + ' ' + k + ' «' + texto + '» ' + c + ' / ' + f;
    if (fotos || TELAS) telas[nome] = await page.screenshot(); }, erros);
  await ctx.close(); return {telas, baixos, retratos, erros};
}

module.exports = {VELHO, NOVO, pacote, site, pagina, auditar, PL}; // usados por personalizacao-422 e login-foto-423
if (require.main === module) (async () => {
  const velho = site(VELHO), novo = site(NOVO), br = await chromium.launch({args: ['--no-sandbox']}), mesa = await br.newPage();
  const iguais = async (a, b) => a.equals(b) || mesa.evaluate(async ([a, b]) => { const le = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }; const x = await le(a), y = await le(b); return x.length === y.length && x.every((v, k) => Math.abs(v - y[k]) <= 2); }, [a.toString('base64'), b.toString('base64')]);
  const CORES = {amarelo: '#ffd43d', ciano: '#06d0d2', verde: '#00d98d', laranja: '#ff942e'}, r = {}, fila = [];
  for (const modo of ['claro', 'escuro']) { for (const lado of ['velho', 'novo']) fila.push([modo + ' roxo ' + lado, lado === 'velho' ? velho : novo, {modo, fotos: true}]);
    for (const nome of Object.keys(CORES)) for (const lado of ['velho', 'novo']) fila.push([modo + ' ' + nome + ' ' + lado, lado === 'velho' ? velho : novo, {modo, cor: CORES[nome], largura: nome === 'verde' ? 320 : 390}]); }
  await Promise.all([0, 1, 2, 3].map(async () => { for (let x; x = fila.shift();) r[x[0]] = await volta(br, x[1], x[2]); }));
  const nomes = Object.keys(r['claro roxo novo'].retratos); ver('a volta passou por ' + nomes.length + ' telas', nomes.length >= 38, nomes.length);
  for (const modo of ['claro', 'escuro']) {
    for (const nome of Object.keys(CORES)) { const a = r[modo + ' ' + nome + ' velho'], b = r[modo + ' ' + nome + ' novo'], n = Object.keys(a.baixos).length;
      ver(modo + ', ' + nome + ': nenhum texto apagado', !Object.keys(b.baixos).length, b.baixos); ver('controle: ' + modo + ', ' + nome + ': a 1.12.421 reprova (' + n + ' textos)', n >= 12, a.baixos);
      const dif = nomes.filter(n => a.retratos[n] !== b.retratos[n]); ver(modo + ', ' + nome + ': mesmos textos, botões e posições', !dif.length, dif); }
    const dif = []; for (const n of nomes) if (!await iguais(r[modo + ' roxo velho'].telas[n], r[modo + ' roxo novo'].telas[n])) dif.push(n); ver(modo + ', roxo: ' + nomes.length + ' telas iguais, ponto por ponto', !dif.length, dif);
  }
  ver('sem erro de JavaScript', Object.values(r).every(x => !x.erros.length), Object.values(r).flatMap(x => x.erros));
  if (TELAS) for (const k of Object.keys(r)) for (const n of nomes) fs.writeFileSync(path.join(TELAS, k + '-' + n + '.png'), r[k].telas[n]);
  await br.close(); for (const d of [velho, novo]) fs.rmSync(d, {recursive: true});
  console.log((falhas ? 'REPROVADO: ' + falhas + ' de ' : 'APROVADO: ' + total + '/') + total); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
