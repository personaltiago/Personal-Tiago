;(function(){
 'use strict';
 // 1.12.379 (Tiago, 17/12/2026): no Perfil do aluno, tocar na foto do aluno que tem conta no aplicativo só AMPLIA a foto num
 // quadrado; o professor não troca nem remove. A foto vem do app do aluno (APapplyStudentPhotos, acima). Aluno sem conta
 // vinculada continua como antes (o professor põe a foto), senão ele ficaria sem nenhuma forma de ter foto.
 if(window.APStudentPhotoView)return;
 const button=document.getElementById('profileAvatarButton');if(!button)return;
 const linked=s=>/^[A-Za-z0-9_-]{1,128}$/.test(s?.firebaseUid||'');
 const css=document.createElement('style');css.id='ap-student-photo-view-css';
 css.textContent='#apStudentPhotoView.dialog.open{align-items:center!important;justify-content:center;padding:24px!important;background:rgba(0,0,0,.72)}'+
  '#apStudentPhotoView figure{position:relative;margin:0;width:min(84vw,380px);border-radius:22px;overflow:hidden;background:#000;box-shadow:0 22px 60px rgba(0,0,0,.5)}'+
  '#apStudentPhotoView img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover}'+
  '#apStudentPhotoView figcaption{padding:12px 16px 14px;font-size:calc((.86rem) * var(--ap-ts,1));font-weight:700;line-height:1.35;color:#fff;background:rgba(14,10,18,.92);overflow-wrap:anywhere}'+
  '#apStudentPhotoView .ap-photo-view-close{position:absolute;top:10px;right:10px;width:38px;height:38px;border:0;border-radius:12px;background:rgba(10,8,12,.62);color:#fff;font-size:1.35rem;line-height:1;display:grid;place-items:center}'+
  '#profileAvatarButton.ap-photo-view-only .camera-badge{display:none}';
 document.head.appendChild(css);
 const view=document.createElement('div');
 view.id='apStudentPhotoView';view.className='dialog';view.setAttribute('role','dialog');view.setAttribute('aria-modal','true');view.setAttribute('aria-label','Foto do aluno');
 view.innerHTML='<figure><img alt=""><button type="button" class="ap-photo-view-close" data-close="apStudentPhotoView" aria-label="Fechar">×</button><figcaption></figcaption></figure>';
 document.body.appendChild(view);
 const aberta=()=>view.classList.contains('open');
 function fechar(){if(aberta())closeDialog('apStudentPhotoView')}
 function abrir(s){
  view.querySelector('img').src=s.photoDataUrl;view.querySelector('img').alt='Foto de '+(s.name||'aluno');
  view.querySelector('figcaption').textContent=s.name||'Aluno';
  openDialog('apStudentPhotoView');view.querySelector('.ap-photo-view-close').focus({preventScroll:true});
 }
 view.addEventListener('click',event=>{if(event.target===view||event.target.closest('.ap-photo-view-close'))fechar()});
 function marcar(){
  const s=currentProfileStudent(),so=linked(s);
  button.classList.toggle('ap-photo-view-only',so);
  button.setAttribute('aria-label',so?(s.photoDataUrl?'Ver foto do aluno':'O aluno ainda não colocou foto no aplicativo'):'Alterar foto do aluno');
 }
 const opcoes=openStudentPhotoOptions;
 openStudentPhotoOptions=function(){
  const s=currentProfileStudent();if(!s)return;
  if(!linked(s))return opcoes.apply(this,arguments);
  if(s.photoDataUrl)return abrir(s);
  toast('A foto aparece aqui quando o aluno colocar no aplicativo dele.');
 };
 const desenhar=renderStudentProfile;
 renderStudentProfile=function(){const result=desenhar.apply(this,arguments);try{marcar()}catch(_){}return result};
 window.APStudentPhotoView=Object.freeze({aberta,fechar});
})();
