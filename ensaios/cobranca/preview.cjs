'use strict';
const fs=require('node:fs'),path=require('node:path'),{build}=require('./build.cjs');
const root=path.resolve(__dirname,'../..');
const base=JSON.parse(fs.readFileSync(path.join(root,'AgendaPersonal-1.12.320-Dobras-3-e-7-Compacta-Para-Revisar.agenda.json')));
const billing=base.files['index.html'].match(/<script id="ap-billing-model">([\s\S]*?)<\/script>/)[1];
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const child='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'
 +'body{margin:0;background:#eef2f6;color:#1d344b;font:16px Arial,sans-serif}header{background:#15364e;color:white;padding:24px;font-weight:bold}main{padding:24px}article{background:white;border-radius:16px;padding:22px;margin-top:22px}button{font:inherit}'+read('student.css')+'</style></head><body><header>Agenda Personal</header><main><h2>Olá, Aluno Simulação!</h2><p>Seus treinos e agendamentos.</p><article><h3>Treino de hoje</h3><p>Acesso disponível após a confirmação do professor.</p></article></main>'
 +'<script>'+billing+'\n'+read('model.js')+'</script>'
 +'<script>window.__AP_STUDENT_CONTEXT={role:"student",storageId:"aluno-simulacao",area:{enabled:true},financeAccess:null};window.APStudentAccess={};window.APaccounts={openUpdates(){},logout(){}};window.route=function(){};window.APstudentUI={reset(){}};window.setTrial=function(student,receiving){const a=APChargeModel.studentCharge({receiving},student);window.__AP_STUDENT_CONTEXT.financeAccess=a;window.__AP_STUDENT_CONTEXT.area={enabled:!a.blocked};APStudentAccess.refresh()};document.addEventListener("click",event=>{const a=event.target.closest("a[href]");if(a){event.preventDefault();parent.postMessage({kind:"trial-whatsapp",text:new URL(a.href).searchParams.get("text")},"*")}},true);</script>'
 +'<script>'+read('student.js')+'</script></body></html>';
const encoded=JSON.stringify(child).replace(/</g,'\\u003c');
const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ensaio de cobrança · Agenda Personal</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#20334a;font:16px Arial,sans-serif}header{padding:24px 28px;background:#fff;border-bottom:1px solid #dce3ec}h1{margin:0;font-size:24px;letter-spacing:-.5px}header p{margin:8px 0 0;font-size:14px;color:#5b6b7d}main{max-width:1120px;margin:auto;display:grid;grid-template-columns:minmax(300px,410px) minmax(300px,1fr);gap:32px;padding:26px}form{background:white;padding:24px;border:1px solid #dbe2eb;border-radius:18px;height:fit-content}label{display:grid;gap:7px;font-weight:600;font-size:14px;margin-bottom:16px}select,input,button{min-width:0;width:100%;font:inherit;max-width:100%;min-height:44px;border:1px solid #becbd7;border-radius:9px;padding:10px}button{cursor:pointer}form button{width:100%;background:#143b57;color:white;border-color:#143b57;font-weight:600}small{display:block;color:#5c6c7c;font-size:13px;line-height:1.5;margin-bottom:18px}iframe{min-width:0;width:393px;max-width:100%;height:852px;border:1px solid #c8d3df;border-radius:22px;background:#fff;justify-self:center;box-shadow:0 14px 35px #142e4c14}#message{white-space:pre-wrap;background:#eaf2fb;border-radius:10px;padding:14px;font-size:14px;line-height:1.5}#message:empty{display:none}#trialStatus{font-size:14px;line-height:1.5}@media(max-width:760px){header{padding:20px}main{grid-template-columns:minmax(0,1fr);padding:16px;gap:20px}form{padding:20px}iframe{height:830px}h1{font-size:22px}}</style></head><body><header><h1>Cobrança de mensalidade</h1><p>Ensaio com dados fictícios. Os controles abaixo simulam o financeiro do professor.</p></header><main>
<form id="controls"><label>Situação do aluno<select id="scenario"><option value="late">Vencida e arquivado por inadimplência</option><option value="current">Mensalidade em dia</option><option value="unarchived">Vencida, aluno ainda ativo</option><option value="manual">Arquivado por outro motivo</option><option value="today">Arquivado, vencimento hoje</option></select></label>
<label>Aluno<input id="student" value="Aluno Simulação" maxlength="120"></label><label>Mensalidade no financeiro (R$)<input id="amount" value="120,00" inputmode="decimal"></label>
<label>Tipo de chave Pix<select id="pixType"><option value="celular">Celular</option><option value="email">E-mail</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="aleatoria">Aleatória</option></select></label><label>Chave Pix<input id="pix" value="+5569999990000" maxlength="140"></label>
<label>Beneficiário<input id="beneficiary" value="Professor Simulação" maxlength="120"></label><label>WhatsApp com DDD<input id="whatsapp" value="5569999990000" maxlength="25"></label>
<small>A chave e o telefone são fictícios. O botão do WhatsApp mostra a mensagem neste ensaio.</small>
<button type="button" id="confirm">Confirmar pagamento (ensaio)</button><p id="trialStatus" role="status"></p><div id="message" role="status"></div></form><iframe id="phone" title="Tela do aluno"></iframe></main>
<script>
const frame=document.getElementById('phone'),el=id=>document.getElementById(id);
frame.srcdoc=${encoded};
function update(){
 if(!frame.contentWindow.setTrial)return;
 const kind=el('scenario').value,today=frame.contentWindow.APChargeModel.day();
 const student={id:'aluno-simulacao',name:el('student').value,monthlyValue:el('amount').value,financeEnabled:true,archived:!['current','unarchived'].includes(kind),archiveReason:kind==='manual'?'manual':'payment-overdue',dueDate:kind==='current'?'2099-12-31':kind==='today'?today:'2026-01-10'};
 const receiving={type:el('pixType').value,key:el('pix').value,beneficiary:el('beneficiary').value,whatsapp:el('whatsapp').value.replace(/\\D/g,'')};
 frame.contentWindow.setTrial(student,receiving);
 el('trialStatus').textContent=kind==='late'?'Mensalidade vencida e arquivamento por inadimplência. A tela de cobrança está ativa.':kind==='manual'?'Arquivamento por outro motivo. Aparece a suspensão de acesso.':'Tela de cobrança oculta.';
}
frame.onload=update;
el('controls').oninput=()=>{el('message').textContent='';update()};
el('confirm').onclick=()=>{el('scenario').value='current';el('message').textContent='';update();el('trialStatus').textContent='Pagamento confirmado pelo professor. Aluno reativado e próximo vencimento atualizado (simulação).'};
addEventListener('message',event=>{if(event.source===frame.contentWindow&&event.data?.kind==='trial-whatsapp')el('message').textContent=event.data.text});
</script></body></html>`;
const destination=process.argv[2]||'/tmp/AgendaPersonal-Ensaio-Cobranca.html';
fs.writeFileSync(destination,html);console.log(destination);
