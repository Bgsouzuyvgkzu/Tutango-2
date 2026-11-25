import {mkdir,writeFile} from 'node:fs/promises';
import {createWorkspace,topicTarget,selectedLiveContext,readServerEvents,turnIssues,observeLiveSignal,type ShortAction,type LiveTarget} from '@tutango/core';
const api='http://127.0.0.1:'+(process.env.PORT||8790);
const origin=process.env.ALLOWED_ORIGIN||'http://127.0.0.1:5190';
const results:Record<string,unknown>[]=[];
const dir='outputs/live-integration';
const selectedScenario=process.env.TUTOR_SCENARIO;
const outputFile=selectedScenario ? `${dir}/teacher-output-selected.json` : `${dir}/teacher-output.json`;
const save=()=>writeFile(outputFile,JSON.stringify({generatedAt:new Date().toISOString(),synthetic:true,results},null,2));
await mkdir(dir,{recursive:true});
async function turn(target:LiveTarget,instruction:string,conversation:{speaker:'tutor'|'student';text:string;at:string}[]=[],knownTerms:string[]=[],objects:Record<string,unknown>[]=[]) {
  const granted=await fetch(api+'/api/tutor/board-grants',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify({target,consent:true})});
  const grant=await granted.json();if(!granted.ok)throw new Error('Lesson grant failed: '+granted.status);
  const headers={'content-type':'application/json',authorization:'Bearer '+grant.localToken};
  let workspace=createWorkspace();workspace.profile.grade=target.grade;
  if(conversation.at(-1)?.speaker==='student')workspace=observeLiveSignal(workspace,target,'synthetic',{id:crypto.randomUUID(),kind:'utterance',text:conversation.at(-1)!.text,recognition:{source:'local'}});
  const start=performance.now(),events:Record<string,unknown>[]=[],actions:ShortAction[]=[];
  try{
    const response=await fetch(api+'/api/tutor/stream',{method:'POST',headers,signal:AbortSignal.timeout(120000),body:JSON.stringify({grantId:grant.id,target,learnerContext:selectedLiveContext(workspace,target),action:'explain',instruction,board:{objects,snapshot:''},lessonContext:{conversation,knownTerms},renderer:{teachingCues:true}})});
    if(!response.ok)throw new Error('Teacher response failed: '+response.status);
    let firstActionMs:number|undefined;
    for await(const event of readServerEvents(response.body!)){
      const data=JSON.parse(event.data);events.push({event:event.event,data});
      if(event.event==='failure')throw new Error(data.message);
      if(event.event==='action'){firstActionMs??=Math.round(performance.now()-start);actions.push(data.action);}
      if(event.event==='yield')break;
    }
    return {target,instruction,firstActionMs,totalMs:Math.round(performance.now()-start),events,actions,issues:turnIssues(actions,knownTerms,true)};
  }finally{await fetch(api+'/api/tutor/board-grants/'+grant.id,{method:'DELETE',headers});}
}
const scenarios=[
 {name:'simple concept',target:topicTarget('Mathematics','Equivalent fractions',6),instruction:'Use one rectangle, divided into four equal parts, with three shaded. Teach why splitting those parts can change the written fraction without changing the shaded amount. End with one prediction and leave its answer to me.'},
 {name:'numerical problem',target:topicTarget('Mathematics','Fair shares',6),instruction:'Use twelve counters and three boxes. Teach why fair shares must use the whole pile without giving the final share. End by asking me for one next step.'},
 {name:'common misconception',target:topicTarget('Physics','Current is not used up in a resistor',10),instruction:"Use a simple closed circuit with one resistor. Teach only why the amount passing each second does not become smaller after the resistor. Use plain words. Don't introduce units or the energy explanation yet. End with one prediction."},
];
for(const scenario of scenarios){
  if(selectedScenario && selectedScenario!==scenario.name)continue;
  try{
    const output=await turn(scenario.target,scenario.instruction);results.push({scenario:scenario.name,generatedAt:new Date().toISOString(),...output});
    console.info(JSON.stringify({scenario:scenario.name,firstActionMs:output.firstActionMs,totalMs:output.totalMs,actions:output.actions.length,issues:output.issues}));
    await save();
  }catch(error){results.push({scenario:scenario.name,error:error instanceof Error?error.message:'failed'});console.info(JSON.stringify(results.at(-1)));}
}
const target=topicTarget('Mathematics','Sharing twelve between three groups',6);
const board=[{id:'three-boxes',author:'ai',type:'text',label:'□ + □ + □ = 12',bbox:{x:40,y:40,w:500,h:80}}];
const history=[{speaker:'tutor' as const,text:'Nobody should get extra, and we need to use the whole pile. What would you put in one group?',at:new Date().toISOString()}];
for(const behavior of [{label:'correct answer',reply:'Four, because three groups of four use all twelve.'},{label:'wrong answer',reply:'Five.'},{label:'idk',reply:'idk'}]){
  if(selectedScenario && selectedScenario!==behavior.label)continue;
  try{
    const output=await turn(target,behavior.reply,[...history,{speaker:'student',text:behavior.reply,at:new Date().toISOString()}],[],board);
    results.push({scenario:behavior.label,generatedAt:new Date().toISOString(),...output});console.info(JSON.stringify({scenario:behavior.label,firstActionMs:output.firstActionMs,actions:output.actions.length,issues:output.issues}));
  }catch(error){results.push({scenario:behavior.label,error:error instanceof Error?error.message:'failed'});console.info(JSON.stringify(results.at(-1)));}
  await save();
}
await save();
