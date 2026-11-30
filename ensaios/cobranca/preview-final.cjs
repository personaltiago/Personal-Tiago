'use strict';
// Preview com o código REAL que vai pro pacote (gerado por tools/gerar-pagamento-pendente-1.12.323.cjs
// a partir da referência), não mais o ensaio do ChatGPT. Serve para conferir visualmente antes de assinar.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const { gerar } = require(path.join(root,'tools/gerar-pagamento-pendente-1.12.323.cjs'));
const pkg=gerar(path.join(root,'AgendaPersonal-1.12.322-Corrigir-Lista-Aprovacao-Para-Revisar.agenda.json'));
const html=pkg.files['index.html'];
const script=name=>{
 const m=html.match(new RegExp('<script id="'+name+'">([\\s\\S]*?)<\\/script>'));
 if(!m)throw Error('script não encontrado: '+name);
 return m[1];
};
const access=script('ap-student-access');
const PALETTES={rosa:'#f52283',verde:'#00d98d',preto:'#b6bec7',azul:'#138cff',roxo:'#8f35df'};
const paletteOptions=Object.entries(PALETTES).map(([k,v])=>`<option value="${v}">${k} (${v})</option>`).join('');

function makeChild(payment,color){
 const area=payment
  ?{enabled:false,paymentBlocked:true,billing:{enabled:true,pixKey:'+5569992913628',amountCents:12000,dueDate:'2026-11-10'}}
  :{enabled:false,paymentBlocked:false,billing:{enabled:false}};
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  +'<style>body{margin:0;background:#eef2f6;color:#1d344b;font:16px Arial,sans-serif}header{background:#15364e;color:#fff;padding:24px;font-weight:bold}main{padding:24px}article{background:#fff;border-radius:16px;padding:22px;margin-top:22px}</style></head>'
  +'<body><header>Agenda Personal</header><main><h2>Olá, Aluno Simulação!</h2><article><h3>Treino de hoje</h3><p>(conteúdo normal do app, atrás do bloqueio)</p></article></main>'
  +'<script>function prefs(){return{color:'+JSON.stringify(color)+'}}function hexRgb(h){h=h.replace("#","");return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(",")}'
  +'window.__AP_STUDENT_CONTEXT='+JSON.stringify({role:'student',storageId:'aluno-simulacao',area})+';'
  +'window.APaccounts={openUpdates(){},logout(){}};window.route=function(){};window.APstudentUI={reset(){}};'
  +'document.addEventListener("click",function(e){var a=e.target.closest("a[href]");if(a){e.preventDefault();parent.postMessage({kind:"wa",text:new URL(a.href).searchParams.get("text")||a.href},"*")}},true);'
  // O script real só renderiza quando recebe "ap-student-ready"/"ap-account-changed" (disparado pelo app de
  // verdade depois que os dados do aluno chegam); sem isso a tela de bloqueio nunca aparece, mesmo com o
  // contexto já definido acima — é o que faltava nesta preview antes.
  +'<\/script><script>'+access+'<\/script><script>window.dispatchEvent(new Event("ap-student-ready"));<\/script></body></html>';
}
const children={
 payAzul:makeChild(true,'#138cff'),paySemColor:makeChild(true,'#f52283'),
 generic:makeChild(false,'#138cff')
};
const enc=s=>JSON.stringify(s).replace(/</g,'\\u003c');
const html2=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conferência final · Pagamento pendente</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#20334a;font:16px Arial,sans-serif}header{padding:22px 26px;background:#fff;border-bottom:1px solid #dce3ec}h1{margin:0;font-size:22px}header p{margin:8px 0 0;font-size:13px;color:#5b6b7d}main{max-width:1000px;margin:auto;display:flex;flex-wrap:wrap;gap:22px;padding:22px;justify-content:center}figure{margin:0}figcaption{text-align:center;font-size:13px;font-weight:600;margin-bottom:8px;color:#30425a}select{display:block;margin:0 auto 8px;min-height:38px}iframe{width:340px;height:620px;border:1px solid #c8d3df;border-radius:20px;background:#fff}#log{max-width:1000px;margin:0 auto;padding:0 22px 22px;font-size:13px;color:#30425a;white-space:pre-wrap}</style></head>
<body><header><h1>Isto é o código real que vai no pacote — não é mais o ensaio</h1><p>Três telas: pagamento pendente (cor azul), pagamento pendente (cor rosa) e bloqueio genérico (outro motivo, sem Pix).</p></header>
<main>
<figure><figcaption>Pagamento pendente · cor azul</figcaption><iframe id="f1"></iframe></figure>
<figure><figcaption>Pagamento pendente · cor rosa</figcaption><iframe id="f2"></iframe></figure>
<figure><figcaption>Bloqueio genérico (sem Pix)</figcaption><iframe id="f3"></iframe></figure>
</main><div id="log"></div>
<script>
document.getElementById('f1').srcdoc=${enc(children.payAzul)};
document.getElementById('f2').srcdoc=${enc(children.paySemColor)};
document.getElementById('f3').srcdoc=${enc(children.generic)};
addEventListener('message',e=>{document.getElementById('log').textContent='Mensagem do WhatsApp que seria aberta:\\n'+e.data.text});
</script></body></html>`;
const destination=process.argv[2]||'/tmp/AgendaPersonal-Conferencia-Final.html';
fs.writeFileSync(destination,html2);
console.log(destination);
