/** Hand-authored fixtures are inputs, never evidence of provider behavior. */
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {validateKiroDocument} from '../services/api/src/whiteboard/kiro-validation';
import {LIVE_SYSTEM,buildLiveSystem} from '../services/api/src/whiteboard/live';
import {WHITEBOARD_TURN_FORMAT} from '../services/api/src/whiteboard/whiteboard-turn-format';
import {WHITEBOARD_VECTOR_GUIDE} from '@tutango/core';
import {WHITEBOARD_TEACHING_POLICY} from '../services/api/src/whiteboard/whiteboard-pedagogy';
const out=process.argv[process.argv.indexOf('--out')+1];
if(!process.argv.includes('--out')||!out||/^[a-z]:|^\/|\.\./i.test(out))throw new Error('Use a new relative output directory');
await mkdir(out,{recursive:false});
const suite=JSON.parse(await readFile('tests/fixtures/kiro/examples.json','utf8'));
const results=[];
for(const example of suite.examples){for(const allowContinue of [false,true]){try{const result=validateKiroDocument(example,{allowContinue});results.push({id:example.id,allowContinue,valid:true,handoff:result.handoff,humanReview:result.semanticReview});}catch(error){results.push({id:example.id,allowContinue,valid:false,error:error instanceof Error?error.message:'Validation failed'});}}}
const recorded=JSON.parse(await readFile('outputs/live-integration/teacher-output.json','utf8'));
const recordedResults=recorded.results.map((r:any)=>{try{validateKiroDocument({actions:r.actions},{allowContinue:false});return{scenario:r.scenario,valid:true};}catch(error){return{scenario:r.scenario,valid:false,error:error instanceof Error?error.message:'Validation failed'};}});
const stats=(text:string)=>({characters:text.length,words:text.trim().split(/\s+/).length});
await writeFile(out+'/results.json',JSON.stringify({handAuthored:true,results,recordedResults,prompts:{off:stats(LIVE_SYSTEM),on:stats(buildLiveSystem({kiro:{prompt:true}})),parts:{teachingPolicy:stats(WHITEBOARD_TEACHING_POLICY),actionFormat:stats(WHITEBOARD_TURN_FORMAT),vectorGuide:stats(WHITEBOARD_VECTOR_GUIDE)}}},null,2),{flag:'wx'});
await writeFile(out+'/results.md','| Fixture | Continue allowed | Valid | Reason |\n|---|---|---|---|\n'+results.map(r=>`| ${r.id} | ${r.allowContinue} | ${r.valid} | ${'error'in r?String(r.error).replaceAll('|','/').replaceAll('\n',' '):'Structural pass; human teaching review pending'} |`).join('\n')+'\n',{flag:'wx'});
console.info(JSON.stringify({cases:results.length,valid:results.filter(r=>r.valid).length,failed:results.filter(r=>!r.valid).length}));
