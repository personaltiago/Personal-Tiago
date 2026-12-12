'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{findings,scan,format}=require('../../../tools/verificar-segredos.cjs');
test('scanner detecta exemplos sintéticos e não confunde API key pública Firebase',()=>{
 assert.deepEqual(findings("'"+'gh'+'p_'+'a'.repeat(36)+"'"),['token GitHub']);
 assert.deepEqual(findings('-----BEGIN '+'PRIVATE KEY-----'),['chave privada PEM']);
 assert.deepEqual(findings(JSON.stringify({type:'service_account',private_key:'synthetic'})),['credencial service account']);
 assert.deepEqual(findings("apiKey: 'AIza"+'x'.repeat(35)+"'"),[]);
});

const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'agenda-scan-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>cp.execFileSync('git',args,{cwd:root,stdio:'pipe'});
 git('init','-q');
 const write=(name,value)=>{const p=path.join(root,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,value)};
 return {root,git,write};
}
const token='gh'+'p_'+'S'.repeat(36);
test('novas extensões e formatos sem aspas; linhas corretas e nenhum valor no log',async t=>{
 const {root,write}=fixture(t);
 const ext=['java','kt','gradle','kts','xml','py','properties','env','json','js','cjs','html','yml','yaml','sh'];
 for(const e of ext)write('f.'+e,'linha 1\n'+token+'\n');
 const r=await scan(root);
 assert.equal(r.checked,ext.length);
 assert.equal(r.problems.length,ext.length);
 for(const p of r.problems){assert.equal(p.lines[0],2);assert.ok(!format(p).includes(token))}
});
test('arquivo grande: token atravessa bloco e service account distante',async t=>{
 const {root,write}=fixture(t);
 write('grande.py','\n'+' '.repeat(131060)+token+'\n');
 write('conta.json',JSON.stringify({type:'service_'+'account',padding:'x'.repeat(150000),private_key:'synthetic'},null,2));
 const r=await scan(root);
 assert.equal(r.problems.length,2);
 assert.equal(r.problems.find(p=>p.file==='grande.py').lines[0],2);
 assert.ok(r.problems.find(p=>p.file==='conta.json').types.includes('credencial service account'));
});
test('ignorado não rastreado excluído; ignorado já versionado continua coberto',async t=>{
 const {root,write,git}=fixture(t);
 write('tracked.java',token);git('add','tracked.java');
 write('.gitignore','tracked.java\nignored.py\n');
 write('ignored.py',token);write('normal.kt','val a=1');
 const r=await scan(root);
 assert.deepEqual(r.problems.map(p=>p.file),['tracked.java']);
});
test('Firebase público e XML legítimo sem bloqueio; arquivos de backup e keystore bloqueados',async t=>{
 const {root,write}=fixture(t);
 write('firebase.json',JSON.stringify({apiKey:'AIza'+'x'.repeat(35),projectId:'fake-project'}));
 write('res/xml/backup_rules.xml','<full-backup-content/>');
 write('alunos-backup.json','{}');write('backup.zip','fictício');write('debug.jks','fictício');
 const r=await scan(root);
 assert.deepEqual(r.problems.map(p=>p.file).sort(),['alunos-backup.json','backup.zip','debug.jks']);
});
test('candidato genérico não é bloqueio automático e valor não é exibido',async t=>{
 const {root,write}=fixture(t);
 const value='Ab'+'9!'.repeat(8);
 write('config.gradle','storePassword = "'+value+'"\n');
 write('config.xml','<password>'+value+'</password>');
 write('.env','BACKUP_SENHA='+value+'\n');
 write('exemplo.py','password = "YOUR_PASSWORD"\n');
 const r=await scan(root);
 assert.equal(r.problems.length,0);
 assert.equal(r.review.length,3);
 assert.ok(r.review.every(p=>!format(p).includes(value)));
});
test('links simbólicos não são seguidos',async t=>{
 const {root,write}=fixture(t);
 write('outside.txt',token);
 fs.symlinkSync(path.join(root,'outside.txt'),path.join(root,'link.java'));
 const r=await scan(root);
 assert.equal(r.skipped,1);
 assert.ok(!r.problems.some(p=>p.file==='link.java'));
});

test('variáveis comuns de código não são confundidas com literais',async t=>{
 const {root,write}=fixture(t);
 write('Native.java','final int token=++generation;\nfinal String token=pageToken;\ntoken = requested;\n');
 write('site.js','const token=++ticket;\n');
 const r=await scan(root);
 assert.equal(r.problems.length,0);
 assert.equal(r.review.length,0);
});
