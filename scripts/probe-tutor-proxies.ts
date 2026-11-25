/** Inspect capabilities without printing keys, account records or private prompts. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const main=process.argv[2],out=process.argv[3];if(!main||!out)throw Error('Supply full-app root and output directory.');
const parse=(text:string)=>Object.fromEntries([...text.matchAll(/^([A-Z_]+)=(.*)$/gm)].map(match=>[match[1],match[2].trim().replace(/^['"]|['"]$/g,'')]));
const config=parse(await readFile(resolve(main,'.env'),'utf8'));
const routes=[{name:'CLIProxyAPI',url:config.AI_BASE_URL,key:config.AI_API_KEY,model:config.AI_WHITEBOARD_LIVE_MODEL},
 {name:'OmniRoute',url:process.env.OMNIROUTE_BASE_URL!,key:process.env.OMNIROUTE_API_KEY!,model:process.env.OMNIROUTE_TUTOR_MODEL!}];
const rows=[];
for(const route of routes){
 const response=await fetch(route.url.replace(/\/$/,'')+'/models',{headers:{authorization:'Bearer '+route.key},signal:AbortSignal.timeout(15000)});
 const data=await response.json() as any,ids=(data.data??[]).map((item:any)=>String(item.id));
 rows.push({route:route.name,status:response.status,configuredModel:route.model,exactAlternateModels:routes.filter(other=>other.name!==route.name&&ids.includes(other.model)).map(other=>other.model),catalogueSize:ids.length,
  namespaceAlternateModels:routes.filter(other=>other.name!==route.name&&ids.includes(other.model.replace(/^antigravity\//,''))).map(other=>other.model.replace(/^antigravity\//,''))});
}
await mkdir(out,{recursive:true});await writeFile(resolve(out,'proxy-capabilities.json'),JSON.stringify({synthetic:true,rows},null,2));console.info(JSON.stringify(rows));
