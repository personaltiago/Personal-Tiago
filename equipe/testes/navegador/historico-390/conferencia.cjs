'use strict';
// Da raiz, com Playwright. Somente contas fictícias e página local, sem rede.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {ARQUIVO, referencia, gerar} = require('../../../../tools/gerar-390.cjs');
const fs = require('node:fs');
const lib = require('../../../canonico/lib.cjs');
const arquivo = require('node:path').join(lib.RAIZ, ARQUIVO);
const json = fs.existsSync(arquivo) ? fs.readFileSync(arquivo,'utf8') : JSON.stringify(gerar(referencia()));
assert.equal(lib.sha256(json),'eb897904a8a26f04e75d8a910600beae9c9ec2cc36cc7f787f3d4e0ca5e6d84f');
const pacote=JSON.parse(json);
assert.ok(JSON.stringify(gerar(referencia()))===JSON.stringify(pacote),'geração divergente');
const extrair = p => p.files['index.html'].split('<script id="ap-release-center">')[1].split('</script>')[0];
const erros = [];
async function abrir(b,pacote){
  const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('**/*', r=>r.request().url()==='https://local.test/'?
    r.fulfill({body:'<!doctype html><body></body>',contentType:'text/html'}):r.abort());
  await p.goto('https://local.test/');
  await p.addScriptTag({content:extrair(pacote)});
  await p.evaluate(()=>{
    const hist='agenda_release_history_v1_';
    window.uid='a';
    window.APaccounts={isTeacher:()=>true,teacherUid:()=>window.uid};
    window.versao=390;
    window.valida=true;
    window.Android={getUpdateStatus:()=>JSON.stringify({
      installedVersion:'1.12.'+versao,installedSequence:versao+106,
      installedContentSha256:versao.toString(16).padStart(64,'0'),contentVerified:valida,
      manifest:{version:'1.12.'+versao,sequence:versao+106,notes:'Notas '+versao}
    })};
    window.instalar=n=>{window.versao=n;window.__agendaNativeReleaseSequence=n+106;APReleaseCenter.observe()};
    window.chave=hist+'a';
    window.ler=()=>JSON.parse(localStorage.getItem(chave)).map(r=>Number(r.version.split('.')[2]));
    window.registro=n=>({version:'1.12.'+n,sequence:n+106,notes:'Notas '+n,recordedAt:100000+n,contentSha256:n.toString(16).padStart(64,'0')});
    window.legado=JSON.stringify([389,388,382,381,380,...Array.from({length:95},(_,i)=>379-i)].map(registro));
    localStorage.setItem(chave,legado);
    localStorage.setItem(hist+'b',legado);
    localStorage.setItem('agendaPersonalTL_v1','{"students":[{"name":"Teste"}]}');
    window.__agendaNativeBootReady=true;
  });
  return p;
}
async function testar(b){
  const anterior=await abrir(b,referencia());
  assert.equal(await anterior.evaluate(()=>{instalar(389);return ler().length}),100);
  await anterior.close();
  const p=await abrir(b,pacote);
  const r=await p.evaluate(()=>{
    window.__agendaNativeBootReady=false;instalar(390);
    const boot=localStorage.getItem(chave)===legado;
    window.__agendaNativeBootReady=true;window.valida=false;instalar(390);
    const rejeitada=localStorage.getItem(chave)===legado;
    window.valida=true;window.__AP_STUDENT_CONTEXT=true;instalar(390);
    const aluno=localStorage.getItem(chave)===legado;
    window.__AP_STUDENT_CONTEXT=false;
    const salvar=Storage.prototype.setItem;
    let escritas=0;
    Storage.prototype.setItem=function(k,v){if(k===chave)escritas++;return salvar.call(this,k,v)};
    instalar(390);const migrado=ler();
    APReleaseCenter.openConference();instalar(390);instalar(390);
    const repetidas=escritas;
    const detalhes=[...document.querySelectorAll('#apReleaseHistory details')];
    const tela=[detalhes.length,detalhes[0].querySelector('summary').textContent,!!document.getElementById('apReleaseHistoryToggle')];
    detalhes[0].querySelector('summary').click();
    const abriu=detalhes[0].open;
    instalar(391);const proxima=ler();
    instalar(389);const volta=ler();
    const outraIntacta=localStorage.getItem('agenda_release_history_v1_b')===legado;
    const salvo=localStorage.getItem(chave);
    window.uid='b';window.dispatchEvent(new Event('ap-account-changed'));
    const outra=JSON.parse(localStorage.getItem('agenda_release_history_v1_b')).length;
    const isolada=localStorage.getItem(chave)===salvo;
    window.uid='a';Storage.prototype.setItem=salvar;
    localStorage.setItem(chave,legado);instalar(310);const antiga=ler();
    localStorage.setItem(chave,legado);instalar(389);const existente=ler();
    localStorage.setItem(chave,legado);
    Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError')};
    instalar(390);const falha=localStorage.getItem(chave)===legado;
    Storage.prototype.setItem=salvar;instalar(390);const recuperou=ler();
    localStorage.setItem(chave,'{');instalar(390);const invalido=localStorage.getItem(chave)==='{';
    localStorage.setItem(chave,legado);instalar(390);
    return {boot,rejeitada,aluno,migrado,repetidas,tela,abriu,proxima,volta,outraIntacta,outra,isolada,antiga,existente,falha,recuperou,invalido,agenda:localStorage.getItem('agendaPersonalTL_v1')};
  });
  assert.deepEqual(r,{
    boot:true,rejeitada:true,aluno:true,migrado:[390,389,388,382,381],repetidas:1,
    tela:[5,'Versão 1.12.390Em uso',false],abriu:true,proxima:[391,390,389,388,382],
    volta:[389,391,390,388,382],outraIntacta:true,outra:5,isolada:true,
    antiga:[310,389,388,382,381],existente:[389,388,382,381,380],falha:true,
    recuperou:[390,389,388,382,381],invalido:true,agenda:'{"students":[{"name":"Teste"}]}'
  });
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('agenda_release_history_v1_a')).map(x=>x.version)),
    [390,389,388,382,381].map(n=>'1.12.'+n));
  assert.deepEqual(erros,[]);
  console.log('Conferência aprovada • Chromium',b.version(),JSON.stringify(r));
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
 try{await testar(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
