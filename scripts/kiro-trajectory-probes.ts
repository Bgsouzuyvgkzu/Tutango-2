/** Authored multi-turn delivery replay. Synthetic software evidence only; never learner-outcome or provider-quality evidence. */
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {streamLiveTurn,type LiveRequest} from '../services/api/src/whiteboard/live';
import {newKiroTurnState} from '../services/api/src/whiteboard/kiro-state';

const args=process.argv.slice(2),out=args[args.indexOf('--out')+1];
if(!args.includes('--out')||!out||out.includes('..')||/^[/\\]|^[a-z]:/i.test(out))throw new Error('Use a new relative --out directory.');
await mkdir(out,{recursive:false});
const fixturePath='tests/fixtures/kiro/authored-trajectories.json';
const fixtureText=await readFile(fixturePath,'utf8'),suite=JSON.parse(fixtureText);
const response=(document:unknown)=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(document)}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}});
const results:any[]=[];
const originalFetch=globalThis.fetch;
try{
 for(const scenario of suite.scenarios){
  const workspace=createWorkspace();workspace.profile.grade=scenario.grade;workspace.profile.language=scenario.language;
  const target=topicTarget(scenario.subject,scenario.topic,scenario.grade),state=newKiroTurnState(),conversation:any[]=[];
  for(const [turnIndex,turn] of scenario.turns.entries()){
   const input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(workspace,target),instruction:turn.learner,action:'explain',board:{objects:scenario.working?[{id:'authored-working',author:'user',kind:'text',semantic:{text:scenario.working,style:'equation'}}]:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[...conversation],learnerTurnId:crypto.randomUUID()}};
   const requests:any[]=[];
   globalThis.fetch=async(_url,init)=>{
    const request=JSON.parse(String(init?.body));requests.push(request);
    const system=String(request.messages?.[0]?.content??'');
    const content=system.startsWith('Review a proposed tutor segment')
     ?{status:'pass',checks:[{claim:'Authored trajectory action',check:'Fixture-specific assertions verify delivery and continuity; semantic quality still requires human review.'}]}
     :system.startsWith('Repair one action.')?turn.action:{tutorPerformance:{actions:[turn.action]},handoff:'continue',newIdeaCount:1};
    return response(content);
   };
   const events:any[]=[];let error:string|undefined;
   try{for await(const event of streamLiveTurn({baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-trajectory',model:'authored-replay',turnState:state,kiro:{prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,contextScope:'current'}},input,new AbortController().signal))events.push(event);}
   catch(value){error=value instanceof Error?value.message:String(value);}
   const actions=events.filter(event=>event.event==='action').map(event=>event.data.action),speech=actions.map((action:any)=>action.speech).join(' ');
   const reviewCall=requests.find(request=>String(request.messages?.[0]?.content??'').startsWith('Review a proposed tutor segment'));
   const reviewInput=reviewCall?JSON.parse(String(reviewCall.messages[1].content)):null;
   const sourceExcerpt=actions.flatMap((action:any)=>action.board?.blocks??[]).find((block:any)=>block.role==='source_excerpt')?.text;
   const checks={
    deliveredOneAction:actions.length===1,
    reviewed:requests.length===2&&Boolean(reviewInput),
    currentRequest:reviewInput?.studentRequest===turn.learner,
    priorTurnVisible:turnIndex===0||conversation.every(entry=>JSON.stringify(reviewInput?.actuallyDelivered??[]).includes(entry.text)),
    continued:events.at(-1)?.data?.handoff==='continue',
    expectedContent:(turn.expect??[]).every((value:string)=>speech.includes(value)),
    forbiddenContent:(turn.forbid??[]).every((value:string)=>!speech.toLowerCase().includes(value.toLowerCase())),
    sourceFidelity:turn.sourceExcerpt===undefined||sourceExcerpt===turn.sourceExcerpt,
   };
   const pass=!error&&Object.values(checks).every(Boolean);
   results.push({scenario:scenario.id,turn:turnIndex+1,subject:scenario.subject,language:scenario.language,synthetic:true,authoredProviderReplay:true,realLearners:false,pass,error:error??null,checks,delivered:{speech,sourceExcerpt:sourceExcerpt??null},requests:requests.length});
   if(actions.length)conversation.push({speaker:'student',text:turn.learner,at:new Date(0).toISOString()},...actions.map((action:any)=>({speaker:'tutor',text:action.speech,at:new Date(0).toISOString()})));
  }
 }
}finally{globalThis.fetch=originalFetch;}
const coverage={scenarios:suite.scenarios.length,turns:results.length,subjects:[...new Set(suite.scenarios.map((scenario:any)=>scenario.subject))].sort(),languages:[...new Set(suite.scenarios.map((scenario:any)=>scenario.language))].sort()};
const record={synthetic:true,authoredProviderReplay:true,realLearners:false,humanSemanticReview:'not-performed',learningOutcomes:'not-measured',fixture:{path:fixturePath,sha256:createHash('sha256').update(fixtureText).digest('hex'),version:suite.version},coverage,results};
await writeFile(out+'/results.json',JSON.stringify(record,null,2),{flag:'wx'});
await writeFile(out+'/summary.md','# Authored trajectory replay\\n\\nSynthetic software evidence only. No live provider, human semantic review, audio review, or learner outcome was measured.\\n\\n| Scenario | Turn | Subject | Language | Pass |\\n|---|---:|---|---|---|\\n'+results.map(row=>`| ${row.scenario} | ${row.turn} | ${row.subject} | ${row.language} | ${row.pass} |`).join('\\n')+'\\n',{flag:'wx'});
console.info(JSON.stringify({...coverage,passed:results.filter(row=>row.pass).length,failed:results.filter(row=>!row.pass).map(row=>row.scenario+'-t'+row.turn)}));
if(results.some(row=>!row.pass))process.exitCode=1;
