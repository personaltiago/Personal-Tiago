/* 1.12.340 — Biblioteca de sons do professor (Tiago, 02/12/2026 22:35–23:50): na aba Professor da tela de sons, "Escolher áudio"
   aceita VÁRIOS arquivos de uma vez e guarda todos numa lista neste aparelho; tocar no quadradinho do aviso abre a lista com
   ▶ (ouvir), ✕ (apagar) e toque no nome para usar. Usar um som passa o arquivo para o MESMO campo de arquivo que o app já usa
   (pauseAudioInput, cardioSoundInput, restSoundInput, lessonSoundInput), então salvar, validar e tocar continuam exatamente como
   antes: não muda quando o som toca, volume, despertador, toques do celular nem o envio aos alunos. */
(function(){
'use strict';
var AVISOS={
 pause:{nome:'Som do início da pausa',input:'pauseAudioInput',caixa:'#pauseAudioChoose',escolher:'#pauseAudioFileChoose'},
 cardio:{nome:'Som do fim do cardio',input:'cardioSoundInput',caixa:'button.sound-button[data-cardio-sound-choose]',escolher:'.sound-source-actions [data-cardio-sound-choose]'},
 rest:{nome:'Som do descanso do treino',input:'restSoundInput',caixa:'button.sound-button[onclick*="chooseCustomSound(\'rest\')"]',escolher:'[data-audio-file="rest"]',nativo:true},
 lesson:{nome:'Som antes da aula',input:'lessonSoundInput',caixa:'button.sound-button[onclick*="chooseCustomSound(\'lesson\')"]',escolher:'[data-audio-file="lesson"]',nativo:true}
};
var MAX=8*1024*1024,LIMITE=12,BANCO='agenda_sons_biblioteca_v1',EM_USO='agenda_sons_em_uso_v1';
var bancoP=null,tocando=null,urlTocando='';
function banco(){if(bancoP)return bancoP;bancoP=new Promise(function(ok,erro){var r=indexedDB.open(BANCO,1);r.onupgradeneeded=function(){var d=r.result;if(!d.objectStoreNames.contains('sons')){var s=d.createObjectStore('sons',{keyPath:'id'});s.createIndex('kind','kind')}};r.onsuccess=function(){ok(r.result)};r.onerror=function(){bancoP=null;erro(r.error)}});return bancoP}
function tx(modo,f){return banco().then(function(d){return new Promise(function(ok,erro){var t=d.transaction('sons',modo),s=t.objectStore('sons'),v=f(s);t.oncomplete=function(){ok(v&&v.result!==undefined?v.result:v)};t.onerror=function(){erro(t.error)};t.onabort=function(){erro(t.error)}})})}
function listar(kind){return tx('readonly',function(s){return s.index('kind').getAll(kind)}).then(function(l){return (l||[]).sort(function(a,b){return a.addedAt-b.addedAt})})}
function guardar(item){return tx('readwrite',function(s){s.put(item)})}
function apagar(id){return tx('readwrite',function(s){s.delete(id)})}
function emUso(){try{return JSON.parse(localStorage.getItem(EM_USO)||'{}')||{}}catch(e){return {}}}
function marcar(kind,id){var m=emUso();if(id)m[kind]=id;else delete m[kind];try{localStorage.setItem(EM_USO,JSON.stringify(m))}catch(e){}}
function aviso(t,ms){try{(window.toast||function(){})(t,ms||3800)}catch(e){}}
function ehAudio(f){return f&&f.size>0&&f.size<=MAX&&(/^audio\//.test(f.type||'')||/\.(mp3|wav|ogg|m4a|aac|opus|flac|webm)$/i.test(f.name||''))}
function id(){return (crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(16).slice(2))}
function parar(){if(tocando){try{tocando.pause()}catch(e){}tocando=null}if(urlTocando){URL.revokeObjectURL(urlTocando);urlTocando=''}document.querySelectorAll('.ap-sb-ouvir[aria-pressed="true"]').forEach(function(b){b.setAttribute('aria-pressed','false');b.textContent='▶'})}
function ouvir(item,botao){var era=botao.getAttribute('aria-pressed')==='true';parar();if(era)return;try{window.stopSoundPreview&&window.stopSoundPreview()}catch(e){}
 urlTocando=URL.createObjectURL(item.blob);tocando=new Audio(urlTocando);botao.setAttribute('aria-pressed','true');botao.textContent='■';tocando.onended=parar;tocando.play().catch(function(){parar();aviso('Não foi possível tocar este áudio aqui.')})}
// Usa o som: entrega o arquivo ao mesmo campo que o app já usa, como se tivesse sido escolhido ali.
function usar(kind,item){var a=AVISOS[kind],input=document.getElementById(a.input);
 if(!input){aviso('Este aviso não está disponível nesta versão do aplicativo.');return false}
 if(!podeNativo(kind))return false;
 try{var dt=new DataTransfer();dt.items.add(new File([item.blob],item.name,{type:item.type||'audio/mpeg'}));input.files=dt.files}catch(e){aviso('Este celular não permitiu usar o áudio da lista. Use "Escolher áudio".');return false}
 parar();input.dispatchEvent(new Event('change',{bubbles:true}));marcar(kind,item.id);return true}
var seletor=null;
function podeNativo(kind){var a=AVISOS[kind];if(!a.nativo)return true;if(typeof window.ensureRestSoundSupport==='function'&&!window.ensureRestSoundSupport(kind))return false;if(!window.Android||!window.Android.saveCustomSound){aviso('Áudio personalizado exige instalar o APK atualizado.',6500);return false}return true}
function escolherVarios(kind){if(!podeNativo(kind))return;if(!seletor){seletor=document.createElement('input');seletor.type='file';seletor.multiple=true;seletor.accept='audio/*,.mp3,.wav,.ogg,.m4a,.aac,.opus,.flac,.webm';seletor.hidden=true;seletor.id='apSonsBibliotecaArquivos';document.body.appendChild(seletor)}
 seletor.value='';seletor.onchange=function(){var arquivos=Array.prototype.slice.call(seletor.files||[]);seletor.value='';adicionar(kind,arquivos)};try{window.stopSoundPreview&&window.stopSoundPreview()}catch(e){}seletor.click()}
function adicionar(kind,arquivos){if(!arquivos.length)return Promise.resolve();
 return listar(kind).then(function(lista){var novos=[],recusados=0,espaco=LIMITE-lista.length;
  arquivos.forEach(function(f){if(!ehAudio(f)){recusados++;return}if(lista.some(function(x){return x.name===f.name&&x.size===f.size})||novos.some(function(x){return x.name===f.name&&x.size===f.size}))return;if(novos.length>=espaco){recusados++;return}novos.push({id:id(),kind:kind,name:f.name||'Áudio',type:f.type||'audio/mpeg',size:f.size,blob:f,addedAt:Date.now()+novos.length})});
  return Promise.all(novos.map(guardar)).then(function(){
   if(recusados)aviso(recusados===1?'Um arquivo ficou de fora (não é áudio, passa de 8 MB ou a lista está cheia).':recusados+' arquivos ficaram de fora (não são áudio, passam de 8 MB ou a lista está cheia).',5200);
   if(arquivos.length===1&&novos.length===1){usar(kind,novos[0]);return}
   if(novos.length)aviso(novos.length===1?'1 som guardado na lista.':novos.length+' sons guardados na lista.');abrir(kind)})})
 .catch(function(){aviso('Não foi possível guardar os sons neste aparelho.')})}
var CSS='#apSonsBiblioteca{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,6,16,.55)}'
+'#apSonsBiblioteca[hidden]{display:none}'
+'#apSonsBiblioteca .ap-sb-folha{width:min(560px,100%);max-height:82vh;overflow:auto;box-sizing:border-box;padding:18px 16px calc(18px + env(safe-area-inset-bottom));border-radius:22px 22px 0 0;background:var(--panel,#fff);color:var(--text,#1d1530);box-shadow:0 -12px 40px rgba(0,0,0,.25)}'
+'#apSonsBiblioteca h3{margin:2px 4px 4px;font-size:19px;color:var(--purple,#7a2fe0)}#apSonsBiblioteca .ap-sb-dica{margin:0 4px 12px;font-size:14px;opacity:.75}'
+'#apSonsBiblioteca ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}'
+'#apSonsBiblioteca li{display:flex;align-items:center;gap:8px;padding:6px;border-radius:14px;border:1px solid var(--line,rgba(0,0,0,.12))}'
+'#apSonsBiblioteca li.ap-sb-em-uso{border-color:var(--purple,#7a2fe0);box-shadow:inset 0 0 0 1px var(--purple,#7a2fe0)}'
+'#apSonsBiblioteca .ap-sb-nome{flex:1;min-width:0;min-height:44px;padding:6px 8px;border:0;background:none;color:inherit;font:inherit;font-size:15px;text-align:left;cursor:pointer}'
+'#apSonsBiblioteca .ap-sb-nome span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#apSonsBiblioteca .ap-sb-nome small{display:block;font-size:12px;opacity:.7;margin-top:2px}'
+'#apSonsBiblioteca .ap-sb-ouvir,#apSonsBiblioteca .ap-sb-apagar{flex:none;width:44px;height:44px;border-radius:12px;border:1px solid var(--line,rgba(0,0,0,.12));background:none;color:inherit;font-size:16px;cursor:pointer}'
+'#apSonsBiblioteca .ap-sb-apagar{color:var(--red,#d2324f);font-size:20px;line-height:1}'
+'#apSonsBiblioteca .ap-sb-vazio{padding:18px 6px;text-align:center;opacity:.75}'
+'#apSonsBiblioteca .ap-sb-acoes{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}'
+'#apSonsBiblioteca .ap-sb-acoes button{min-height:48px;border-radius:14px;border:1px solid var(--line,rgba(0,0,0,.12));background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer}'
+'#apSonsBiblioteca .ap-sb-acoes .ap-sb-add{background:var(--purple,#7a2fe0);border-color:transparent;color:#fff}';
function folha(){var f=document.getElementById('apSonsBiblioteca');if(f)return f;
 var st=document.createElement('style');st.id='apSonsBibliotecaEstilo';st.textContent=CSS;document.head.appendChild(st);
 f=document.createElement('div');f.id='apSonsBiblioteca';f.hidden=true;f.setAttribute('role','dialog');f.setAttribute('aria-modal','true');
 f.innerHTML='<div class="ap-sb-folha"><h3></h3><p class="ap-sb-dica">Toque no nome para usar. ▶ ouve, ✕ apaga da lista.</p><ul></ul><div class="ap-sb-acoes"><button type="button" class="ap-sb-add">Adicionar áudios</button><button type="button" class="ap-sb-fechar">Fechar</button></div></div>';
 f.addEventListener('click',function(e){if(e.target===f)fechar()});f.querySelector('.ap-sb-fechar').onclick=fechar;document.body.appendChild(f);return f}
function fechar(){parar();var f=document.getElementById('apSonsBiblioteca');if(f)f.hidden=true}
function abrir(kind){var f=folha();f.dataset.kind=kind;f.querySelector('h3').textContent=AVISOS[kind].nome;f.querySelector('.ap-sb-add').onclick=function(){escolherVarios(kind)};f.hidden=false;return desenhar(kind)}
function desenhar(kind){var f=folha(),ul=f.querySelector('ul');return listar(kind).then(function(lista){var uso=emUso()[kind];ul.textContent='';
 if(!lista.length){var v=document.createElement('li');v.className='ap-sb-vazio';v.textContent='Nenhum som guardado ainda. Toque em "Adicionar áudios" e escolha vários de uma vez.';ul.appendChild(v);return}
 lista.forEach(function(item){var li=document.createElement('li');if(item.id===uso)li.className='ap-sb-em-uso';
  var nome=document.createElement('button');nome.type='button';nome.className='ap-sb-nome';var n=document.createElement('span');n.textContent=item.name;var s=document.createElement('small');s.textContent=item.id===uso?'Em uso':(Math.max(1,Math.round(item.size/1024))+' KB');nome.append(n,s);
  nome.onclick=function(){if(usar(kind,item)){aviso('Som em uso: '+item.name);desenhar(kind)}};
  var o=document.createElement('button');o.type='button';o.className='ap-sb-ouvir';o.textContent='▶';o.setAttribute('aria-pressed','false');o.setAttribute('aria-label','Ouvir '+item.name);o.onclick=function(){ouvir(item,o)};
  var x=document.createElement('button');x.type='button';x.className='ap-sb-apagar';x.textContent='✕';x.setAttribute('aria-label','Apagar '+item.name+' da lista');
  x.onclick=function(){parar();apagar(item.id).then(function(){if(emUso()[kind]===item.id)marcar(kind,null);aviso(item.name+' saiu da lista.');desenhar(kind)})};
  li.append(nome,o,x);ul.appendChild(li)})})}
// Os botões antigos passam a abrir a lista (quadradinho) e o seletor de vários arquivos (Escolher áudio).
function interceptar(e){var alvo=e.target&&e.target.closest&&e.target.closest('button');if(!alvo)return;
 for(var kind in AVISOS){var a=AVISOS[kind];
  if(alvo.matches(a.escolher)&&!alvo.matches(a.caixa)){e.preventDefault();e.stopImmediatePropagation();escolherVarios(kind);return}
  if(alvo.matches(a.caixa)){e.preventDefault();e.stopImmediatePropagation();listar(kind).then(function(k){return function(l){if(l.length)abrir(k);else escolherVarios(k)}}(kind));return}}}
window.addEventListener('click',interceptar,true);
window.APSonsBiblioteca=Object.freeze({abrir:abrir,adicionar:adicionar,listar:listar,usar:usar,fechar:fechar});
})();
