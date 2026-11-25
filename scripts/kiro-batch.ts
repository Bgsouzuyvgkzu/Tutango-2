/** Synthetic evaluation only. Raw provider outputs are immutable test artifacts, never production telemetry. */
import {mkdir,writeFile,appendFile,readFile} from 'node:fs/promises';
import {cpus,freemem,platform,loadavg} from 'node:os';
import {createWorkspace,topicTarget,selectedLiveContext,turnIssues,newTerms,TeachingActionFramer} from '@tutango/core';
import {streamLiveTurn,provider,LIVE_SYSTEM,buildLiveSystem,TeacherConnectionError,type LiveRequest,type LiveGateway} from '../services/api/src/whiteboard/live';
import {newKiroTurnState} from '../services/api/src/whiteboard/kiro-state';
import {kiroFlags} from '../services/api/src/whiteboard/kiro-flags';
import {requestVocabulary} from '../services/api/src/whiteboard/kiro-vocabulary';
import {validateStreamAction} from '../services/api/src/whiteboard/whiteboard-action';

const args=process.argv.slice(2),arg=(name:string)=>args.includes(name)?args[args.indexOf(name)+1]:undefined;
const mode=args.includes('--latency')?'latency':args.includes('--legacy')?'legacy':'scenarios';
const out=arg('--out');
if(!args.includes('--out')||!out||out.startsWith('/')||/^[a-z]:/i.test(out)||out.includes('..'))throw new Error('Supply a new relative --out directory.');
await mkdir(out,{recursive:false});
const suitePath=arg('--suite')??'tests/fixtures/kiro/scenarios.json';
const suite=JSON.parse(await readFile(suitePath,'utf8'));
const only=arg('--only')?.split(',').filter(Boolean);
const maxTurns=arg('--max-turns')===undefined?undefined:Number(arg('--max-turns'));
if(maxTurns!==undefined&&(!Number.isInteger(maxTurns)||maxTurns<1))throw new Error('--max-turns must be a positive integer.');
if(only&&only.some(id=>!suite.scenarios.some((scenario:any)=>scenario.id.startsWith(id))))throw new Error('--only contains an unknown scenario ID.');
const gateway:LiveGateway={reviewMode:arg('--review-mode')==='segment'?'segment':'pipeline',baseUrl:process.env.OMNIROUTE_BASE_URL!,apiKey:process.env.OMNIROUTE_API_KEY!,model:arg('--model')??process.env.OMNIROUTE_TUTOR_MODEL!,reviewModel:process.env.OMNIROUTE_REVIEW_MODEL||undefined};
if(!gateway.baseUrl||!gateway.apiKey||!gateway.model)throw new Error('Gateway configuration unavailable.');
const route=new URL(gateway.baseUrl);if(route.username||route.password||route.search)throw new Error('Invalid gateway URL.');
const safeError=(error:unknown)=>String(error instanceof Error?error.message:error).replace(/[a-z]:[\\/]Users[\\/][^\s"'<>]+/gi,'<LOCAL_PATH>').slice(0,1800);
const load={logicalCpuCount:cpus().length,freeMemoryBytes:freemem(),loadAverage:platform()==='win32'?null:loadavg(),gatewayLoad:'not-exposed',localLoadNote:'No upstream queue or concurrent-request measurement is available.'};
await writeFile(`${out}/metadata.json`,JSON.stringify({synthetic:true,suite:suitePath,selection:{only:only??'all',maxTurns:maxTurns??'all'},startedAt:new Date().toISOString(),mode,reviewMode:gateway.reviewMode,model:gateway.model,reviewModel:gateway.reviewModel??gateway.model,route:route.origin+route.pathname,load,promptCharacters:buildLiveSystem(gateway).length,promptWords:buildLiveSystem(gateway).trim().split(/\s+/).length,legacySystemCharacters:LIVE_SYSTEM.length,flags:kiroFlags(),inputNote:'Scenario setup snapshots and initial tutor context are authored synthetic inputs, not recorded learner sessions. All later tutor history assumes complete delivery; browser checks test real delivery separately. Scripted replies are test inputs, not proof that a learner learned.'},null,2));
let capture:{prefix:string;requests:number;firstTokenMs?:number;start:number}|undefined;
const originalFetch=globalThis.fetch;
const pendingWrites:Promise<unknown>[]=[];
globalThis.fetch=async(input,init)=>{
 const response=await originalFetch(input,init);
 const active=capture;
 if(!active||!String(input).startsWith(gateway.baseUrl)||!response.body)return response;
 const number=++active.requests,prefix=`${active.prefix}-provider-${number}`;
 await writeFile(prefix+'.http.json',JSON.stringify({status:response.status,contentType:response.headers.get('content-type')},null,2),{flag:'wx'});
 // Retain an unsuccessful response in full before the production provider cancels it.
 if(!response.ok){const bytes=new Uint8Array(await response.arrayBuffer().catch(()=>new ArrayBuffer(0)));await writeFile(prefix+'.wire.txt',bytes,{flag:'wx'});await writeFile(prefix+'.content.txt','',{flag:'wx'});return new Response(bytes,{status:response.status,headers:response.headers});}
 const reader=response.body.getReader();
 let wire='',finished=false;
 const finish=()=>{if(finished)return;finished=true;let text='';
  if(response.headers.get('content-type')?.includes('text/event-stream'))for(const line of wire.split(/\r?\n/)){if(!line.startsWith('data:'))continue;try{const value=JSON.parse(line.slice(5).trim());text+=value.choices?.[0]?.delta?.content??'';}catch{}}
  else try{text=JSON.parse(wire).choices?.[0]?.message?.content??'';}catch{}
  pendingWrites.push(writeFile(prefix+'.content.txt',text));
 };
 await writeFile(prefix+'.wire.txt','',{flag:'wx'});
 const body=new ReadableStream<Uint8Array>({async pull(controller){try{const value=await reader.read();if(value.done){finish();controller.close();return;}
  const chunk=new TextDecoder().decode(value.value);wire+=chunk;await appendFile(prefix+'.wire.txt',value.value);
  if(number===1&&active.firstTokenMs===undefined&&/"content"\s*:\s*"[^"\s]/.test(wire))active.firstTokenMs=performance.now()-active.start;
  controller.enqueue(value.value);
 }catch(error){finish();controller.error(error);}},async cancel(reason){finish();await reader.cancel(reason);}});
 return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
};
const rows:any[]=[];
const boardText=(text:string,author='user')=>({id:'setup-working',author,kind:'text',bbox:{x:40,y:50,w:500,h:90},semantic:{text,style:'equation'}});
function scenarioInput(s:any):LiveRequest{
 const physics=/S01|S09|S12/.test(s.id),topic=s.id.startsWith('S01')?'Lens sign convention':s.id.startsWith('S09')?'Resistance':s.id.startsWith('S12')?'Refraction':s.id.startsWith('S08')?'Circuit symbols':'Sharing twelve counters among three boxes';
 const target=topicTarget(s.subject??(physics?'Physics':'Mathematics'),s.topic??topic,s.grade),workspace=createWorkspace();workspace.profile.grade=s.learnerGrade??s.grade;workspace.profile.language=s.language;
 const objects=s.working?[boardText(s.working)]:s.id.startsWith('S01')?[boardText('f = +10 cm; u = +30 cm; v = 7.5 cm')]:s.id.startsWith('S04')?[boardText('12 ÷ 3 = 5')]:s.id.startsWith('S03')?[boardText('3 × 4 = 12')]:s.id.startsWith('S08')?[boardText('V = IR','ai')]:[];
 const conversation:any[]=s.conversation?.map((entry:any)=>({...entry,at:new Date().toISOString()}))??(/S03|S04|S05|S06|S11/.test(s.id)?[{speaker:'tutor',text:'We are sharing twelve counters among three boxes. How many go in one box?',at:new Date().toISOString()}]:[]);
 if(s.id.startsWith('S07'))conversation.push({speaker:'tutor',text:'Imagine one same-sized whole.',at:new Date().toISOString()});
 return {grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(workspace,target),action:'explain',instruction:'',board:{objects,snapshot:'',...(s.id.startsWith('S08')?{selection:{target:{id:'setup-working',label:'R'},marker:{kind:'circle'}}}:{})},lessonContext:{knownTerms:[],conversation},renderer:{teachingCues:true}};
}
async function run(input:LiveRequest,label:string,criteria:any={},config=gateway){
 const prefix=`${out}/${String(rows.length+1).padStart(3,'0')}-${label.replace(/[^a-z0-9-]/gi,'-')}`,events:any[]=[],actions:any[]=[];
 capture={prefix,requests:0,start:performance.now()};const active=capture;let error:string|undefined,firstActionMs:number|undefined,connectionError=false;
 await writeFile(prefix+'.input.json',JSON.stringify(input,null,2),{flag:'wx'});
 try{for await(const event of streamLiveTurn(config,input,AbortSignal.timeout(100000))){events.push(event);if(event.event==='action'){firstActionMs??=performance.now()-active.start;actions.push(event.data.action);}}}catch(e){error=safeError(e);connectionError=e instanceof TeacherConnectionError;}
 await Promise.all(pendingWrites.splice(0));capture=undefined;
 await writeFile(prefix+'.events.json',JSON.stringify(events,null,2),{flag:'wx'});
 const final=events.find(e=>e.event==='yield')?.data;
 const flags=kiroFlags(config.kiro),adapted=flags.responseAdaptation&&flags.contextScope!=='minimal';
 const evaluatedTerms=[...new Set([...(input.lessonContext?.knownTerms??[]),...(adapted?[...(config.turnState?.familiarTerms??[]),...requestVocabulary(input.instruction)]:[])])];
 const row={label,recordedAt:new Date().toISOString(),systemCharacters:buildLiveSystem(config).length,firstTokenMs:final?.meta?.firstTokenMs??active.firstTokenMs,firstActionMs,totalMs:performance.now()-active.start,requests:active.requests,spokenWords:actions.reduce((n,a)=>n+a.speech.trim().split(/\s+/).filter(Boolean).length,0),sayEvents:actions.filter(a=>a.speech).length,boardBlocks:actions.reduce((n,a)=>n+(a.board?.blocks?.length??0),0),newTerms:newTerms(actions,evaluatedTerms),termination:final?.reason,qualityReview:final?.meta?.qualityReview,reviewModel:final?.meta?.reviewModel,reviewFallback:final?.meta?.reviewFallback,connectionError,error,capViolations:turnIssues(actions,evaluatedTerms,true,{handoff:final?.handoff,allowContinue:final?.contract?.allowContinue,studentRequest:input.instruction,coherent:flags.prompt,limits:final?.meta?.limits}),humanReview:{status:'pending',criteria:[...suite.scoring,...(criteria.expect??[]),...(criteria.forbid??[]).map((c:string)=>'Must not: '+c)],finalMoveGivenAway:'human-review-required'}};
 if(!actions.length&&error){row.capViolations=[];row.humanReview.status='unavailable-no-teaching';}
 else if(final?.reason==='provider-stop')row.humanReview.status='partial-delivery-review-required';
 rows.push(row);await writeFile(prefix+'.metrics.json',JSON.stringify(row,null,2),{flag:'wx'});
 console.info(JSON.stringify({turn:rows.length,firstActionMs,error:Boolean(error),structuralIssues:row.capViolations.length}));
 const history=input.lessonContext?.conversation??[];history.push({speaker:'student',text:input.instruction,at:new Date().toISOString()},...actions.filter(a=>a.speech).map(a=>({speaker:'tutor',text:a.speech,at:new Date().toISOString()})));if(input.lessonContext)input.lessonContext.conversation=history.slice(-20);
 for(const action of actions)for(const [index,block]of(action.board?.blocks??[]).entries())input.board.objects.push({...boardText(block.text||block.title||'','ai'),id:`turn-${rows.length}-${action.id}-${index}`,semantic:{...block,teachingActionId:action.id,teachingBlockIndex:index}});
 if(input.board.objects.length>80)input.board.objects=input.board.objects.slice(-80);
 if(input.lessonContext)input.lessonContext.knownTerms=[...new Set([...(input.lessonContext.knownTerms??[]),...newTerms(actions,input.lessonContext.knownTerms)])];
 if(final?.lessonPlan)input.lessonPlan=final.lessonPlan;
 return row;
}
const skipped:{scenario:string;reason:string}[]=[];
if(mode==='scenarios'){
 let consecutiveFailures=0;
 for(const scenario of suite.scenarios){
  if(only&&!only.some(id=>scenario.id.startsWith(id)))continue;
  if(consecutiveFailures>=3){skipped.push({scenario:scenario.id,reason:'Three consecutive delivery failures; repair the gateway before rating teaching.'});continue;}
  const input=scenarioInput(scenario),config={...gateway,turnState:newKiroTurnState()};
  for(const [index,turn]of scenario.turns.slice(0,maxTurns).entries()){
   input.instruction=turn.learner;input.lessonContext!.learnerTurnId=crypto.randomUUID();
   const row=await run(input,scenario.id+'-t'+(index+1),turn,config);
   const failed=Boolean(row.error)||row.termination==='provider-stop';
   // A model/validator failure is a quality finding, not evidence that the connection is down.
   const connectionFailure=row.connectionError||/teacher connection failed|teacher provider stopped|fetch failed|timed out|timeout|aborted due|ECONN/i.test(row.error??'');
   consecutiveFailures=connectionFailure?consecutiveFailures+1:0;
   if(failed){skipped.push({scenario:scenario.id,reason:`Remaining turns skipped after failed delivery at turn ${index+1}.`});break;}
  }
 }
}
else if(mode==='legacy'){
 const recorded=JSON.parse(await readFile('outputs/live-integration/teacher-output.json','utf8'));
 for(const result of recorded.results){const s={id:'legacy-'+result.scenario,grade:result.target?.grade??6,language:'en'},input=scenarioInput(s);input.target=result.target;input.instruction=result.instruction;await run(input,s.id);}
}else{
 const median=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:null;};
 for(const short of ['S01','S02','S04','S05','S09','S12'])for(let repeat=1;repeat<=5;repeat++)for(const variant of ['A','B']){
  process.env.KIRO_PROMPT=variant==='B'?'1':'0';const scenario=suite.scenarios.find((s:any)=>s.id.startsWith(short));const input=scenarioInput(scenario);input.instruction=scenario.turns[0].learner;
  const controlPrefix=`${out}/${short}-${variant}-${repeat}-control`;capture={prefix:controlPrefix,requests:0,start:performance.now()};
  const controlStart=performance.now();let first:number|undefined,controlError:string|undefined;const chunks:string[]=[];
  const response=await provider(gateway,[{role:'system',content:'Reply with exactly one word.'},{role:'user',content:'Say hello.'}],true,AbortSignal.timeout(100000),128).catch(e=>{controlError=safeError(e);return null;});
  if(response?.body){const reader=response.body.getReader();try{for(;;){const value=await reader.read();if(value.done)break;const chunk=new TextDecoder().decode(value.value);chunks.push(chunk);if(first===undefined&&/"content"\s*:\s*"[^"\s]/.test(chunks.join('')))first=performance.now()-controlStart;}}catch(e){controlError=safeError(e);}finally{await reader.cancel();}}
  await Promise.all(pendingWrites.splice(0));capture=undefined;
  const label=short+'-'+variant+'-'+repeat;await writeFile(`${out}/${label}-control.wire.txt`,chunks.join(''),{flag:'wx'});
  await writeFile(`${out}/${label}-control.timings.json`,JSON.stringify({firstContentTokenMs:first??null,totalMs:performance.now()-controlStart,error:controlError??null},null,2),{flag:'wx'});
  const row=await run(input,label);Object.assign(row,{variant,repeat,scenario:short,controlFirstTokenMs:first,controlError});
 }
 const timing=rows.map(r=>({scenario:r.scenario,variant:r.variant,repeat:r.repeat,firstTokenMs:r.firstTokenMs,firstActionMs:r.firstActionMs,controlFirstTokenMs:r.controlFirstTokenMs,error:r.error}));
 const summary=['S01','S02','S04','S05','S09','S12'].map(s=>{const sample=rows.filter(r=>r.scenario===s),control=sample.map(r=>r.controlFirstTokenMs).filter(Number.isFinite),spread=control.length>1?Math.max(...control)-Math.min(...control):null;const stats=(variant:string)=>{const rs=sample.filter(r=>r.variant===variant);const values=(key:string)=>rs.map(r=>r[key]).filter(Number.isFinite);return{firstTokenMedian:median(values('firstTokenMs')),firstTokenSlowest:values('firstTokenMs').length?Math.max(...values('firstTokenMs')):null,firstActionMedian:median(values('firstActionMs')),firstActionSlowest:values('firstActionMs').length?Math.max(...values('firstActionMs')):null,successfulActions:values('firstActionMs').length};};const A=stats('A'),B=stats('B');return{scenario:s,A,B,controlSpreadMs:spread,medianDifferenceMs:A.firstActionMedian!==null&&B.firstActionMedian!==null?A.firstActionMedian-B.firstActionMedian:null,effectExceedsControlSpread:A.firstActionMedian!==null&&B.firstActionMedian!==null&&spread!==null?A.firstActionMedian-B.firstActionMedian>spread:null};});
 await writeFile(`${out}/latency.json`,JSON.stringify({timing,summary},null,2),{flag:'wx'});
}
await writeFile(`${out}/results.json`,JSON.stringify(rows,null,2),{flag:'wx'});
await writeFile(`${out}/skipped.json`,JSON.stringify(skipped,null,2),{flag:'wx'});
await writeFile(`${out}/review-worksheet.json`,JSON.stringify({synthetic:true,notStudentOutcomeEvidence:true,criteria:suite.scoring,scenarios:suite.scenarios.map((scenario:any)=>{
 const turns=rows.filter(row=>row.label.startsWith(scenario.id+'-t'));
 return {id:scenario.id,subject:scenario.subject??'see input',grade:scenario.grade,status:!turns.length?'not-run':turns.some(turn=>turn.error||turn.termination==='provider-stop')?'delivery-failed':'pending-semantic-review',turns:turns.map(turn=>turn.label),clarity:null,depth:null,adaptation:null,persona:null,continuity:null,agency:null,accuracy:'unverified',evidence:[],criticalFailures:[],audioReview:'not-performed',realStudentTransfer:'not-measured'};
})},null,2),{flag:'wx'});
if(rows.some(row=>row.error||row.termination==='provider-stop')||skipped.length)process.exitCode=1;
await writeFile(`${out}/metrics.md`,'| Turn | First token ms | First action ms | Total ms | Words | Say events | Blocks | New terms | Structural issues | Error |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---|\n'+rows.map(r=>`| ${r.label} | ${r.firstTokenMs??'unavailable'} | ${r.firstActionMs??'unavailable'} | ${Math.round(r.totalMs)} | ${r.spokenWords} | ${r.sayEvents} | ${r.boardBlocks} | ${r.newTerms.length} | ${r.capViolations.length} | ${r.error?'yes':'no'} |`).join('\n')+'\n\nAll semantic, audio and learning criteria require human review. S07/S08/S13 synthetic API inputs do not establish browser interruption, annotation or silence behaviour.\n',{flag:'wx'});
