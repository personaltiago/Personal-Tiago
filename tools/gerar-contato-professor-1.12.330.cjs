'use strict';

// Gera o pacote 1.12.330 / 436 (sem assinatura) a partir da referência 1.12.329 / 435.
//
// Pedido (Tiago, chat, 02/12/2026 05:45, 06:22 e 06:43): no app do aluno falta "entrar em contato com o professor" pelo WhatsApp
// dele, direto. Decisão: o ícone do WhatsApp no topo do Início fala com o professor e o grupo vai para o Perfil.
// Uma correção só, com motivo: as duas mudanças são o mesmo assunto (contato do aluno com o professor pelo WhatsApp) e ficam no
// mesmo lugar da tela inicial do aluno.
//
//  - professor.html, bloco novo ap-contato-professor-campo: campo "Seu WhatsApp" no perfil do professor (Mais → perfil), guardado
//    em state.trainerProfile.whatsapp só com dígitos; window.APtrainerWhatsapp() devolve o número salvo.
//  - index.html, bloco novo ap-contato-professor (depois de ap-avaliacao-automatica):
//    professor: junta trainer.whatsapp à área do aluno que já é enviada (APaccounts.stage), sem caminho novo no Firebase;
//    aluno: o ícone do WhatsApp no topo do Início passa a abrir a conversa direto com o professor (https://wa.me/55…), com o
//    nome "Professor"; o grupo da turma sai do topo e vira o item "Grupo da turma" no Perfil (decisão do Tiago, 06:43).
// Não muda treino, descanso, login, financeiro, avaliações nem o link do grupo.
//
// Uso: node tools/gerar-contato-professor-1.12.330.cjs [pacote-1.12.329.agenda.json] [saida.agenda.json]

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const VERSION = '1.12.330';
const SEQUENCE = 436;
const TITLE = 'WhatsApp do aluno fala direto com o professor';
const SUMMARY = 'O ícone do WhatsApp no topo do aluno passa a falar direto com o professor; o grupo da turma vai para o Perfil.';
const NOTES = 'No Início do aluno, o ícone do WhatsApp no topo passa a abrir a conversa direto com o professor, com o nome "Professor" embaixo. O grupo da turma saiu do topo e virou o item "Grupo da turma" no Perfil do aluno, com o mesmo link de antes.\n\n'
  + 'Para o ícone do professor aparecer, informe seu número em Mais → seu perfil → "Seu WhatsApp" e salve. O número chega aos alunos junto com o treino, na próxima sincronização.\n\n'
  + 'Não muda treino, descanso, login, financeiro nem avaliações. Inclui tudo do 1.12.329 e deve ser instalado no lugar dele.';
assert.ok(SUMMARY.length <= 200); assert.ok(NOTES.length <= 4000);

const WHATSAPP_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.8a10.2 10.2 0 1 1 0 20.4 10.2 10.2 0 0 1-4.9-1.3L2 22l1.4-4.9A10.2 10.2 0 0 1 12 1.8Zm0 2.2a8 8 0 0 0-6.8 12.2l.2.3-.7 2.4 2.5-.7.3.2A8 8 0 1 0 12 4Z"/><path d="M9.1 7.2c.4-.4 1-.4 1.3.1l1 1.7c.2.4.1.8-.2 1.1l-.6.6c.6 1.2 1.6 2.2 2.8 2.8l.6-.6c.3-.3.8-.4 1.1-.2l1.7 1c.5.3.5.9.1 1.3-.9 1-2.3 1.3-3.6.8-2.9-1.1-4.7-2.9-5.8-5.8-.5-1.3-.2-2.7.7-3.6Z"/></svg>';

// Número brasileiro: 10 ou 11 dígitos com DDD, ou 12/13 começando com 55. Devolve só dígitos com 55, ou ''.
const NORMALIZAR = `function apWhatsDigits(v){let d=String(v||'').replace(/\\D/g,'');if(d.length>=12&&d.length<=13&&d.startsWith('55'))return d;if(d.length===10||d.length===11)return /^[1-9][1-9]/.test(d)?'55'+d:'';return ''}`;

const BLOCO_PROFESSOR = `<script id="ap-contato-professor-campo">(function(){
'use strict';
// 1.12.330: WhatsApp do professor no perfil (Mais → perfil), para o aluno falar com ele.
${NORMALIZAR}
const form=document.getElementById('trainerProfileForm'),cref=document.getElementById('trainerCref');
if(!form||!cref||typeof state!=='object')return;
const label=document.createElement('label');label.className='field full';
label.innerHTML='<span>Seu WhatsApp <small>(para os alunos falarem com você)</small></span><input id="trainerWhatsapp" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="(65) 99999-9999"><small id="trainerWhatsappHint" class="ap-whats-hint"></small>';
cref.closest('label').after(label);
const input=document.getElementById('trainerWhatsapp'),hint=document.getElementById('trainerWhatsappHint');
const show=d=>d?'('+d.slice(2,4)+') '+(d.length===13?d.slice(4,9)+'-'+d.slice(9):d.slice(4,8)+'-'+d.slice(8)):'';
const check=()=>{const raw=input.value.trim(),d=apWhatsDigits(raw);hint.textContent=!raw?'Sem número, o botão de WhatsApp não aparece para os alunos.':d?'':'Informe o DDD e o número, por exemplo (65) 99999-9999.';input.setAttribute('aria-invalid',raw&&!d?'true':'false');return d};
input.addEventListener('input',check);
const fill=()=>{input.value=show(apWhatsDigits(state.trainerProfile?.whatsapp));check()};
if(typeof window.openTrainerProfile==='function'){const open=window.openTrainerProfile;window.openTrainerProfile=function(...a){const r=open.apply(this,a);try{fill()}catch(e){}return r}}
fill();
// Antes do salvar original (que copia o perfil anterior), grava o número no perfil em memória.
document.addEventListener('submit',event=>{
  if(event.target!==form)return;
  const raw=input.value.trim(),d=apWhatsDigits(raw);
  if(raw&&!d){event.preventDefault();event.stopImmediatePropagation();check();input.focus();return}
  state.trainerProfile={...(state.trainerProfile||{}),whatsapp:d};
},true);
window.APtrainerWhatsapp=()=>apWhatsDigits(state.trainerProfile?.whatsapp);
const style=document.createElement('style');style.textContent='.ap-whats-hint{display:block;margin-top:6px;font-size:12px;line-height:1.4;opacity:.72}.ap-whats-hint:empty{display:none}#trainerWhatsapp[aria-invalid="true"]{border-color:#e5484d}';
document.head.appendChild(style);
})();</script>`;

const BLOCO_INDEX = `<script id="ap-contato-professor">(function(){
'use strict';
// 1.12.330: aluno fala com o professor pelo WhatsApp; ícone do grupo com o nome "Grupo".
if(window.__AP_PUBLIC_REGISTER)return;
${NORMALIZAR}
const ICON='${WHATSAPP_SVG}';
// ---------- Professor: o número vai junto da área do aluno ----------
const base=window.APaccounts;
const teacherNumber=()=>{try{const w=document.getElementById('apPreviewTeacher')?.contentWindow;return typeof w?.APtrainerWhatsapp==='function'?apWhatsDigits(w.APtrainerWhatsapp()):null}catch(e){return null}};
let last=null;
function attach(area){
  if(!area||typeof area!=='object'||!area.trainer||typeof area.trainer!=='object')return area;
  let d=teacherNumber();
  if(d===null){const prev=(base.knownAreas?.()||[]).find(a=>a.studentId===area.studentId);d=apWhatsDigits(prev?.trainer?.whatsapp)}
  const {whatsapp:_old,...trainer}=area.trainer;
  return {...area,trainer:d?{...trainer,whatsapp:d}:trainer};
}
if(base&&typeof base.stage==='function'){
  window.APaccounts=Object.freeze({...base,stage:area=>base.stage(attach(area))});
  // Quando o professor muda o número, reenvia as áreas já conhecidas (só se mudou).
  const refresh=()=>{
    if(base.isTeacher?.()!==true||document.visibilityState==='hidden')return;
    const d=teacherNumber();if(d===null||d===last)return;
    const first=last===null;last=d;
    for(const area of base.knownAreas?.()||[]){if(first&&apWhatsDigits(area.trainer?.whatsapp)===d)continue;try{if(area.trainer)base.stage(attach(area))}catch(e){}}
  };
  setInterval(refresh,15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(refresh,800)});
  window.addEventListener('ap-teacher-ready',()=>setTimeout(refresh,1500));
}
// ---------- Aluno ----------
function open(url){try{if(window.Android?.openExternal){Android.openExternal(url);return}}catch(e){}window.open(url,'_blank','noopener,noreferrer')}
function paint(){
  const ctx=window.__AP_STUDENT_CONTEXT,area=ctx?.area,on=area?.enabled===true,d=on?apWhatsDigits(area.trainer?.whatsapp):'';
  const name=String(area?.trainer?.name||'professor').split(/\\s+/)[0];
  // Topo do Início: o ícone do WhatsApp fala direto com o professor (o grupo vai para o Perfil).
  const actions=document.querySelector('#homeScroll .home-actions');
  let top=document.getElementById('apTeacherWhatsButton');
  if(!d||!actions){top?.remove()}
  else{
    if(!top){top=document.createElement('button');top.id='apTeacherWhatsButton';top.type='button';top.className='home-bell ap-group-button ap-teacher-whats';top.innerHTML=ICON+'<span class="ap-icon-label" aria-hidden="true">Professor</span>';}
    if(actions.firstElementChild!==top)actions.prepend(top);
    top.setAttribute('aria-label','Falar com '+name+' no WhatsApp');top.title='Falar com '+name+' no WhatsApp';
    top.onclick=()=>open('https://wa.me/'+d);
  }
  // Perfil: "Grupo da turma", com o mesmo link que o professor cadastrou.
  const link=on&&/^https:\\/\\/chat\\.whatsapp\\.com\\/[A-Za-z0-9]{10,40}$/.test(area.trainer?.groupLink||'')?area.trainer.groupLink:'';
  const list=document.querySelector('#profileScreen .profile-options')||document.querySelector('.profile-options');
  let item=document.getElementById('apGroupProfileOption');
  if(!link||!list){item?.remove()}
  else{
    if(!item){
      item=document.createElement('button');item.id='apGroupProfileOption';item.type='button';item.className='profile-option';
      const chevron=list.querySelector('.profile-chevron svg')?.outerHTML||'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
      item.innerHTML='<span class="ap-profile-wa-icon" aria-hidden="true">'+ICON+'</span><div><strong>Grupo da turma</strong><small>Entre no grupo do WhatsApp</small></div><span class="profile-chevron" aria-hidden="true">'+chevron+'</span>';
      const after=[...list.querySelectorAll('.profile-option')].find(b=>/Minhas avaliações/.test(b.textContent));
      after?after.after(item):list.prepend(item);
    }
    item.onclick=()=>open(link);
  }
}
function hook(){
  const ui=window.APstudentUI;if(!ui||ui.__apContatoHook||typeof ui.repaint!=='function')return;
  const repaint=ui.repaint;
  window.APstudentUI=Object.freeze({...ui,__apContatoHook:true,repaint:function(...a){const r=repaint.apply(ui,a);try{paint()}catch(e){}return r}});
}
function ready(){
  hook();paint();
  for(const ev of ['ap-student-ready','ap-account-changed'])window.addEventListener(ev,()=>{hook();setTimeout(paint,0)});
  // O cartão e o ícone do grupo são refeitos por outro bloco: confere de novo quando a tela muda.
  const obs=new MutationObserver(()=>{const area=window.__AP_STUDENT_CONTEXT?.area,on=area?.enabled===true;const need=(on&&apWhatsDigits(area.trainer?.whatsapp)&&!document.getElementById('apTeacherWhatsButton'))||(on&&area.trainer?.groupLink&&!document.getElementById('apGroupProfileOption'));if(need)paint()});
  const home=document.getElementById('studentHome')||document.body;obs.observe(home,{childList:true,subtree:true});
  const prof=document.getElementById('profileScroll');if(prof&&!home.contains(prof))obs.observe(prof,{childList:true,subtree:true});
  const style=document.createElement('style');
  style.textContent='#apGroupButton{display:none!important}.ap-teacher-whats{position:relative}.ap-teacher-whats svg{width:24px;height:24px}.ap-teacher-whats .ap-icon-label{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);font-size:9.5px;line-height:1;font-weight:600;letter-spacing:.02em;white-space:nowrap;color:inherit;opacity:.85;pointer-events:none}.ap-profile-wa-icon{display:grid;place-items:center;flex:none;color:var(--prof-accent)}.ap-profile-wa-icon svg{width:27px;height:27px}';
  document.head.appendChild(style);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();</script>`;

function substituirUnico(texto, de, para, descricao) {
  const n = texto.split(de).length - 1;
  if (n !== 1) throw new Error(`esperava 1 ocorrência de "${descricao}", achei ${n}`);
  return texto.split(de).join(para);
}

function gerar(basePath) {
  const { agendaSignature, ...base } = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  // não assino aqui — isso é feito pelo fluxo oficial de assinatura (agendaSignature fica de fora).
  const index = base.files['index.html'];
  const ini = index.indexOf('<script id="ap-avaliacao-automatica">');
  assert.ok(ini > 0, 'bloco ap-avaliacao-automatica não encontrado');
  const fimAval = index.indexOf('</script>', ini) + '</script>'.length;
  const novoIndex = index.slice(0, fimAval) + BLOCO_INDEX + index.slice(fimAval);
  const prof = base.files['professor.html'];
  const novoProf = substituirUnico(prof, '</script>\n</body>\n</html>\n', '</script>\n' + BLOCO_PROFESSOR + '\n</body>\n</html>\n', 'fim de professor.html');
  return { ...base, version: VERSION, sequence: SEQUENCE, notes: NOTES, update: { category: 'general', title: TITLE, summary: SUMMARY },
    files: { ...base.files, 'index.html': novoIndex, 'professor.html': novoProf } };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const basePath = path.resolve(process.argv[2] || path.join(root, 'AgendaPersonal-1.12.329-Avaliacao-Automatica-Para-Revisar.agenda.json'));
  const destino = path.resolve(process.argv[3] || path.join(root, 'AgendaPersonal-1.12.330-Contato-Professor-Para-Revisar.agenda.json'));
  const json = JSON.stringify(gerar(basePath));
  fs.writeFileSync(destino, json);
  console.log(destino);
  console.log('sha256', require('node:crypto').createHash('sha256').update(json).digest('hex'));
}
module.exports = { gerar, VERSION, SEQUENCE };
