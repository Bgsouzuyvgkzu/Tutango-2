import {performance} from 'node:perf_hooks';
import {COHERENT_LIMITS,turnIssues,newTerms,type ShortAction,type LessonPlan} from '@tutango/core';
import {streamDraftTurn,provider,responseDeltas,type LiveEvent,type LiveGateway,type LiveRequest} from './live';
import {newKiroTurnState,finishKiroTurn} from './kiro-state';
import {KIRO_REVIEW_POLICY,readTeachingReview} from './kiro-review';
import {validateStreamAction} from './whiteboard-action';
import {compactReviewActions,REVIEW_ACTION_DEFAULTS} from './review-payload';
import {requestVocabulary} from './kiro-vocabulary';
import {explicitlyRequestsHinglish} from './tutor-explanation';
import {buildLiveBrief,getLesson} from '@tutango/core';
import {kiroFlags} from './kiro-flags';

/** Bounded producer/consumer queue. Cancellation releases BOTH blocked sides. */
export class ReviewQueue<T>{
 private items:T[]=[];private readers:(()=>void)[]=[];private writers:(()=>void)[]=[];private ended=false;private error?:unknown;
 constructor(private capacity=2){}
 get size(){return this.items.length;}
 some(predicate:(item:T)=>boolean){return this.items.some(predicate);}
 takeReady(){const item=this.items.shift();this.wake(this.writers);return item;}
 private wake(list:(()=>void)[]){for(const resolve of list.splice(0))resolve();}
 async push(item:T){while(!this.ended&&this.items.length>=this.capacity)await new Promise<void>(resolve=>this.writers.push(resolve));if(this.ended)throw this.error??new DOMException('Cancelled','AbortError');this.items.push(item);this.wake(this.readers);}
 async next():Promise<T|undefined>{while(!this.items.length&&!this.ended)await new Promise<void>(resolve=>this.readers.push(resolve));if(this.error)throw this.error;const item=this.items.shift();this.wake(this.writers);return item;}
 close(error?:unknown){this.ended=true;this.error=error;if(error)this.items=[];this.wake(this.readers);this.wake(this.writers);}
}

const PIPELINE_REVIEW=`REVIEWED BEAT PIPELINE
Review the CURRENT candidate against the full lesson/source context and approvedPrefix. That prefix is
approved preparation, NOT evidence that it was heard or understood. Later drafting runs concurrently.
Check current claims, assumptions, source scope, meaning, quantities and relationships with the prefix.
The prefix's individual claims were already checked. Do not repeat their written verifications; use
them to check new relationships. Reopen any claim if later context exposes a contradiction and HOLD
the sequence if released content would need correction. The final audit checks coherence, task and coverage.
Every released thought must be true and understandable NOW; a later beat cannot rescue a missing condition.
Prefer pass or minimal edits to the candidate's existing id. Do not rewrite approvedPrefix, invent an id,
change the learner task, leak its answer, add stock warmth, or reduce explanation depth. Preserve useful ink.
An explicitly self-answered teaching question can retain its natural wording with rhetorical:true.
A real student task, especially a pending assessment, must NEVER be converted into a rhetorical question.
Keep concrete checks concise; verbosity is not verification. The complete review rules above still apply.
For finalAudit=true OR finalBatch=true, check the complete approved sequence, its actual task barrier and proposed coverage.
Pass only if final metadata and whole-sequence coherence agree. Never approve unfinished work as complete.`;


/** Draft N+1 overlaps independent review of N. Nothing bypasses review or final validation.
 * A final independent audit preserves whole-segment checks and gates coverage/state commits.
 */
export async function* streamReviewedPipeline(config:LiveGateway,input:LiveRequest,signal:AbortSignal):AsyncGenerator<LiveEvent>{
 const started=performance.now(),controller=new AbortController(),queue=new ReviewQueue<LiveEvent>(4);
 const abort=()=>{controller.abort(signal.reason);queue.close(signal.reason??new DOMException('Cancelled','AbortError'));};
 signal.throwIfAborted();signal.addEventListener('abort',abort,{once:true});
 const pending=config.turnState?structuredClone(config.turnState):newKiroTurnState();
 const oldAsks=[...pending.asks],oldContinue=pending.lastContinueInput;
 let terminal:LiveEvent|undefined,draftMs=0,reviewWorkMs=0,reviewCalls=0,reviewedClaims=0,firstActionMs:number|undefined,revised=false,wholeSequenceChecked=false;
 const approved:ShortAction[]=[],limits=COHERENT_LIMITS;
 const known=[...(input.lessonContext?.knownTerms??[]),...(pending.familiarTerms??[]),...requestVocabulary(input.instruction)];
 const sources=input.target.checkedConcept?getLesson(input.target.checkedConcept).beats.map(beat=>({board:beat.lines,explanation:beat.speech[input.learnerContext.profile.language]})):[];
 const brief=buildLiveBrief(input.target,input.learnerContext,input.instruction,input.grantId);
 const exampleContext=brief.exampleContext,deliveryPreferences={preferredPace:brief.preferredPace,preferredStepSize:brief.preferredStepSize},teachingDecision={action:brief.teaching.action,representation:brief.teaching.representation};
 const producer=(async()=>{try{for await(const event of streamDraftTurn({...config,turnState:pending},input,controller.signal)){if(event.event==='yield')terminal=event;await queue.push(event);}draftMs=performance.now()-started;queue.close();}catch(error){queue.close(error);}})();
 const review=async(candidates:ShortAction[]|undefined,finalAudit=false)=>{
  // A queued terminal frame is metadata, not another candidate. Counting it as
  // an unfinished beat caused a redundant final review after the final ask.
  const finalBatch=Boolean(candidates&&terminal&&!queue.some(event=>event.event==='action')),ids=new Set(candidates?.map(action=>action.id));
  for(const term of pending.familiarTerms??[])if(!known.includes(term))known.push(term);
  let problem:string|undefined;
  for(let attempt=0;attempt<2;attempt++){
   controller.signal.throwIfAborted();const reviewStart=performance.now();reviewCalls++;
   const context={studentRequest:input.instruction,target:input.target,language:input.learnerContext.profile.language,exampleContext,deliveryPreferences,teachingDecision,
    actualLearnerContext:input.learnerContext,visibleBoard:input.board.objects,actuallyDelivered:input.lessonContext?.conversation,sources,
    lessonPlan:input.lessonPlan,intent:pending.intent,repeatedConfusion:pending.idkCountOnTask,limits,allowContinue:true,actionDefaults:REVIEW_ACTION_DEFAULTS,
    knownTerms:[...known,...newTerms(approved,known)],approvedPrefix:finalAudit?undefined:compactReviewActions(approved),
    actions:compactReviewActions(candidates??approved),proposedCoverage:terminal?.data.lessonPlan,finalAudit,finalBatch,
    segmentComplete:finalAudit||finalBatch?terminal?.data.segmentComplete:undefined,
    budgetUsage:{teachingWords:approved.filter(action=>action.kind!=='ask').reduce((n,action)=>n+action.speech.trim().split(/\s+/).length,0)},
    ...(problem?{repairProblem:problem}:{}),instruction:finalAudit?'Audit the whole approved sequence and final coverage; do not rewrite already released actions.':finalBatch?'Review the current batch AND audit whole-sequence coherence/coverage against approvedPrefix and the final metadata. Patch only current ids.':'Check the current coherent batch; return pass or minimal edits using only its existing ids.'};
   let text='',receivedReview=false;
   const reviewSignal=AbortSignal.any([controller.signal,AbortSignal.timeout(config.timeoutMs??60000)]);
   try{
    const response=await provider({...config,providerStage:finalAudit?'audit':'review',model:config.reviewModel??config.model,hedge:undefined},[{role:'system',content:KIRO_REVIEW_POLICY+'\n'+PIPELINE_REVIEW},{role:'user',content:JSON.stringify(context)}],false,reviewSignal,2400);
    for await(const delta of responseDeltas(response,reviewSignal))text+=delta;receivedReview=true;
    const decision=readTeachingReview(text);reviewedClaims+=decision.checks.length;
    if(problem&&decision.status!=='revise')throw Error('A concrete revision is required for the supplied repairProblem.');
    if(finalAudit){if(decision.status!=='pass'||terminal?.data.segmentComplete===false)throw Error('The whole explanation needs further checking; coverage remains unfinished.');return decision;}
    const edits=decision.status==='revise'?decision:undefined;
    if(edits?.edits?.some(edit=>!ids.has(edit.id))||edits?.actions&&(edits.actions.length!==candidates!.length||edits.actions.some((action:any,index)=>action?.id!==candidates![index].id)))throw Error('A beat patch must preserve each current id and cannot rewrite the approved prefix.');
    const values=edits?.actions??candidates!.map(candidate=>({...candidate,...edits?.edits?.find(edit=>edit.id===candidate.id)})),validated:ShortAction[]=[];
    for(const value of values){
     const result=validateStreamAction(value,{questionBudget:1,shortTurn:true,coherent:true,limits,knownTerms:known,priorActions:[...approved,...validated],
     sceneIds:input.board.objects.map(object=>object.id).filter((id):id is string=>typeof id==='string'),scriptLanguage:kiroFlags(config.kiro).languageGuard?input.learnerContext.profile.language:undefined,
     allowHindiEnglishMix:explicitlyRequestsHinglish(input.learnerContext.profile.language,input.instruction),studentRequest:input.instruction,
     sourceTexts:[input.instruction,...sources.map(source=>source.explanation)]});
     if(pending.intent?.questions==='defer'&&result.kind==='ask')throw Error('This learner requested teaching without a quiz; retain the explanation.');
     if([...approved,...validated].some(action=>action.kind==='ask'))throw Error('No action can follow the actual learner task.');
     validated.push(result);
    }
    if(finalBatch&&terminal?.data.segmentComplete===false)throw Error('The whole explanation remains unfinished.');
    wholeSequenceChecked ||= finalBatch;revised ||= decision.status==='revise';return validated;
   }catch(error){if(!receivedReview||reviewSignal.aborted||finalAudit||attempt===1)throw error;problem=error instanceof Error?error.message:'Invalid beat review';}
   finally{reviewWorkMs+=performance.now()-reviewStart;}
  }
  throw Error('The beat review did not complete.');
 };
 try{
  for(;;){
   const event=await queue.next();if(!event)break;
   if(event.event!=='action')continue;
   if(approved.some(action=>action.kind==='ask'))continue;
   const batch=[event.data.action as ShortAction];
   // A review unit is a connected thought, possibly several coordinated actions.
   // Explicit open boundaries retain the following coordinated action. Older
   // drafts retain immediate first-action review; later ready actions share a call.
   while(batch.length<3&&!batch.some(action=>action.kind==='ask')&&((batch.at(-1) as any)?.reviewBeatEnd===false||approved.length&&queue.size)){const next=await queue.next();if(!next||next.event==='yield')break;if(next.event==='action')batch.push(next.data.action as ShortAction);}
   const checked=await review(batch) as ShortAction[];
   for(const action of checked){signal.throwIfAborted();firstActionMs??=performance.now()-started;approved.push(action);
    yield{event:'action',data:{index:approved.length-1,action,review:{status:'approved',mode:'beat'},...(approved.length===1?{firstActionMs,delivery:{...(event.data.delivery as any),limits}}:{})}};
   }
  }
  if(!terminal||!approved.length)throw Error('The draft did not finish a checked teaching segment.');
  const ask=approved.at(-1)?.kind==='ask'?approved.at(-1):undefined,handoff=ask?'await_answer':'continue';
  const issues=turnIssues(approved,known,true,{handoff,allowContinue:true,coherent:true,limits});if(issues.length)throw Error(issues.join('; '));
  if(!wholeSequenceChecked)await review(undefined,true);signal.throwIfAborted();
  const initial=terminal.data.lessonPlan as LessonPlan|undefined;
  const coverage=revised?(input.lessonPlan??(initial?{...initial,beats:initial.beats.map((beat,index)=>({...beat,status:index===0?'current':'todo',...(beat.steps?{steps:beat.steps.map((step,j)=>({...step,status:index===0&&j===0?'current':'todo'}))}:{})}))}:undefined)):initial;
  if(config.turnState){pending.asks=oldAsks;pending.lastContinueInput=oldContinue;finishKiroTurn(pending,approved,!ask);Object.assign(config.turnState,pending);}
  yield{event:'yield',data:{...terminal.data,handoff,...(ask?{checkIn:ask.checkIn}:{checkIn:undefined}),lessonPlan:coverage,segmentComplete:true,
   meta:{...(terminal.data.meta as any),firstActionMs,draftMs,reviewWorkMs,reviewCalls,reviewedClaims,totalMs:performance.now()-started,
    qualityReview:revised?'revised-beat-pipeline':'reviewed-beat-pipeline',reviewModel:config.reviewModel??config.model,reviewFallback:false,actions:approved.length}}};
 }finally{controller.abort();queue.close(new DOMException('Cancelled','AbortError'));await producer;signal.removeEventListener('abort',abort);}
}
