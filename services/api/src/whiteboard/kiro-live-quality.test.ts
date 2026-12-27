import {afterEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {buildLiveBrief,createWorkspace,lessonTarget,observe,observeLiveSignal,selectedLiveContext,topicTarget,cleanActionSpeech,type Observation} from '@tutango/core';
import {requestVocabulary} from './kiro-vocabulary';
import {validateStreamAction} from './whiteboard-action';
import {repairedActionFromText,streamLiveTurn,type LiveRequest} from './live';
import {newKiroTurnState} from './kiro-state';

const recorded=JSON.parse(readFileSync('tests/fixtures/kiro/live-observed-regressions.json','utf8'));
const options={questionBudget:1,shortTurn:true,sceneIds:[],knownTerms:[]};
const target=topicTarget('Mathematics','Fractions',6);
const request:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Explain this next step.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[],learnerTurnId:crypto.randomUUID()}};
const gateway={qualityReview:false,baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-only',model:'authored-transport',turnState:newKiroTurnState(),kiro:{prompt:true,allowContinue:true,responseAdaptation:true,lessonPlan:true,contextScope:'current'} as const};
const response=(document:unknown)=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(document)}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
async function collect(input:LiveRequest=request){const events=[];for await(const event of streamLiveTurn({...gateway,turnState:newKiroTurnState()},input,new AbortController().signal))events.push(event);return events;}
afterEach(()=>vi.unstubAllGlobals());

describe('language-aligned checked sources',()=>{
 it.each([undefined,'pipeline'] as const)('uses Hindi sources in drafting and %s semantic review',async reviewMode=>{
  const drafted:string[][]=[],reviewed:string[][]=[];
  const reviewPass={status:'pass',checks:[{claim:'Applying the same valid operation preserves equality.',check:'The checked Hindi source supports the current explanation.'}]};
  vi.stubGlobal('fetch',vi.fn(async(_url:unknown,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body)),context=JSON.parse(body.messages[1].content);
   if(!body.stream){reviewed.push(context.sources.map((source:{explanation:string})=>source.explanation));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(reviewPass)}}]}),{headers:{'content-type':'application/json'}});}
   drafted.push(context.curriculum.text.map((source:{explanation:string})=>source.explanation));
   return response({tutorPerformance:{actions:[{id:'hindi-source',kind:'say',speech:'समीकरण के दोनों पक्षों पर एक ही मान घटाने से बराबरी बनी रहती है।',terms:[]}],handoff:'continue',newIdeaCount:1}});
  }));
  const workspace=createWorkspace();workspace.profile.grade=8;workspace.profile.language='hi';
  const checkedTarget=lessonTarget('linear-equations',8);
  const input={...request,target:checkedTarget,instruction:'समीकरण में यह कदम क्यों सही है?',learnerContext:selectedLiveContext(workspace,checkedTarget)};
  for await(const _event of streamLiveTurn({...gateway,qualityReview:true,reviewModel:'authored-reviewer',turnState:newKiroTurnState(),...(reviewMode?{reviewMode}:{})},input,new AbortController().signal)){}
  expect(drafted).toHaveLength(1);expect(reviewed.length).toBeGreaterThan(0);
  expect(drafted[0].every(explanation=>/[\u0900-\u097f]/u.test(explanation))).toBe(true);
  expect(drafted[0]).not.toContain('An equation is like a balanced scale: both sides hold the same value.');
  for(const sources of reviewed)expect(sources).toEqual(drafted[0]);
 });
});

describe('durable example preferences',()=>{
 const at=new Date('2026-12-23T12:00:00.000Z');
 const record=(setting:'interest'|'avoidance'|'pace'|'detail',value:string,id:string)=>({version:1 as const,id,conceptId:'global',sessionId:'paired-history',occurredAt:at.toISOString(),provenance:{actor:'student' as const,source:'student-setting'},kind:'preference' as const,setting,value});
 it('gives paired histories different example context without changing their evidence dossier',()=>{
  const interested=observe(createWorkspace(),[record('interest','cricket','likes-cricket')]);
  const avoiding=observe(createWorkspace(),[record('avoidance','cricket','avoids-cricket')]);
  const interestBrief=buildLiveBrief(target,selectedLiveContext(interested,target,at),'Explain equivalent fractions.','paired-interest',at);
  const avoidanceBrief=buildLiveBrief(target,selectedLiveContext(avoiding,target,at),'Explain equivalent fractions.','paired-avoidance',at);
  expect(interestBrief.exampleContext).toMatchObject({interests:[{value:'cricket',evidenceId:'likes-cricket',scope:'global'}],avoidances:[]});
  expect(avoidanceBrief.exampleContext).toMatchObject({interests:[],avoidances:[{value:'cricket',evidenceId:'avoids-cricket',scope:'global'}]});
  expect(interestBrief.dossier.dimensions).toEqual(avoidanceBrief.dossier.dimensions);
 });
 it('carries paired preferences through drafting and semantic review into different released actions',async()=>{
  const seen:{interests:{value:string}[];avoidances:{value:string}[]}[]=[];
  const reviewed:{exampleContext:{interests:{value:string}[];avoidances:{value:string}[]};deliveryPreferences:{preferredPace:string;preferredStepSize:string}}[]=[];
  const reviewPass={status:'pass',checks:[{claim:'Equal parts represent equal shares.',check:'Both contexts preserve equal-sized parts and avoid a mastery claim.'}]};
  vi.stubGlobal('fetch',vi.fn(async(_url:unknown,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body));
   if(!body.stream){reviewed.push(JSON.parse(body.messages[1].content));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(reviewPass)}}]}),{headers:{'content-type':'application/json'}});}
   const providerContext=JSON.parse(body.messages[1].content);
   const examples=providerContext.teachingBrief.exampleContext;
   seen.push(examples);
   const usesCricket=examples.interests.some((item:{value:string})=>item.value.toLowerCase()==='cricket');
   const speech=usesCricket?'Two equal cricket overs can stand for equal parts of the match.':'Two equal cake slices can stand for equal parts of the whole.';
   return response({tutorPerformance:{actions:[{id:'context-example',kind:'say',speech,terms:[]}],handoff:'continue',newIdeaCount:1}});
  }));
  const interested=observe(createWorkspace(),[record('interest','cricket','likes-cricket'),record('pace','gentle','gentle-pace'),record('detail','small','small-steps')]);
  const avoiding=observe(createWorkspace(),[record('avoidance','cricket','avoids-cricket'),record('pace','brisk','brisk-pace')]);
  const input=(workspace:ReturnType<typeof createWorkspace>):LiveRequest=>({...request,instruction:'Explain equivalent fractions.',learnerContext:selectedLiveContext(workspace,target,at)});
  const collectReviewed=async(workspace:ReturnType<typeof createWorkspace>)=>{const events=[];for await(const event of streamLiveTurn({...gateway,qualityReview:true,reviewModel:'authored-reviewer',turnState:newKiroTurnState()},input(workspace),new AbortController().signal))events.push(event);return events;};
  const interestedEvents=await collectReviewed(interested);
  const avoidingEvents=await collectReviewed(avoiding);
  expect(seen).toMatchObject([
   {interests:[{value:'cricket'}],avoidances:[]},
   {interests:[],avoidances:[{value:'cricket'}]},
  ]);
  expect(reviewed.map(context=>context.deliveryPreferences)).toEqual([
   {preferredPace:'gentle',preferredStepSize:'small'},
   {preferredPace:'brisk',preferredStepSize:'normal'},
  ]);
  expect(reviewed.map(context=>context.exampleContext)).toMatchObject([
   {interests:[{value:'cricket'}],avoidances:[]},
   {interests:[],avoidances:[{value:'cricket'}]},
  ]);
  expect(interestedEvents.find(event=>event.event==='action')?.data.action).toMatchObject({speech:expect.stringContaining('cricket')});
  expect(avoidingEvents.find(event=>event.event==='action')?.data.action).toMatchObject({speech:expect.not.stringContaining('cricket')});
  expect([interestedEvents.at(-1),avoidingEvents.at(-1)]).toEqual([
   expect.objectContaining({event:'yield',data:expect.objectContaining({meta:expect.objectContaining({qualityReview:'reviewed-model-draft',reviewModel:'authored-reviewer'})})}),
   expect.objectContaining({event:'yield',data:expect.objectContaining({meta:expect.objectContaining({qualityReview:'reviewed-model-draft',reviewModel:'authored-reviewer'})})}),
  ]);
 });
 it('keeps an active avoidance authoritative across scope until the student retracts it',()=>{
  const globalAvoidance=record('avoidance','Cricket','global-avoidance');
  const topicInterest={...record('interest','cricket','topic-interest'),conceptId:target.id};
  const conflicted=observe(createWorkspace(),[globalAvoidance,topicInterest]);
  const conflictBrief=buildLiveBrief(target,selectedLiveContext(conflicted,target,at),'Explain equivalent fractions.','conflict',at);
  expect(conflictBrief.exampleContext).toMatchObject({interests:[],avoidances:[{value:'Cricket',evidenceId:'global-avoidance',scope:'global'}]});
  const retracted=observe(conflicted,[{version:1 as const,id:'retract-avoidance',conceptId:'global',sessionId:'paired-history',occurredAt:at.toISOString(),provenance:{actor:'student' as const,source:'student-setting'},kind:'retraction' as const,targetId:'global-avoidance',reason:'I am happy to use that context now.'}]);
  const retractedBrief=buildLiveBrief(target,selectedLiveContext(retracted,target,at),'Explain equivalent fractions.','retracted',at);
  expect(retractedBrief.exampleContext).toMatchObject({interests:[{value:'cricket',evidenceId:'topic-interest',scope:'topic'}],avoidances:[]});
 });
 it('stores only explicit confirmed example requests, including Hindi',()=>{
  const english=observeLiveSignal(createWorkspace(),target,'example-session',{id:'pref-en',kind:'preference',text:'Please use cricket examples.'},at);
  const hindi=observeLiveSignal(createWorkspace(),target,'example-session',{id:'pref-hi',kind:'preference',text:'क्रिकेट के उदाहरण इस्तेमाल मत करो'},at);
  const unconfirmed=observeLiveSignal(createWorkspace(),target,'example-session',{id:'pref-heard',kind:'preference',text:'Please use football examples.',recognition:{provider:'synthetic'}},at);
  expect(selectedLiveContext(english,target,at).observations).toContainEqual(expect.objectContaining({id:'pref-en',kind:'preference',setting:'interest',value:'cricket'}));
  expect(selectedLiveContext(hindi,target,at).observations).toContainEqual(expect.objectContaining({id:'pref-hi',kind:'preference',setting:'avoidance',value:'क्रिकेट'}));
  expect(selectedLiveContext(unconfirmed,target,at).observations).toContainEqual(expect.objectContaining({id:'pref-heard',kind:'reflection'}));
 });
});

describe('reviewed readiness decisions',()=>{
 const at=new Date('2026-12-23T12:00:00.000Z');
 const attempt=(id:string,assistance:'none'|'prompt'):Observation=>({
  version:1,id,conceptId:target.id,sessionId:'paired-readiness',occurredAt:at.toISOString(),
  provenance:{actor:'student',source:'checked-practice'},kind:'attempt',
  task:{itemId:id,familyId:'equal-parts',objectives:['procedure'],novelty:'familiar',noveltyBasis:'authored-task-map',rubricId:'equal-parts-rubric'},
  support:{hints:assistance==='none'?0:1,answerVisible:false,feedbackAlreadyGiven:false,assistance},
  response:{text:'4',steps:['Shared twelve equally between three groups.']},
  interpretation:{outcome:'correct',basis:'deterministic-check',reason:'The authored numeric check matched.'},
 });
 it('gives both semantic review paths only the normalized move for supported versus independent success',async()=>{
  const reviewed:{teachingDecision:{action:string;representation:string}}[]=[];
  const reviewPass={status:'pass',checks:[{claim:'The next move matches the bounded learner evidence.',check:'No mastery claim or private evidence ID is required.'}]};
  vi.stubGlobal('fetch',vi.fn(async(_url:unknown,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body));
   if(!body.stream){reviewed.push(JSON.parse(body.messages[1].content));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(reviewPass)}}]}),{headers:{'content-type':'application/json'}});}
   return response({tutorPerformance:{actions:[{id:'readiness-move',kind:'say',speech:'We can use the same equal-sharing idea for this next case.',terms:[]}],handoff:'continue',newIdeaCount:1}});
  }));
  const supported=observe(createWorkspace(),[attempt('supported-success','prompt')]);
  const independent=observe(createWorkspace(),[attempt('independent-success','none')]);
  const input=(workspace:ReturnType<typeof createWorkspace>):LiveRequest=>({...request,instruction:'Explain the next equal-sharing case.',learnerContext:selectedLiveContext(workspace,target,at)});
  const run=async(workspace:ReturnType<typeof createWorkspace>,expected:{action:string;representation:string},reviewMode?:'pipeline')=>{
   reviewed.length=0;
   for await(const _event of streamLiveTurn({...gateway,qualityReview:true,reviewModel:'authored-reviewer',turnState:newKiroTurnState(),...(reviewMode?{reviewMode}:{})},input(workspace),new AbortController().signal)){}
   expect(reviewed.length).toBeGreaterThan(0);
   for(const context of reviewed){
    expect(context.teachingDecision).toEqual(expected);
    expect(Object.keys(context.teachingDecision).sort()).toEqual(['action','representation']);
   }
   expect(JSON.stringify(reviewed.map(context=>context.teachingDecision))).not.toMatch(/supported-success|independent-success|rubric|answer/i);
  };
  for(const reviewMode of [undefined,'pipeline'] as const){
   await run(supported,{action:'fade-support',representation:'visual'},reviewMode);
   await run(independent,{action:'extend-example',representation:'visual'},reviewMode);
  }

 });
});

describe('session director continuation barrier',()=>{
 it('waits at an existing learner task without calling the provider or inventing another action',async()=>{
  const provider=vi.fn();vi.stubGlobal('fetch',provider);
  const events=await collect({...request,director:{version:1,revision:3,deliveredPrefixRevision:2,trigger:'continuation',floor:'learner',pendingTaskId:'task-1'}});
  expect(provider).not.toHaveBeenCalled();
  expect(events.filter(event=>event.event==='action')).toHaveLength(0);
  expect(events).toEqual([{event:'yield',data:expect.objectContaining({
   handoff:'await_answer',reason:'director-blocked',segmentComplete:true,
   contract:{directorVersion:1,directorRevision:3,deliveredPrefixRevision:2,floor:'learner',continuationBlockedBy:'pending-task'},
   meta:expect.objectContaining({actions:0,words:0,providerStages:[]}),
  })}]);
 });
});

describe('regressions taken from actual Claude teaching responses',()=>{
 it('rejects the recorded claim that the bottom number counts cuts',()=>{
  expect(()=>validateStreamAction(recorded.denominatorCuts,options)).toThrow(/counts equal parts/);
  expect(()=>validateStreamAction({id:'shorthand',kind:'say',speech:'Bottom counts the cut; top counts what is shaded.',terms:[]},options)).toThrow(/counts equal parts/);
 });
 it('allows the correct distinction without a new diagram',()=>{
  expect(()=>validateStreamAction({id:'parts',kind:'say',speech:'The bottom number counts the equal parts, not the cuts.',terms:[]},options)).not.toThrow();
 });
 it('rejects the recorded two-question silence reminder',()=>{
  expect(()=>validateStreamAction(recorded.multipleSmallerQuestions,options)).toThrow(/one smaller move/);
 });
 it('accepts a single smaller operation',()=>{
  expect(()=>validateStreamAction({...recorded.multipleSmallerQuestions,checkIn:{type:'next_step',smallerPrompt:'Point to one shaded piece.'}},options)).not.toThrow();
 });
 it('extracts exactly one repaired action from the recorded normal response envelope',()=>{
  expect(repairedActionFromText(recorded.wrappedRepair)).toMatchObject({id:'a1',kind:'say_write'});
 });
 it('rejects a repair containing several actions instead of choosing one arbitrarily',()=>{
  expect(()=>repairedActionFromText(JSON.stringify({tutorPerformance:{actions:[{kind:'say'},{kind:'ask'}]}}))).toThrow(/exactly one action/);
 });
 it('defines a word the learner asked about without forcing an unnatural name-last sentence',()=>{
  expect(()=>validateStreamAction(recorded.requestedFractionDefinition,{...options,studentRequest:'Teach me fractions.'})).not.toThrow();
  expect(()=>validateStreamAction(recorded.requestedFractionDefinition,options)).toThrow(/plain meaning comes before/);
 });
 it('grounds definition metadata in unchanged spoken words rather than rejecting the explanation for a paraphrased tag',()=>{
  const action=validateStreamAction(recorded.evaporationDefinition,options);
  expect(action.speech).toBe(recorded.evaporationDefinition.speech);
  expect(action.terms[0].meaning).toBe('Fast ones at the surface escape into the air');
  expect(action.terms[0].definedBy).toBe('is called evaporation');
 });
 it('does not silently accept a definition that was never spoken',()=>{
  const action={id:'bad',kind:'say',speech:'Look at this evaporation.',terms:[{term:'evaporation',meaning:'when fast surface molecules escape into the air',definedBy:'called evaporation'}]};
  expect(()=>validateStreamAction(action,options)).toThrow(/exact unique/);
 });
 it('grounds the observed requested name-first definition without changing speech',()=>{
  const candidate={id:'fraction',kind:'say',speech:'A fraction names a piece of something.',terms:[{term:'fraction',meaning:'a number that names a piece of a whole',definedBy:'piece of something'}]};
  const action=validateStreamAction(candidate,{...options,studentRequest:'Teach me fractions.'});
  expect(action.speech).toBe(candidate.speech);
  expect(action.terms[0]).toMatchObject({meaning:'a piece of something',definedBy:'A fraction names'});
  expect(()=>validateStreamAction(candidate,options)).toThrow(/plain meaning comes before/);
 });
 it('grounds the observed That is naming clause in its preceding explanation',()=>{
  const candidate={id:'evap',kind:'say',speech:'Water molecules are always moving. Fast ones at the surface can escape into the air. That is evaporation.',terms:[{term:'evaporation',meaning:'when fast surface molecules escape into the air',definedBy:'That is evaporation.'}]};
  const action=validateStreamAction(candidate,options);
  expect(action.speech).toBe(candidate.speech);
  expect(action.terms[0].meaning).toBe('Fast ones at the surface can escape into the air');
 });
 it('does not advertise a technical name absent from both speech and ink',()=>{
  const action=validateStreamAction(recorded.unusedTermDeclaration,{...options,knownTerms:['quadratic']});
  expect(action.speech).toBe(recorded.unusedTermDeclaration.speech);
  expect(action.terms).toEqual([]);
 });
 it('handles Hindi sentence boundaries and explains notation aloud when its meaning is supplied',()=>{
  const action=validateStreamAction(recorded.hindiDefinition,{...options,scriptLanguage:'hi',studentRequest:'मुझे भिन्न बिल्कुल नहीं आते। धीरे समझाओ।'});
  expect(action.speech).toBe(recorded.hindiDefinition.speech);
 });
 it('uses task vocabulary without labeling a student as understanding it, and preserves explicit unknowns',()=>{
  expect(requestVocabulary('I know current is charge per second. If a resistor transfers energy, why is current unchanged?')).toEqual(expect.arrayContaining(['current','charge','resistor']));
  expect(requestVocabulary('I know nothing about current or charge.')).toEqual([]);
  expect(requestVocabulary('What is current?')).toEqual([]);
 });
 it('does not turn ordinary current-value wording in a code trace into an electricity lesson',()=>{
  const candidate={id:'trace',kind:'say',speech:"Order matters. Python runs lines top to bottom. If y equals x comes first, y gets x's current value. Then x changes.",terms:[]};
  expect(()=>validateStreamAction(candidate,options)).not.toThrow();
  expect(()=>validateStreamAction({...candidate,speech:'The current flows through the wire.'},options)).toThrow(/define.*current/);
 });
 it('rejects the observed boiling simplification while allowing a correct surface/bubble contrast',()=>{
  const bad={id:'boiling',kind:'say',speech:'Boiling needs heat to make all molecules fast.',terms:[]};
  expect(()=>validateStreamAction(bad,options)).toThrow(/boiling does not make all molecules/);
  expect(()=>validateStreamAction({...bad,speech:'Evaporation happens at the surface. Boiling makes bubbles within the liquid.'},options)).not.toThrow();
 });
 it('rejects the final-spectrum claim that surface position gives molecules extra energy',()=>{
  const candidate={id:'surface',kind:'say',speech:'Molecules at the top have more energy than the rest.',terms:[]};
  expect(()=>validateStreamAction(candidate,options)).toThrow(/surface molecules are not all more energetic/);
  expect(()=>validateStreamAction({...candidate,speech:'Some molecules near the surface have enough energy to escape.'},options)).not.toThrow();
 });
 it('preserves multiplication and powers in spoken code questions while removing prose emphasis',()=>{
  const question=cleanActionSpeech({id:'check',kind:'ask',speech:'What value would x hold after x = x * 3, if x started as 5?'});
  expect(question.speech).toContain('x equals x times 3');
  expect(cleanActionSpeech(question).speech).toBe(question.speech);
  expect(cleanActionSpeech({kind:'say',speech:'Use **clear words** and *one* example. Then x ** 3.'}).speech).toBe('Use clear words and one example. Then x to the power 3.');
 });
});

describe('preserving a connected explanation through delivery',()=>{
 const first={id:'first',kind:'say',speech:'Every selected piece must stand for the same amount of the whole. Otherwise, counting pieces alone could hide a large difference in size.',terms:[]};
 it('honors a nested continue envelope without adding a generic quiz',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>response({tutorPerformance:{actions:[first],handoff:'continue',newIdeaCount:1}})));
  const events=await collect();
  expect(events.filter(event=>event.event==='action')).toHaveLength(1);
  expect(events.at(-1)?.data).toMatchObject({handoff:'continue',reason:'continue'});
 });
 it('waits without inventing a check when a complete thought has no explicit ending metadata',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>response({tutorPerformance:{actions:[first]}})));
  const events=await collect();
  expect(events.filter(event=>(event.data.action as any)?.kind==='ask')).toHaveLength(0);
  expect(events.at(-1)?.data.handoff).toBe('continue');
 });
 it('preserves the complete causal link that previously exceeded the tiny segment budget',async()=>{
  const long={id:'next',kind:'say',speech:'The amount in the selected pieces depends on their size, so we keep the size fixed when we count. If one selected piece is much bigger than the others, its share cannot be counted as the same sized part. That difference is why the counting needs equal parts.',terms:[]};
  const shortened={id:'next',kind:'say',speech:'Equal-sized pieces let each count stand for the same share.',terms:[]};
  const mock=vi.fn().mockResolvedValueOnce(response({tutorPerformance:{actions:[first,long]},handoff:'continue',newIdeaCount:1})).mockResolvedValueOnce(response({tutorPerformance:{actions:[shortened]}}));
  vi.stubGlobal('fetch',mock);const events=await collect();
  expect(mock).toHaveBeenCalledTimes(1);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([first.speech,long.speech]);
  expect(events.at(-1)?.data.meta).toMatchObject({repairedActions:0});
 });
});

