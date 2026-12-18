// 1.12.387. Trava da sincronização com Web Locks (Tiago, 17/12/2026). Antes só havia o lease no IndexedDB (3 min): se o aplicativo
// fechava no meio da sincronização, ninguém o soltava e a próxima janela esperava até 3 min. Agora, onde o navegador tem
// navigator.locks, a janela que sincroniza segura uma trava exclusiva do navegador, que ele solta sozinho quando a janela fecha.
// - Trava ocupada = outra janela viva está sincronizando: não entra (nenhuma sincronização ativa é interrompida).
// - Trava livre e lease de outra janela marcado wl:true = essa janela morreu segurando o lease: assume na hora.
// - Lease sem wl (versão anterior, que não usa a trava do navegador): respeitado como sempre, até vencer.
// - Sem navigator.locks (ou se o pedido falhar): só o lease, exatamente como no 1.12.382.
let apTravaSoltar=null;
function apTravaNativa(){try{if(!globalThis.navigator?.locks?.request)return Promise.resolve(null);return new Promise(a=>{navigator.locks.request("agenda-teacher-sync-"+t,{ifAvailable:!0},e=>e?new Promise(o=>{apTravaSoltar=o,a(!0)}):void a(!1)).catch(()=>a(null))})}catch(e){return Promise.resolve(null)}}
function apTravaLiberar(){const e=apTravaSoltar;apTravaSoltar=null;if(e)try{e()}catch(e){}}
function apLease(e,w){return new Promise((a,t)=>{let o=!1;const n=s.transaction("sync","readwrite"),r=n.objectStore("sync"),i=r.get("lease");i.onsuccess=()=>{e?(!i.result||i.result.until<Date.now()||i.result.holder===b||w&&!0===i.result.wl)&&(r.put(w?{holder:b,until:Date.now()+18e4,wl:!0}:{holder:b,until:Date.now()+18e4},"lease"),o=!0):i.result?.holder===b&&r.delete("lease")},n.oncomplete=()=>a(o),n.onerror=n.onabort=()=>t(Error("Outra janela está sincronizando."))})}
async function N(e){if(e){const w=await apTravaNativa();if(!1===w)return!1;let o=!1;try{return o=await apLease(!0,!0===w)}finally{o||apTravaLiberar()}}try{return await apLease(!1)}finally{apTravaLiberar()}}
