// Backup completo restaurado neste aparelho (Tiago, 17/12/2026: correção do defeito encontrado pelo teste do backup no emulador,
// firebase/security/test/backup-restauracao.test.cjs). A base da reunião (banco agenda-teacher-sync-{T}, repositório sync, chave
// base) é a da última sincronização, mais nova que o backup, e não entra no arquivo de backup. Reunir com ela tratava como apagado
// neste aparelho tudo o que foi feito depois do backup, e a sincronização apagava esses pagamentos, treinos e avaliações também da
// conta. Enquanto a restauração estiver pendente (o app pausa a sincronização até o professor tocar em Sincronizar), esta base é
// descartada: a próxima sincronização reúne como um aparelho novo (une os dois lados; campo diferente nos dois vira escolha do
// professor, "Nada foi apagado"). Não apaga nada da conta nem da agenda; não cria o banco se ele não existir.
!function(){"use strict";
 const T="R2EmnDVcvMWt7TjPxOP6DjW1VOn1",PENDENTE="agenda_backup_restored_pending_sync_v1_"+T,BANCO="agenda-teacher-sync-"+T;
 let pendente=!1;try{pendente=localStorage.getItem(PENDENTE)==="true"}catch(_){}
 if(!pendente||!globalThis.indexedDB)return;
 try{
  const q=indexedDB.open(BANCO);let novo=!1;
  q.onupgradeneeded=()=>{novo=!0;try{q.transaction.abort()}catch(_){}};
  q.onerror=e=>{try{e.preventDefault()}catch(_){}};
  q.onsuccess=()=>{const db=q.result;
   try{if(!novo&&db.objectStoreNames.contains("sync")){const tx=db.transaction("sync","readwrite");tx.objectStore("sync").delete("base");tx.oncomplete=tx.onabort=tx.onerror=()=>db.close();return}}catch(_){}
   db.close()};
 }catch(_){}
}();
