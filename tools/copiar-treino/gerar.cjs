'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const L=require('../../equipe/canonico/lib.cjs');
process.chdir(L.RAIZ);
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
// Montada sobre o 1.12.368 (a referência até 15/12/2026; desde então a referência é 368 + o complemento da ficha completa, que não
// toca nos blocos desta correção). A base fica fixa para o arquivo gerado continuar idêntico byte a byte.
const m=L.lerJson('equipe/canonico/manifesto.json');
const base368=m.pacotes.find(p=>p.tipo==='pacote-completo'&&p.versao==='1.12.368');
assert.equal(base368.sha256,'50cd137ed9657790bfdb9cea4b11aeb101819160c8fa7a17e3238298cbc3e30b');
const ref={id:'pacote-1-12-368-corrigir-inicializacao-da-area-do-aluno',impressao:'e2eede0224285d4515c3ea3a42dd1674d2462a2df58cf6402a77ea6d40c9ab80'};
const page='professor.html', bases=[base368,m.canonico].map(b=>{
 const bytes=fs.readFileSync(b.arquivo);
 assert.equal(L.sha256Bytes(bytes),b.sha256);
 return JSON.parse(bytes);
});
const js=read('painel-copiar.js').replace('/* MOTOR */',()=>read('copiar-ficha.cjs'));
assert(!/<\/script/i.test(js));
const changes=['ap-workout-export-model','ap-workout-export-css'].map((id,i)=>{
 const html=bases[0].files[page], b=L.blocos(html).get(id);
 assert.equal(b.vezes,1);
 assert.equal(L.blocos(bases[1].files[page]).get(id).hash,b.hash);
 const content=html.slice(b.inicio,b.fim)+'\n'+(i?read('painel.css'):";if(typeof document!=='undefined'){"+js+"\n}");
 return {page,id,before:b.hash,after:L.sha256(content),content};
});
const patch={format:'agenda-patch/2',appId:bases[0].appId,bridgeVersion:3,dataSchema:4,id:'professor-copiar-treino',area:'professor',module:'exercicios',version:'1.0.0',title:'Copiar treino entre alunos',notes:'Treinos → Copiar treino. Escolha a ficha e o destinatário. A nova ficha fica oculta para revisão, sem cargas, observações ou histórico da origem.',changes};
const name='AgendaPersonal-Copiar-Treino-Para-Revisar.agenda.json', bytes=JSON.stringify(patch);
if(process.argv[2]){
 assert.equal(fs.readFileSync(name,'utf8'),bytes);
 const dir=process.argv[2];fs.mkdirSync(dir,{recursive:true});
 const p=L.aplicarCorrecao(bases[0],patch);
 for(const f of L.PAGINAS)fs.writeFileSync(path.join(dir,f),p.files[f]);
}else{
 fs.writeFileSync(name,bytes);
 const auth={base:{referencia:ref.id,impressao:ref.impressao},pedido:'Implantar Copiar treino no professor conforme rascunho e telas enviados.',aprovado_por:'Solicitação de desenvolvimento. Mesclagem e assinatura pendentes.',alteracoes:changes.map(c=>({pagina:page,id:c.id,antes:c.before,depois:c.after,motivo:'Adicionar a cópia local de fichas sem cargas ao módulo de exercícios, mantendo a exportação existente.'})),remocoes:[],reversoes:[]};
 fs.writeFileSync('equipe/canonico/alteracoes-autorizadas/'+patch.id+'.json',JSON.stringify(auth,null,2)+'\n');
 console.log(L.sha256(bytes));
}
