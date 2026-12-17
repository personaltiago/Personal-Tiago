 // 1.12.376: treino com mais de 2 horas → "Você treinou mesmo 3h 01min?" antes de salvar. O aluno confirma ou informa o tempo certo.
 // O tempo do treino é sempre fim − início (no aparelho, na nuvem e na Evolução do professor); por isso a correção muda o início salvo.
 const LONGO_MS=2*60*60*1000;
 let tempoInformado=null,perguntando=null;
 function duracaoTexto(ms){const m=Math.max(0,Math.round(ms/60000)),h=Math.floor(m/60);return h?h+'h '+String(m%60).padStart(2,'0')+'min':m+' min'}
 function fecharPergunta(){node('apTreinoLongo')?.remove()}
 // Resolve com 'real' (o tempo marcado está certo), com os milissegundos informados ou null (voltar à finalização).
 function perguntarTempo(total){
  fecharPergunta();
  const max=Math.max(1,Math.floor(total/60000)),texto=duracaoTexto(total),box=document.createElement('div');
  box.id='apTreinoLongo';box.className='ap-cardio-confirm';box.style.zIndex='2147483647';
  const accent=getComputedStyle(node('exerciseScreen')||document.body).getPropertyValue('--ex-accent').trim()||'#f52283';
  box.innerHTML='<div class="ap-cardio-confirm-box" role="dialog" aria-modal="true" aria-labelledby="apTreinoLongoTitulo" style="--ex-card:#f8f8fc;--ex-accent:'+accent+';color:#18202c">'+
   '<h2 id="apTreinoLongoTitulo">Você treinou mesmo '+texto+'?</h2>'+
   '<p>O treino ficou aberto por mais de 2 horas. Se você terminou antes, informe o tempo certo: é ele que fica no seu histórico e vai para o seu professor.</p>'+
   '<button class="ap-cardio-confirm-main" type="button" data-resposta="sim">Sim, salvar '+texto+'</button>'+
   '<button type="button" data-resposta="corrigir">Corrigir o tempo</button>'+
   '<label class="ap-cardio-confirm-other" hidden><span>Quantos minutos você treinou?</span><input type="number" inputmode="numeric" min="1" max="'+max+'" step="1" placeholder="Ex.: 75"><em class="ap-treino-longo-previa" aria-live="polite"></em></label>'+
   '<button class="ap-cardio-confirm-main" type="button" data-resposta="salvar" hidden>Salvar este tempo</button>'+
   '<button class="ap-cardio-confirm-back" type="button" data-resposta="voltar">Voltar</button></div>';
  document.body.appendChild(box);
  const campo=box.querySelector('input'),previa=box.querySelector('.ap-treino-longo-previa');previa.style.cssText='font-style:normal;opacity:.75;min-height:1.2em';
  campo.addEventListener('input',()=>{campo.setCustomValidity?.('');const n=Number(campo.value);previa.textContent=Number.isInteger(n)&&n>=1&&n<=max?'= '+duracaoTexto(n*60000):''});
  return new Promise(resolve=>{
   const fim=valor=>{box.remove();resolve(valor)};
   box.addEventListener('click',event=>{
    const resposta=event.target.closest('[data-resposta]')?.dataset.resposta;if(!resposta)return;
    if(resposta==='sim')return fim('real');
    if(resposta==='voltar')return fim(null);
    if(resposta==='corrigir'){box.querySelector('[data-resposta="sim"]').classList.remove('ap-cardio-confirm-main');box.querySelector('.ap-cardio-confirm-other').hidden=false;box.querySelector('[data-resposta="salvar"]').hidden=false;event.target.closest('button').hidden=true;campo.focus();return}
    const n=Number(campo.value);
    if(!Number.isInteger(n)||n<1||n>max){campo.setCustomValidity?.('Informe de 1 a '+max+' minutos.');campo.reportValidity?.();if(!campo.reportValidity)toast('Informe de 1 a '+max+' minutos.');return}
    fim(n*60000);
   });
   box.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();fim(null)}else if(event.key==='Enter'&&event.target===campo){event.preventDefault();box.querySelector('[data-resposta="salvar"]').click()}});
   setTimeout(()=>box.querySelector('.ap-cardio-confirm-main')?.focus(),0);
  });
 }
