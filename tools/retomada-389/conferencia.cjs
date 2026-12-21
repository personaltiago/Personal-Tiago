'use strict';
const trocar = require('./trocar.cjs');
module.exports = html => {
  html = trocar(html, '  const entries=history(owner),hash=current.installedContentSha256;', `  renderHistory(current);
 }
 function renderHistory(current){
  const all=history(owner),hash=current.installedContentSha256;
  const isActive=item=>item.contentSha256&&hash?item.contentSha256===hash:sameLabel(item,installedLabel(current));
  const toggle=el('apReleaseHistoryToggle');
  el('apReleaseHistoryControl').hidden=all.length<=5;
  const full=!el('apReleaseHistoryControl').hidden&&toggle.getAttribute('aria-expanded')==='true';
  toggle.setAttribute('aria-expanded',String(full));
  toggle.textContent=full?'Recolher histórico':'Ver histórico completo';
  const entries=full?all:all.slice(0,5);
  // Após uma restauração, a instalação ativa pode ser mais antiga que as cinco recentes.
  if(!full&&!el('apReleaseHistoryControl').hidden&&!entries.some(isActive)){
   const active=all.find(isActive);
   if(active)entries[4]=active;
  }`);
  html = trocar(html, 'const inUse=item.contentSha256&&hash?item.contentSha256===hash:sameLabel(item,installedLabel(current));',
    'const inUse=isActive(item);');
  html = trocar(html, '<div id="apReleaseHistory"></div>',
    '<div id="apReleaseHistoryControl" hidden><button id="apReleaseHistoryToggle" type="button" class="ap-release-back" aria-controls="apReleaseHistory" aria-expanded="false">Ver histórico completo</button></div><div id="apReleaseHistory"></div>');
  return trocar(html, 'createConference();hideMenu();closeDetail();owner=uid;', `createConference();hideMenu();closeDetail();owner=uid;
  const toggle=el('apReleaseHistoryToggle');
  toggle.setAttribute('aria-expanded','false');
  toggle.onclick=()=>{
   if(!allowed())return;
   toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
   renderHistory(status());
  };`);
};
