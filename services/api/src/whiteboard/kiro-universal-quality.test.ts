import {afterEach,describe,expect,it,vi} from 'vitest';
import {COHERENT_LIMITS,createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {streamLiveTurn,type LiveRequest} from './live';
import {newKiroTurnState} from './kiro-state';
import {validateStreamAction} from './whiteboard-action';
import {expandMixedAsk} from './kiro-action-sequence';

const target=topicTarget('Geography','Capital cities and evidence',8);
const request:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Explain the capital of Australia. No quiz.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]}};
const gateway={baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-only',model:'authored-review',turnState:newKiroTurnState()};
const action=(speech:string)=>({id:'point',kind:'say',speech,terms:[]});
const respond=(document:any)=>{if(document&&typeof document==='object'&&document.status&&!document.checks)document={...document,checks:[{claim:'Authored protocol fixture',check:'Controlled test verdict; not a factual model assessment.'}]};return new Response('data: '+JSON.stringify({choices:[{delta:{content:typeof document==='string'?document:JSON.stringify(document)}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});};
const draft=(speech:string)=>({tutorPerformance:{actions:[action(speech)]},handoff:'continue',newIdeaCount:1});
async function collect(input=request){const events=[];for await(const event of streamLiveTurn({...gateway,turnState:newKiroTurnState()},input,new AbortController().signal))events.push(event);return events;}
afterEach(()=>vi.unstubAllGlobals());

describe('subject-independent checking before learner exposure',()=>{
 it('separates an explanation from its learner task without losing any spoken content',()=>{
  const speech='A comparison only works when we use the same starting point. Changing that starting point can change the result, even if the operation stays the same. Try a new case: use the same starting point. Which result would you compare first?';
  const parts=expandMixedAsk({id:'mixed',kind:'ask',speech,checkIn:{type:'predict',smallerPrompt:'Choose one case.'}},COHERENT_LIMITS) as any[];
  expect(parts.map(part=>part.kind)).toEqual(['say','ask']);
  expect(parts.map(part=>part.speech).join(' ')).toBe(speech);
  expect(parts[0].checkIn).toBeUndefined();expect(parts[1].speech.split(/\s+/).length).toBeLessThanOrEqual(COHERENT_LIMITS.askWords);
 });
 it('does not turn a mislabeled explanatory statement into a compulsory learner question',()=>{
  const speech='The direction changes because the two starting conditions differ. That is the condition we need to keep track of.';
  const parts=expandMixedAsk({id:'statement',kind:'ask',speech,checkIn:{type:'predict',smallerPrompt:'Choose one.'}},COHERENT_LIMITS) as any[];
  expect(parts).toHaveLength(1);expect(parts[0].kind).toBe('say');expect(parts[0].speech).toBe(speech);expect(parts[0].checkIn).toBeUndefined();
 });
 it('reads isolated maths symbols without interpreting a Greek sentence as English',()=>{
  const {speech}=validateStreamAction({id:'symbol',kind:'say',speech:'When Δ is negative, no real root exists.',terms:[]},{questionBudget:1,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[],scriptLanguage:'en'});
  expect(speech).toBe('When delta is negative, no real root exists.');
  expect(()=>validateStreamAction({id:'foreign',kind:'say',speech:'Καλημέρα',terms:[]},{questionBudget:1,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[],scriptLanguage:'en'})).toThrow(/English and Hindi/);
 });
 it('accepts exactly one fenced review alongside provider commentary, and rejects ambiguous multiple objects',async()=>{
  const {readTeachingReview}=await import('./kiro-review');
  expect(readTeachingReview('Review complete.\n```json\n{"status":"pass","checks":[{"claim":"A concrete claim","check":"A checked premise"}]}\n```')).toMatchObject({status:'pass'});
  expect(()=>readTeachingReview('```json\n{"status":"pass"}\n```\n```json\n{"status":"pass"}\n```')).toThrow();
  expect(()=>readTeachingReview('{"status":"pass"}')).toThrow();
 });
 it('uses a checked fallback on the same gateway when the separate reviewer is rate limited',async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(respond(draft('Canberra is the national capital.'))).mockResolvedValueOnce(new Response('{}',{status:429,headers:{'retry-after':'1'}})).mockResolvedValueOnce(respond({status:'pass'}));
  vi.stubGlobal('fetch',fetch);const events=[];
  for await(const event of streamLiveTurn({...gateway,reviewModel:'synthetic-unavailable-reviewer'},request,new AbortController().signal))events.push(event);
  expect(fetch.mock.calls.map(call=>JSON.parse(call[1].body).model)).toEqual([gateway.model,'synthetic-unavailable-reviewer',gateway.model]);
  expect(events.at(-1)?.data.meta).toMatchObject({reviewFallback:true,reviewModel:gateway.model,reviewedClaims:1});
 });
 it('replaces an unrelated geography error before any draft is emitted',async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(respond(draft('Sydney is the capital of Australia.'))).mockResolvedValueOnce(respond({status:'revise',actions:[action('Canberra is the capital of Australia. Sydney is a different city.')],handoff:'continue'}));
  vi.stubGlobal('fetch',fetch);const events=await collect();
  expect(events.filter(e=>e.event==='action').map(e=>(e.data.action as any).speech)).toEqual(['Canberra is the capital of Australia. Sydney is a different city.']);
  expect(JSON.stringify(events)).not.toContain('Sydney is the capital');
  expect(events.at(-1)?.data.meta).toMatchObject({qualityReview:'revised-model-draft'});
  const review=JSON.parse(JSON.parse(fetch.mock.calls[1][1].body).messages[1].content);
  expect(review.studentRequest).toBe(request.instruction);
  expect(review.actions[0].speech).toContain('Sydney');
  expect(review.actionDefaults.block).toMatchObject({preferredWidth:520,preferredHeight:220,role:'note'});
 });
 it('does not expose an unchecked draft when its reviewer fails',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond(draft('A confident but unchecked explanation.'))).mockResolvedValueOnce(respond('invalid review')));
  const iterator=streamLiveTurn(gateway,request,new AbortController().signal);
  await expect(iterator.next()).rejects.toThrow();
 });
 it('repairs a review that approved two questions instead of exposing it or failing the entire explanation',async()=>{
  const ask={id:'question',kind:'ask',speech:'Which city did we name? What country is it in?',terms:[],checkIn:{type:'predict',smallerPrompt:'Name one city.'}};
  const fetch=vi.fn().mockResolvedValueOnce(respond({actions:[action('We named Canberra, the capital of Australia.'),ask],handoff:'await_answer'})).mockResolvedValueOnce(respond({status:'pass'})).mockResolvedValueOnce(respond({status:'revise',edits:[{id:'question',speech:'Which city did we name?'}],handoff:'await_answer'}));
  vi.stubGlobal('fetch',fetch);const events=await collect({...request,instruction:'Ask me one question.'});
  expect(fetch).toHaveBeenCalledTimes(3);
  expect((events.filter(event=>event.event==='action').at(-1)?.data.action as any).speech).toBe('Which city did we name?');
  expect(JSON.parse(JSON.parse(fetch.mock.calls[2][1].body).messages[1].content).repairProblem).toContain('stop immediately');
 });
 it('does not advance coverage from a draft that required a semantic rewrite',async()=>{
  const document={...draft('Sydney is the capital of Australia.'),planUpdate:{beats:[{id:1,idea:'Meaning',status:'done'},{id:2,idea:'Check the distinction',status:'current'}]}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond(document)).mockResolvedValueOnce(respond({status:'revise',edits:[{id:'point',speech:'Canberra is the capital of Australia. Sydney is a different city.'}],handoff:'continue'})));
  const events=await collect();
  expect((events.at(-1)?.data.lessonPlan as any).beats.map((beat:any)=>beat.status)).toEqual(['current','todo']);
 });
 it('keeps a novice request explicit and permits review to replace unexplained jargon',async()=>{
  const input={...request,instruction:'I know nothing about grammar. Show me why this sentence needs a verb.'};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond(draft('The predicate determines finite agreement.'))).mockResolvedValueOnce(respond({status:'revise',actions:[action('A sentence needs a word that tells us what happens or what something is. That word is a verb.')],handoff:'continue'})));
  const events=await collect(input);
  expect((events[0].data.action as any).speech).not.toContain('predicate');
 });
 it('keeps a requested explanation when the reviewer habitually appends an unwanted quiz',async()=>{
  const teaching=action('The same starting point makes the comparison meaningful because the measured change uses one reference.');
  const ask={id:'unwanted',kind:'ask',speech:'Which result changed? Why did it change?',checkIn:{type:'explain_back',smallerPrompt:'Choose one result.'}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond({actions:[teaching],handoff:'continue'})).mockResolvedValueOnce(respond({status:'revise',actions:[teaching,ask],handoff:'await_answer'})));
  const events=await collect({...request,instruction:'Please show the whole example. No questions.'});
  expect(events.filter(event=>event.event==='action').map(event=>(event.data.action as any).speech)).toEqual([teaching.speech]);
  expect(events.at(-1)?.data).toMatchObject({handoff:'continue'});expect(events.at(-1)?.data).not.toHaveProperty('checkIn');
 });
 it('accepts grounded longer board notes and missing cue tags without losing the explanation',()=>{
  const candidate={id:'example',kind:'say_write',speech:'The two cases differ because the starting conditions differ. Compare the same starting point before applying the rule.',terms:[],board:{blocks:[{type:'text',text:'Same starting condition → a fair comparison',style:'note',cue:{startAt:'not spoken',finishBy:'also absent'}}]}};
  const accepted=validateStreamAction(candidate,{questionBudget:1,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[]});
  expect(accepted.speech).toBe(candidate.speech);
  expect(accepted.board?.blocks[0].text).toBe(candidate.board.blocks[0].text);
  expect(accepted.board?.blocks[0].cue).toBeUndefined();
 });
 it('does not double-count tutor questions through the review stage',async()=>{
  const state=newKiroTurnState();state.asks=[true,false];
  const ask={id:'try',kind:'ask',speech:'Which city is the capital?',terms:[],checkIn:{type:'predict',smallerPrompt:'Choose one city.'}};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond({actions:[action('Canberra is the national capital.'),ask],handoff:'await_answer'})).mockResolvedValueOnce(respond({status:'pass'})));
  for await(const _ of streamLiveTurn({...gateway,turnState:state},{...request,instruction:'Ask me a question.'},new AbortController().signal)){}
  expect(state.asks).toEqual([true,false,true]);
 });
 it('rejects invalid replacement geometry rather than showing a revised but broken diagram',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(respond(draft('Compare the two shapes.'))).mockResolvedValueOnce(respond({status:'revise',handoff:'continue',actions:[{id:'broken',kind:'say_draw',speech:'Compare these shapes.',board:{blocks:[{type:'diagram',commands:[]}]}}]})));
  await expect(collect()).rejects.toThrow();
 });
});
