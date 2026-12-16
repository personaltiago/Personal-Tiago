;(function(){
 'use strict';
 // 1.12.380 (Tiago, 16/12/2026, print da foto no Perfil do aluno): sobrava uma faixa em volta da foto (branca no tema claro).
 // Causa: o quadro é um <button> e fica com o padding padrão do navegador (1px 6px), então a foto ocupava 70x80 dentro de 84x84.
 // Correção: sem padding e a foto cobrindo o quadro inteiro (as iniciais, sem foto, continuam no centro).
 if(document.getElementById('ap-student-photo-fit-css'))return;
 const css=document.createElement('style');css.id='ap-student-photo-fit-css';
 css.textContent='#profileAvatarButton.student-profile-avatar{padding:0}'+
  '#profileAvatarButton.student-profile-avatar>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}';
 document.head.appendChild(css);
})();
