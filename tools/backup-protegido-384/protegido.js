
// Backup completo protegido por senha (Tiago, 17/12/2026: "proteção dos backups com criptografia AES-256-GCM, derivação segura de
// chave por senha, verificação autenticada de integridade e compatibilidade com os backups antigos").
// Novo arquivo (format 2): o backup de sempre (format 1, com o SHA-256) é comprimido (gzip, quando o aparelho tem) e cifrado com
// AES-256-GCM; a chave vem da senha por PBKDF2-HMAC-SHA-256 (600.000 iterações, sal aleatório de 16 bytes); IV aleatório de 12
// bytes; o cabeçalho (conta, data, parâmetros) entra como dado autenticado, então mudar qualquer byte do arquivo ou usar a senha
// errada é recusado antes de abrir o conteúdo. Sem a senha ninguém lê nomes, telefones, fotos, avaliações nem o financeiro.
// Backups antigos (format 1, sem senha) continuam aceitos, com confirmação: não dá para confirmar a origem deles.
// Só envolve APFullBackupCore.create/prepare; capture, restore, recover e o formato interno não mudam.
(function(global){
 'use strict';
 const core=global.APFullBackupCore;
 if(!core||core.protegido||!global.crypto?.subtle)return;
 const APP='com.tiagolima.agendapersonal.backup',MAX=50*1024*1024,ITER=600000,MIN_ITER=100000,MAX_ITER=5000000,MIN_SENHA=8,MAX_SENHA=256;
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const b64=core.bytes64;
 function de64(s,bytes){
  if(typeof s!=='string'||s.length>MAX*1.4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Backup protegido inválido.');
  const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  if(bytes!==undefined&&b.length!==bytes)throw Error('Backup protegido inválido.');
  return b;
 }
 // Dado autenticado: tudo menos o texto cifrado, numa ordem fixa.
 const cabecalho=f=>enc.encode(JSON.stringify([f.format,f.appId,f.owner,f.createdAt,f.kdf.name,f.kdf.hash,f.kdf.iterations,f.kdf.salt,f.cipher.name,f.cipher.iv,f.cipher.tagLength,f.compression]));
 async function chave(senha,salt,iteracoes){
  const base=await crypto.subtle.importKey('raw',enc.encode(senha.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iteracoes},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 // gzip/gunzip com limite: um arquivo que "explode" ao descomprimir para de ser lido ao passar de 50 MB.
 async function fluxo(bytes,Tipo,limite){
  const leitor=new Blob([bytes]).stream().pipeThrough(new Tipo('gzip')).getReader(),partes=[];let total=0;
  for(;;){const {done,value}=await leitor.read();if(done)break;total+=value.length;if(total>limite){try{await leitor.cancel()}catch(_){}throw Error('O conteúdo do backup passa de 50 MB.')}partes.push(value)}
  const saida=new Uint8Array(total);let i=0;for(const p of partes){saida.set(p,i);i+=p.length}return saida;
 }
 async function proteger(arquivo,senha){
  const compressao=typeof CompressionStream==='function'?'gzip':'none';
  let dados=enc.encode(JSON.stringify(arquivo));
  if(compressao==='gzip')dados=await fluxo(dados,CompressionStream,MAX*2);
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const f={format:2,appId:APP,owner:arquivo.owner,createdAt:arquivo.createdAt,kdf:{name:'PBKDF2',hash:'SHA-256',iterations:ITER,salt:b64(salt)},cipher:{name:'AES-GCM',iv:b64(iv),tagLength:128},compression:compressao};
  const cifrado=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:cabecalho(f),tagLength:128},await chave(senha,salt,ITER),dados);
  return {...f,ciphertext:b64(new Uint8Array(cifrado))};
 }
 const chaves=(o,lista)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===[...lista].sort().join();
 function conferirCabecalho(f,owner){
  if(!chaves(f,['format','appId','owner','createdAt','kdf','cipher','compression','ciphertext'])||f.format!==2||f.appId!==APP||!chaves(f.kdf,['name','hash','iterations','salt'])||!chaves(f.cipher,['name','iv','tagLength'])
   ||f.kdf.name!=='PBKDF2'||f.kdf.hash!=='SHA-256'||!Number.isInteger(f.kdf.iterations)||f.kdf.iterations<MIN_ITER||f.kdf.iterations>MAX_ITER
   ||f.cipher.name!=='AES-GCM'||f.cipher.tagLength!==128||!['gzip','none'].includes(f.compression)||typeof f.createdAt!=='string'||f.createdAt.length>40||typeof f.ciphertext!=='string')
   throw Error('Backup protegido inválido ou de uma versão mais nova do aplicativo.');
  if(f.owner!==owner)throw Error('Backup inválido, alterado ou de outra conta.');
  de64(f.kdf.salt,16);de64(f.cipher.iv,12);
 }
 async function abrir(f,senha){
  let dados;
  try{dados=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:de64(f.cipher.iv,12),additionalData:cabecalho(f),tagLength:128},await chave(senha,de64(f.kdf.salt,16),f.kdf.iterations),de64(f.ciphertext)))}
  catch(_){throw Object.assign(Error('Senha incorreta ou arquivo alterado. Nada foi restaurado.'),{senhaErrada:true})}
  if(f.compression==='gzip'){if(typeof DecompressionStream!=='function')throw Error('Este aparelho não consegue abrir backups protegidos. Atualize o aplicativo WebView do Android.');dados=await fluxo(dados,DecompressionStream,MAX+10000)}
  if(dados.length>MAX+10000)throw Error('Arquivo maior que 50 MB.');
  const texto=dec.decode(dados),interno=JSON.parse(texto);
  // O backup de dentro precisa ser o mesmo que o cabeçalho autenticado descreve.
  if(interno?.format!==1||interno.appId!==APP||interno.owner!==f.owner||interno.createdAt!==f.createdAt)throw Error('Backup protegido inválido.');
  return texto;
 }

 // Janela da senha. modo 'criar' (senha + confirmação) ou 'abrir'. Resolve com a senha, ou null se cancelar.
 const janela=document.createElement('dialog');janela.id='apBackupSenha';janela.className='ap-full-backup';janela.setAttribute('aria-labelledby','apBackupSenhaTitulo');
 janela.innerHTML='<form method="dialog" novalidate><h2 id="apBackupSenhaTitulo"></h2><p data-texto></p><label><span data-rotulo></span><input type="password" data-senha maxlength="256" autocomplete="new-password"></label><label data-linha-confirma>Repita a senha<input type="password" data-confirma maxlength="256" autocomplete="new-password"></label><p data-erro role="alert"></p><button type="submit" data-ok></button><button type="button" data-cancelar>Cancelar</button></form>';
 document.body.append(janela);
 const q=s=>janela.querySelector(s);let fila=Promise.resolve();
 function pedirSenha(modo,erro=''){
  const tarefa=fila.then(()=>new Promise(resolve=>{
   const criar=modo==='criar';
   q('#apBackupSenhaTitulo').textContent=criar?'Proteger o backup com senha':'Backup protegido';
   q('[data-texto]').textContent=criar?'Crie uma senha de pelo menos 8 caracteres. Sem ela não é possível restaurar este backup, e o app não consegue recuperá-la. Guarde-a fora deste celular, longe do arquivo.':'Digite a senha usada ao criar este backup.';
   q('[data-rotulo]').textContent=criar?'Senha do backup':'Senha';
   q('[data-senha]').autocomplete=criar?'new-password':'current-password';
   q('[data-linha-confirma]').hidden=!criar;q('[data-ok]').textContent=criar?'Proteger e salvar':'Abrir backup';
   q('[data-senha]').value='';q('[data-confirma]').value='';q('[data-erro]').textContent=erro;
   const fim=v=>{q('[data-senha]').value='';q('[data-confirma]').value='';janela.onsubmit=null;q('[data-cancelar]').onclick=null;janela.oncancel=null;if(janela.open)janela.close();resolve(v)};
   janela.onsubmit=e=>{e.preventDefault();const s=q('[data-senha]').value;
    if(criar&&s.length<MIN_SENHA)return void(q('[data-erro]').textContent='Use pelo menos 8 caracteres.');
    if(!s||s.length>MAX_SENHA)return void(q('[data-erro]').textContent='Digite a senha.');
    if(criar&&s!==q('[data-confirma]').value)return void(q('[data-erro]').textContent='As duas senhas não são iguais.');
    fim(s)};
   q('[data-cancelar]').onclick=()=>fim(null);janela.oncancel=e=>{e.preventDefault();fim(null)};
   janela.showModal();q('[data-senha]').focus();
  }));
  fila=tarefa.catch(()=>{});return tarefa;
 }

 async function create(owner){
  const arquivo=await core.create(owner);
  const senha=await pedirSenha('criar');
  if(senha===null)throw Error('Backup cancelado. Nenhum arquivo foi salvo.');
  const protegido=await proteger(arquivo,senha);
  if(enc.encode(JSON.stringify(protegido)).length>MAX)throw Error('O backup protegido excede 50 MB. Nenhum anexo foi omitido.');
  return protegido;
 }
 async function prepare(texto,owner){
  let f=null;try{f=JSON.parse(texto)}catch(_){}
  if(f?.format!==2){
   // Formato antigo (sem senha): continua aceito, mas a origem não pode ser confirmada.
   const r=await core.prepare(texto,owner);
   if(!confirm('Este backup é do formato antigo, sem senha: não é possível confirmar que ele não foi alterado. Restaure só um arquivo que você mesmo criou. Continuar?'))throw Error('Restauração cancelada. Os dados atuais foram mantidos.');
   return {...r,protegido:false};
  }
  conferirCabecalho(f,owner);
  let erro='';
  for(;;){
   const senha=await pedirSenha('abrir',erro);
   if(senha===null)throw Error('Restauração cancelada. Os dados atuais foram mantidos.');
   try{return {...await core.prepare(await abrir(f,senha),owner),protegido:true}}
   catch(e){if(!e.senhaErrada)throw e;erro=e.message}
  }
 }
 global.APFullBackupCore=Object.freeze({...core,create,prepare,protegido:true});
 // Aviso na janela do backup.
 const aviso=document.querySelector('#apFullBackup > p');
 if(aviso){const p=document.createElement('p');p.dataset.protecao='';p.textContent='Os novos backups são protegidos por senha (AES-256). Sem a senha não é possível restaurar; o app não a guarda.';aviso.after(p)}
})(globalThis);
