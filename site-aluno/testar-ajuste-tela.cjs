'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {aplicarMargemSuperior,initialize,css,row,script,anchor}=require('./ajuste-tela.cjs');
const base=process.argv[2]||path.join(__dirname,'..','AgendaPersonal-1.12.364-Descanso-Som-Volta-Para-Revisar.agenda.json');
const raw=fs.readFileSync(base,'utf8'),pkg=JSON.parse(raw),html=pkg.files['index.html'],changed=aplicarMargemSuperior(html);
assert.equal(changed.replace(row,'').replace('<style id="ap-site-aluno-margem-css">'+css+'</style><script id="ap-site-aluno-margem">'+script+'</script>',''),html);
assert.equal(changed.split('id="apSiteSafeTopToggle"').length,2);assert.ok(changed.indexOf(row)>changed.indexOf('id="profileScreen"')&&changed.indexOf(row)<changed.indexOf(anchor));
assert.throws(()=>aplicarMargemSuperior(changed));assert.throws(()=>aplicarMargemSuperior(html.replace(anchor,'')));assert.equal(fs.readFileSync(base,'utf8'),raw);
function fixture(saved,deny=false){
 const attrs=new Map(),buttonAttrs=new Map();let click,stored=saved;
 const root={setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const button={setAttribute:(k,v)=>buttonAttrs.set(k,v),addEventListener:(k,v)=>{if(k==='click')click=v}};
 const status={textContent:''};
 const doc={documentElement:root,getElementById:id=>id==='apSiteSafeTopToggle'?button:id==='apSiteSafeTopStatus'?status:null};
 const storage={getItem:()=>{if(deny)throw Error();return stored},setItem:(k,v)=>{if(deny)throw Error();stored=v}};
 initialize(doc,storage);return {attrs,buttonAttrs,status,click:()=>click(),stored:()=>stored};
}
const d=fixture(null);assert.equal(d.attrs.has('data-ap-site-safe-top'),false);d.click();assert.equal(d.attrs.get('data-ap-site-safe-top'),'1');assert.equal(d.stored(),'1');assert.equal(d.buttonAttrs.get('aria-pressed'),'true');const reload=fixture(d.stored());assert.equal(reload.attrs.get('data-ap-site-safe-top'),'1');reload.click();assert.equal(reload.attrs.has('data-ap-site-safe-top'),false);assert.equal(reload.stored(),'0');const denied=fixture(null,true);denied.click();assert.equal(denied.attrs.get('data-ap-site-safe-top'),'1');assert.equal(fixture('true').attrs.has('data-ap-site-safe-top'),false);console.log('Ajuste de tela: verificações de inserção, reversão e preferência aprovadas. Teste visual em navegador/aparelho ainda necessário.');
