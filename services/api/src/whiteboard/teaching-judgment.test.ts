import {afterEach,describe,expect,it,vi} from 'vitest';
import {createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {streamLiveTurn,type LiveRequest} from './live';
import {newKiroTurnState} from './kiro-state';
import {prepareTeachingPlan} from './kiro-preparation';
import {TEACHING_JUDGMENT_POLICY} from './teaching-judgment';

afterEach(()=>vi.unstubAllGlobals());
const target=topicTarget('Mathematics','Zero product property',11);
const request=(instruction:string):LiveRequest=>({grantId:crypto.randomUUID(),target,
 learnerContext:selectedLiveContext(createWorkspace(),target),instruction,action:'explain',
 board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[],learnerTurnId:crypto.randomUUID()}});
const config={baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-only',model:'authored-teacher',reviewModel:'authored-reviewer',
 kiro:{prompt:true,allowContinue:true,responseAdaptation:true,contextScope:'current' as const}};
const action={id:'proof',kind:'say',terms:[],speech:'If the first real factor is nonzero, divide the equality by it. The other factor must be zero.'};
const ask={id:'try',kind:'ask',speech:'What can you conclude from a product of two real numbers being zero?',terms:[],
 checkIn:{type:'explain_back',smallerPrompt:'Consider a nonzero first factor.'}};
const pass={status:'pass',checks:[{claim:'A nonzero real factor has an inverse.',check:'Division by that factor preserves the equality to zero.'}]};
const response=(value:unknown)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}]}),{headers:{'content-type':'application/json'}});
const draft=(actions:unknown[],handoff='continue',newIdeaCount?:number)=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({tutorPerformance:{actions},handoff,newIdeaCount})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
async function collect(input:LiveRequest,options:Record<string,unknown>={}){
 const events=[];for await(const event of streamLiveTurn({...config,turnState:newKiroTurnState(),...options},input,new AbortController().signal))events.push(event);return events;
}
function assertShared(calls:any[]){
 for(const call of calls){const system=call.messages[0].content as string;expect(system).toContain(TEACHING_JUDGMENT_POLICY);
  expect(system.split('TEACHING CHOICES v2')).toHaveLength(2);}
}

describe('one teaching-choice contract across model stages',()=>{
 it.each(['segment','pipeline'] as const)('preserves a requested formal explanation through %s review without adding tasks or changing evidence',async reviewMode=>{
  const calls:any[]=[],input=request('Give a formal justification. No analogy or quiz.'),before=structuredClone(input);
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);return body.stream?draft([action]):response(pass);}));
  const events=await collect(input,{reviewMode});assertShared(calls);
  expect(calls[0].model).toBe(config.model);expect(calls.slice(1).every(call=>call.model===config.reviewModel)).toBe(true);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([action.speech]);
  expect(events.at(-1)?.data.handoff).toBe('continue');expect(input).toEqual(before);
 });
 it('retains a real unanswered task instead of adding an illustrative answer',async()=>{
  const calls:any[]=[],input=request('Let me try a question on my own. Keep the answer hidden.');
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);return body.stream?draft([ask],'await_answer'):response(pass);}));
  const events=await collect(input);assertShared(calls);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).kind)).toEqual(['ask']);
  expect(events.at(-1)?.data.handoff).toBe('await_answer');
 });
 it('uses the same choice boundary in private planning and independent plan review',async()=>{
  const calls:any[]=[],input=request('Give a formal justification. No analogy or quiz.'),before=structuredClone(input);
  const plan={goals:['Justify the real-number implication'],representations:[],misconceptions:[],nextTeachingMoves:['Separate zero and nonzero cases'],assessmentOpportunities:[]};
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);return response(calls.length===1?plan:pass);}));
  expect(await prepareTeachingPlan({...config,planningModel:'authored-planner'},input,new AbortController().signal)).toEqual(plan);
  assertShared(calls);expect(calls.map(call=>call.model)).toEqual(['authored-planner',config.reviewModel]);expect(input).toEqual(before);
  expect(calls[0].messages[0].content).not.toContain('tutorPerformance.actions FIRST');
 });
 it('keeps targeted repair on its single-action schema while carrying the shared teaching purpose',async()=>{
  const calls:any[]=[];
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);
   return body.stream?draft([{...action,kind:'unsupported-action'}]):response(action);
  }));
  const events=await collect(request('Give a formal justification. No analogy or quiz.'),{qualityReview:false});assertShared(calls);
  expect(calls).toHaveLength(2);expect(calls[1].messages[0].content).toMatch(/^Repair one action\./);
  expect(JSON.parse(calls[1].messages[1].content).candidate.id).toBe(action.id);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([action.speech]);
 });
 it('keeps stylistic freedom through generation, validation and review',async()=>{
  const calls:any[]=[];const input=request('I already know fields. Explain directly in your own words. No quiz.');
  const speech='Since you already know fields, use the multiplicative inverse of the nonzero factor. Therefore the other factor is zero.';
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);return body.stream?draft([{...action,speech}],'continue',2):response(pass);}));
  const events=await collect(input);expect(calls).toHaveLength(2);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([speech]);
  const generated=JSON.parse(calls[0].messages[1].content),reviewed=JSON.parse(calls[1].messages[1].content);
  expect(generated).not.toHaveProperty('pacingTarget');expect(reviewed).not.toHaveProperty('styleHints');
  expect(reviewed.actualLearnerContext).toEqual(input.learnerContext);
  expect(calls[0].messages[0].content).not.toMatch(/one light touch every five turns|older student sitting|Prefer 2-4/);
 });
 it('carries learner-view continuity outcomes through drafting and semantic review without prescribing a script',async()=>{
  const calls:any[]=[],prior=[{speaker:'tutor',text:'A nonzero factor can be undone by multiplying by its inverse.',delivered:true}],input={...request('The division step lost me. Go slowly and connect it to what you just explained.'),lessonContext:{knownTerms:[],conversation:prior,learnerTurnId:crypto.randomUUID()}};
  const tailored={...action,speech:'The key is why division is allowed here: a nonzero real factor has an inverse, so multiplying both sides by that inverse leaves the other factor equal to zero.'};
  let reviewed=false;
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);calls.push(body);
   if(body.stream)return draft([{...action,speech:'Great question! Just divide by the first factor.'}]);
   if(!reviewed){reviewed=true;return response({status:'revise',edits:[{id:action.id,speech:tailored.speech}],handoff:'continue',checks:pass.checks});}
   return response(pass);
  }));
  const events=await collect(input);assertShared(calls);
  expect(calls).toHaveLength(2);
  for(const call of calls){const system=call.messages[0].content as string;
   expect(system).toContain('exact difficulty or request');
   expect(system).toContain('what they just tried, heard or understood');
   expect(system).toContain('pace, detail and language register naturally');
   expect(system).toContain('specific and useful to this moment');
   expect(system).toContain('not required phrases, a response sequence or a style checklist');
  }
  const generatedContext=JSON.parse(calls[0].messages[1].content),reviewedContext=JSON.parse(calls[1].messages[1].content);
  expect(generatedContext.actuallyDeliveredContext.conversation).toEqual(prior);
  expect(reviewedContext.studentRequest).toBe(input.instruction);
  expect(reviewedContext.actuallyDelivered).toEqual(prior);
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([tailored.speech]);
 });

 it.each(['segment','pipeline'] as const)('requires a new connection after repeated confusion through %s review',async reviewMode=>{
  const prior=[{speaker:'tutor',text:'Because the first factor is nonzero, divide both sides by it.',delivered:true}],state=newKiroTurnState();
  state.task=target.id+':topic';state.idkCountOnTask=1;
  const input={...request("I still don't understand. Show me a different connection."),lessonContext:{knownTerms:[],conversation:prior,learnerTurnId:crypto.randomUUID()}};
  const changed={...action,speech:'Use the reciprocal as an undo operation: multiplying both sides by the inverse of the nonzero factor turns that factor into 1, leaving the other factor equal to zero.'};
  const reviewContexts:any[]=[];
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(init.body);
   if(body.stream)return draft([{...action,speech:'Since the first factor is nonzero, divide by it, so the other factor is zero.'}]);
   reviewContexts.push(JSON.parse(body.messages[1].content));
   return response(reviewContexts.length===1?{status:'revise',edits:[{id:action.id,speech:changed.speech}],handoff:'continue',checks:pass.checks}:pass);
  }));
  const events=await collect(input,{reviewMode,turnState:state});
  expect(reviewContexts.length).toBeGreaterThanOrEqual(1);
  for(const context of reviewContexts){expect(context.repeatedConfusion).toBe(2);expect(context.actuallyDelivered).toEqual(prior);}
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([changed.speech]);
 });

});
