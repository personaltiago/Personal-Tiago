import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function paymentWorker(source){
 const condition=" if(f?.perfil?.stringValue!=='aluno'||f?.professorId?.stringValue!==TEACHER||f?.ativo?.booleanValue!==true)throw new ApiError(403,'Seu cadastro precisa estar aprovado por este professor.');";
 if(source.includes('f?.agendaAccess?.mapValue?.fields?.blocked')||source.split(condition).length!==2)throw Error('A verificação de vínculo mudou. Revise a suspensão de acesso antes de compilar.');
 return source.replace(condition,condition+"\n if(f?.agendaAccess?.mapValue?.fields?.blocked?.booleanValue===true)throw new ApiError(403,'Seu acesso está suspenso. Consulte a cobrança no aplicativo ou fale com seu professor.');");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2);
 if(!input||!output||input===output)throw Error('Informe a fonte e um destino diferente.');
 writeFileSync(output,paymentWorker(readFileSync(input,'utf8')));
}
