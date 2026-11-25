import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const args=process.argv.slice(2),out=args[args.indexOf('--out')+1];
if(!args.includes('--out')||!out||!/^[-a-z0-9_./]+$/i.test(out)||out.includes('..'))throw new Error('Use a new relative output directory');
await mkdir(out,{recursive:false});
const flags=['off','KIRO_PROMPT','KIRO_ALLOW_CONTINUE','KIRO_LESSON_PLAN','KIRO_RESPONSE_ADAPTATION','KIRO_ADAPTIVE_SILENCE','KIRO_PRESENTATION','KIRO_LANGUAGE_GUARD','KIRO_CONTEXT_AUDIT','KIRO_CONTEXT_SCOPE','all'];
const results=[];
for(const flag of flags)for(const kind of ['check','audit']){
 const dir=out+'/'+flag.toLowerCase()+'-'+kind;
 await new Promise(resolve=>{const child=spawn(process.execPath,['scripts/kiro-command.mjs','--kind',kind,'--out',dir,...(flag==='off'?[]:['--flag',flag])],{windowsHide:true,stdio:'inherit'});child.on('exit',resolve);});
 try{results.push({flag,kind,...JSON.parse(await readFile(dir+'/command.json','utf8'))});}catch{results.push({flag,kind,error:'Command did not write a completion record'});}
 await writeFile(out+'/summary.json',JSON.stringify(results,null,2));
}
