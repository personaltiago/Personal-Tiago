'use strict';
// Alta confiança bloqueia; candidatos heurísticos exigem revisão, sem imprimir valores.
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path');
const TEXT=/\.(?:html?|[cm]?js|jsx|tsx?|json|jsonl|ya?ml|sh|bash|md|txt|pem|key|env|java|kt|kts|gradle|xml|py|properties|toml|ini|cfg|conf|rules|tf|tfvars|sql)$/i;
const ENV=/(?:^|\/)\.env(?:\.|$)/i;
const BINARY_KEY=/\.(?:jks|keystore|p12|pfx)$/i;
const BACKUP=/(?:^|\/)(?:AgendaPersonal_Backup_[^/]*|alunos[-_.]backup[^/]*|backup[-_.][^/]*)\.(?:json|jsonl|zip|tar|gz|bak|sql|csv|xlsx?)$/i;
const BACKUP_SIMPLE=/(?:^|\/)backup\.(?:json|zip|tar|gz|bak|sql|csv|xlsx?)$/i;
const patterns=[
 ['chave privada PEM',/-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/g,'PRIVATE KEY-----'],
 ['token GitHub',/(?<![A-Za-z0-9_])gh[pousr]_[A-Za-z0-9]{36,255}(?![A-Za-z0-9_])/g,'gh'],
 ['token GitHub fine-grained',/(?<![A-Za-z0-9_])github_pat_[A-Za-z0-9_]{60,255}(?![A-Za-z0-9_])/g,'github_pat_'],
 ['token Slack',/(?<![A-Za-z0-9_])xox[baprs]-[A-Za-z0-9-]{20,180}(?![A-Za-z0-9-])/g,'xox'],
 ['identificador de acesso AWS',/(?<![A-Za-z0-9_])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9_])/g,'IA']
];
// Credenciais sem formato próprio são apenas candidatas: revisão humana, sem bloqueio automático.
const literal=/(?:^|[\s"'<>])(?:client[_-]?secret|api[_-]?secret|aws_secret_access_key|keystorePassword|storePassword|keyPassword|ANDROID_KEYSTORE_PASSWORD|ANDROID_KEY_PASSWORD|BACKUP_SENHA|admin[_-]?password|password|passwd|token|secret)["']?\s*[:=]\s*(?:"([^"\r\n]{8,512})"|'([^'\r\n]{8,512})'|([A-Za-z0-9!@#$%^&*_.+\/=-]{8,512})(?=\s*(?:$|[#;,\r\n])))/gim;
const xmlLiteral=/<(?:client[_-]?secret|api[_-]?secret|password|token|secret|storePassword|keyPassword)>\s*([^<\r\n]{8,512})\s*<\/(?:client[_-]?secret|api[_-]?secret|password|token|secret|storePassword|keyPassword)>/gi;
function candidato(v){
 v=v.trim();
 if(v.length<8||/^(?:process\.env|System\.getenv|project\.|properties\.|secrets\.|env\.|YOUR_|REPLACE_|CHANGE_ME|CHANGEME|EXAMPLE|PLACEHOLDER|DUMMY|SYNTHETIC|FICTICIO|TEST[_-]|FAKE[_-]|<|\$\{)/i.test(v))return false;
 if(/^(?:null|undefined|true|false|password|xxxxxxxx+|asterisk|[0-9]+)$/i.test(v))return false;
 return true;
}
function indices(text,pattern){
 pattern.lastIndex=0;
 const out=[];
 for(const m of text.matchAll(pattern))out.push(m.index);
 return out;
}
function findings(text){
 const out=[];
 for(const [name,re,guard] of patterns)if(text.includes(guard)&&indices(text,re).length)out.push(name);
 if(/"type"\s*:\s*"service_account"/.test(text)&&/"private_key"\s*:/.test(text))out.push('credencial service account');
 return out;
}
function nlines(s){let n=0,p=-1;while((p=s.indexOf('\n',p+1))>=0)n++;return n}
async function scan(root){
 const files=cp.execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,maxBuffer:64*1024*1024}).toString().split('\0').filter(Boolean);
 const problems=[],review=[];let checked=0,skipped=0;
 for(const file of new Set(files)){
  const full=path.join(root,file);let stat;
  try{stat=fs.lstatSync(full)}catch(e){if(e.code==='ENOENT')continue;throw e}
  if(!stat.isFile()){skipped++;continue}
  if(BINARY_KEY.test(file)||BACKUP.test(file)||BACKUP_SIMPLE.test(file)){
   problems.push({file,types:[BINARY_KEY.test(file)?'arquivo de chave/keystore':'arquivo de backup de dados'],lines:[null]});
   if(!TEXT.test(file)&&!ENV.test(file))continue;
  }
  if(!TEXT.test(file)&&!ENV.test(file)&&!/(?:^|\/)(?:Dockerfile|Makefile|gradle\.properties|local\.properties|\.npmrc|\.pypirc|\.netrc|\.gitconfig)$/i.test(file))continue;
  checked++;
  let carry='',offsetLine=1,saType=null,saKey=null;
  const found=new Map(),candidates=new Map();
  const mark=(map,name,line)=>{if(!map.has(name))map.set(name,line)};
  for await(const chunk of fs.createReadStream(full,{encoding:'utf8',highWaterMark:128*1024})){
   const value=carry+chunk;
   const lineAt=i=>offsetLine+nlines(value.slice(0,i));
   for(const [name,re,guard] of patterns){
    if(found.has(name)||!value.includes(guard))continue;
    const at=indices(value,re)[0];if(at!==undefined)mark(found,name,lineAt(at));
   }
   if(saType===null){const m=/"type"\s*:\s*"service_account"/.exec(value);if(m)saType=lineAt(m.index)}
   if(saKey===null){const m=/"private_key"\s*:/.exec(value);if(m)saKey=lineAt(m.index)}
   // Documentação e pacotes de conteúdo não são classificados por heurística de senha genérica.
   if(!/\.(?:md|txt|agenda\.json)$/i.test(file)&&!candidates.has('literal de credencial a revisar')){
    for(const re of [literal,xmlLiteral]){
     re.lastIndex=0;
     for(const m of value.matchAll(re)){
      // Em código, token = pageToken ou token = ++contador não são valores literais.
      // Valores sem aspas só são candidatos em formatos de configuração.
      if(m[3]&&!ENV.test(file)&&!/\.(?:env|properties|ya?ml|toml|ini|cfg|conf|tfvars)$/i.test(file)&&!/(?:^|\/)\.(?:npmrc|pypirc|netrc|gitconfig)$/.test(file))continue;
      if(candidato(m[1]||m[2]||m[3]||'')){mark(candidates,'literal de credencial a revisar',lineAt(m.index));break}
     }
    }
   }
   const remove=Math.max(0,value.length-4096);
   offsetLine+=nlines(value.slice(0,remove));carry=value.slice(remove);
  }
  if(saType!==null&&saKey!==null)mark(found,'credencial service account',saKey);
  const pack=map=>({file,types:[...map.keys()],lines:[...map.values()]});
  if(found.size)problems.push(pack(found));
  if(candidates.size)review.push(pack(candidates));
 }
 return {checked,skipped,problems,review};
}
function format(p){return p.types.map((t,i)=>JSON.stringify(p.file)+(p.lines[i]!==null?':'+p.lines[i]:'')+': '+t).join('\n')}
if(require.main===module)scan(path.resolve(__dirname,'..')).then(result=>{
 for(const p of result.problems)console.error(format(p));
 for(const p of result.review)console.warn('REVISAR: '+format(p));
 console.log(result.checked+' arquivos de texto verificados; '+result.problems.length+' achados de alta confiança; '+result.review.length+' candidatos para revisão. Valores nunca são exibidos.');
 if(result.skipped)console.log(result.skipped+' caminhos não regulares não lidos (ex.: links simbólicos).');
 process.exitCode=result.problems.length?1:0;
}).catch(()=>{console.error('Falha ao verificar arquivos.');process.exitCode=1;});
module.exports={findings,scan,format};
