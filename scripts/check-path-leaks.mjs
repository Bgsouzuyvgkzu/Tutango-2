import {readdir,readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
// Match real user-directory syntax, including JSON-escaped Windows paths.
// Ordinary prose such as "desktop layout" is not a private machine path.
const patterns=[/[a-z]:(?:\\+|\/)Users(?:\\+|\/)[a-z0-9._ -]+(?:\\+|\/)/i,/\/home\/[a-z0-9._-]+\//i,/(?:\\+|\/)(?:OneDrive|Desktop)(?:\\+|\/)/i];
const leaks=[];
async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())await scan(path);else if(/\.(?:md|txt|json|jsonl|log|csv|tsv|html|py|ya?ml)$/i.test(entry.name)){const text=await readFile(path,'utf8');for(const [i,line] of text.split(/\r?\n/).entries())if(patterns.some(p=>p.test(line)))leaks.push({file:path.replaceAll('\\','/'),line:i+1});}}}
await scan('docs');
// Generated evaluation evidence is intentionally absent in a fresh checkout.
const outputs=await stat('outputs').catch(error=>{if(error.code==='ENOENT')return null;throw error;});
if(outputs?.isDirectory())await scan('outputs');
for(const leak of leaks)console.error(`${leak.file}:${leak.line}: local user path`);
console.info(JSON.stringify({check:'local-user-paths',filesWithLeaks:new Set(leaks.map(l=>l.file)).size,lines:leaks.length}));
process.exitCode=leaks.length?1:0;
