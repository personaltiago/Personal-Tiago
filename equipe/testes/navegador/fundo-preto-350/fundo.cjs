'use strict';
// Teste do 1.12.350: fundo preto nas abas Medidas, Peso e Composição da Evolução do aluno, em vários temas.
// Uso: PWC=<playwright-core> CHROME=/usr/bin/google-chrome node fundo.cjs [pacote]
const {chromium}=require(process.env.PWC||'playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert');
const raiz=path.resolve(__dirname,'../../../..'),pk=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||path.join(raiz,'AgendaPersonal-1.12.350-Fundo-Preto-Para-Revisar.agenda.json')),'utf8'));
const html=pk.files['index.html'];
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const [cor,tab] of [['#2ecc71','composicao'],['#2ecc71','medidas'],['#ffd400','peso'],['#f52283','peso'],['#138cff','composicao']]){
const page=await br.newPage({viewport:{width:390,height:844}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>r.request().url()==='http://app.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());await page.goto('http://app.test/');
await page.evaluate(([cor,tab])=>{window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana'},area:{version:2,enabled:true,plans:[]}};dispatchEvent(new Event('ap-student-ready'));APstudentUI.repaint();
const mk=(d,w)=>({date:d,weight:w,fat:8.2,muscle:40,massType:'magra',neck:30,shoulder:120,chest:140,armLeft:40,armRight:42,waist:90,abdomen:90,hip:100,thighLeft:80,thighRight:80,calfLeft:40,calfRight:40,details:{protocol:7,bmi:29.96,folds:{triceps:7,subscapular:8,suprailiac:8,pectoral:8,midaxillary:9,abdominal:8,thigh:8}}});
APstudentStorage.setItem('agenda_demo_avaliacoes_Feminino',JSON.stringify([mk('07/12/2026',96)]));savePref('color',cor);assDemo=false;assSelected=0;openAssessments(tab)},[cor,tab]);
await page.waitForTimeout(2500);
// o fundo vem de uma imagem: a imagem já recolorida precisa ter o fundo (cantos e faixa inferior) preto e manter cartões coloridos
const r=await page.evaluate(()=>new Promise(res=>{const img=document.querySelector('.ap341-reference>img');const f=()=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);const px=(a,b)=>[...x.getImageData(Math.round((c.width-1)*a),Math.round((c.height-1)*b),1,1).data].slice(0,3);
 const claros=(()=>{const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])>150)n++;return n/(d.length/4)})();
 res({cantos:[px(.01,.99),px(.99,.99),px(.5,.99),px(.01,.6),px(.99,.6)],claros})};img.complete&&img.src.startsWith('data:image/png')?f():img.addEventListener('load',f,{once:true})}));
for(const p of r.cantos)assert.ok(Math.max(...p)<=20,`${cor} ${tab}: fundo não ficou preto: ${p}`);
assert.ok(r.claros>0.004,`${cor} ${tab}: cartões/textos sumiram (${r.claros})`);
assert.deepEqual(errs,[],errs.join('|'));await page.close()}
console.log('OK Evolução 350: fundo preto em Medidas, Peso e Composição nos temas verde, amarelo, rosa e azul; cartões e textos preservados; 0 erros');await br.close()})().catch(e=>{console.error(e.message);process.exit(1)});
