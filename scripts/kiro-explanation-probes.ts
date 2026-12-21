/** Authored adversarial examples, not model-generated explanations or learner outcomes. */
import {mkdir,writeFile} from 'node:fs/promises';
import {createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {teachingIntent} from '../services/api/src/whiteboard/kiro-intent';
import {newKiroTurnState} from '../services/api/src/whiteboard/kiro-state';
import {validateStreamAction} from '../services/api/src/whiteboard/whiteboard-action';
import {streamLiveTurn,buildLiveSystem,type LiveRequest} from '../services/api/src/whiteboard/live';

const args=process.argv.slice(2),out=args[args.indexOf('--out')+1];
if(!args.includes('--out')||!out||out.includes('..')||/^[/\\]|^[a-z]:/i.test(out))throw new Error('Use a new relative --out directory.');
await mkdir(out,{recursive:false});
const results:any[]=[];
const check=(id:string,expected:unknown,actual:unknown)=>results.push({id,expected,actual,pass:JSON.stringify(actual)===JSON.stringify(expected)});
check('fatigue-with-a-cause-is-not-a-request-to-stop',{mode:'explain',questions:'defer'},teachingIntent("I'm tired of these questions. Just explain it."));
check('latest-explicit-request-wins',{mode:'guided',questions:'allowed'},teachingIntent('No questions. Actually, quiz me now.'));
check('negated-prior-knowledge-is-not-expertise',{mode:'guided',questions:'allowed'},teachingIntent("I don't already know this."));
check('negated-stopping-is-not-stopping',{mode:'explain',questions:'defer'},teachingIntent("Don't stop here. Keep going.",{mode:'explain',questions:'defer'}));
const first={id:'one',kind:'say',speech:'We can cut each piece without changing the shaded amount.',terms:[]};
let rejected=false;
try{validateStreamAction({...first,id:'two'},{questionBudget:1,sceneIds:[],shortTurn:true,knownTerms:[],priorActions:[first]});}catch{rejected=true;}
check('repeated-explanation-is-caught',true,rejected);
check('modern-format-has-no-compulsory-wrong-answer-interview',false,buildLiveSystem({kiro:{prompt:true}}).includes('If the learner gave a wrong answer, return only an ask'));

const realFetch=globalThis.fetch;
async function replay(subject:string,topic:string,instruction:string,action:any){
 const target=topicTarget(subject,topic,10),input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),instruction,action:'explain',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[],learnerTurnId:crypto.randomUUID()}};
 const requests:any[]=[],events:any[]=[];
 globalThis.fetch=async(_url,init)=>{
  const request=JSON.parse(String(init?.body));requests.push(request);
  const system=String(request.messages[0].content);
  const repair=system.startsWith('Repair one action.');
  const review=system.startsWith('Review a proposed tutor segment');
  const reviewInput=review?JSON.parse(String(request.messages[1].content)):null;
  const novice=reviewInput?.studentRequest?.includes('know nothing');
  const content=JSON.stringify(repair?action:review
   ?novice
    ?{status:'revise',checks:[{claim:'The draft uses unexplained circuit vocabulary.',check:'Replace it with a plain causal account for this novice request.'}],edits:[{id:action.id,speech:'In a complete path, moving bits do not keep collecting in one place, so the same amount passes each point every second.'}],handoff:'continue'}
    :{status:'pass',checks:[{claim:'The explanation answers the supplied request.',check:'Its causal claim and any supplied text are preserved without adding unsupported detail.'}]}
   :{tutorPerformance:{actions:[action]},handoff:'continue',newIdeaCount:1});
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
 };
 let failed=false;
 try{for await(const event of streamLiveTurn({baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-probe',model:'authored-replay',turnState:newKiroTurnState(),kiro:{prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,contextScope:'current'}},input,new AbortController().signal))events.push(event);}catch{failed=true;}finally{globalThis.fetch=realFetch;}
 return {failed,requests:requests.length,context:JSON.parse(requests[0]?.messages[1].content??'{}'),actions:events.filter(event=>event.event==='action').map(event=>event.data.action)};
}
const circuit={id:'physical-reason',kind:'say',speech:'In this steady loop, charge does not keep collecting inside the resistor. The current stays equal on both sides.',terms:[]};
const advanced=await replay('Physics','Current in a steady circuit','I know charge, current and resistor. Just explain why the current is unchanged.',circuit);
check('stated-familiar-vocabulary-does-not-force-an-elementary-restart',true,!advanced.failed&&advanced.requests===2&&advanced.actions.length===1);
const novice=await replay('Physics','Current in a steady circuit','I know nothing about current or charge. Just explain from scratch.',circuit);
check('novice-does-not-inherit-unexplained-jargon',true,!novice.failed&&novice.requests===2&&novice.actions.length===1&&!/\\b(?:current|charge|resistor)\\b/i.test(String(novice.actions[0]?.speech)));
const excerpt='The door was open, but Maya knocked.';
const reading=await replay('English','Inference from a supplied sentence',`My sentence is: ${excerpt} Just explain what it implies.`,{id:'text-example',kind:'say_write',speech:'The contrast is between an open entrance and a choice to knock.',terms:[],board:{blocks:[{type:'text',role:'source_excerpt',text:excerpt,cue:{startAt:'The contrast',finishBy:'choice to knock'}}]}});
check('a-supplied-passage-can-be-used-as-the-worked-text',true,!reading.failed&&reading.actions.length===1);
await writeFile(`${out}/results.json`,JSON.stringify({synthetic:true,provider:'authored-replay',realLearners:false,results},null,2),{flag:'wx'});
console.info(JSON.stringify({checks:results.length,passed:results.filter(row=>row.pass).length,failed:results.filter(row=>!row.pass).map(row=>row.id)}));
if(results.some(row=>!row.pass))process.exitCode=1;
