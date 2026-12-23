import {afterEach,describe,it,expect,vi} from 'vitest';
import {createWorkspace,observe,selectedLiveContext,topicTarget} from '@tutango/core';
import {streamLiveTurn,responseDeltas,type LiveRequest} from './live';
import {newKiroTurnState} from './kiro-state';
import {ReviewQueue} from './review-pipeline';
const target=topicTarget('Science','Mass in a sealed bottle',10),at=new Date('2026-12-23T12:00:00.000Z');
const workspace=observe(createWorkspace(),[{version:1 as const,id:'avoid-cricket',conceptId:'global',sessionId:'review-context',occurredAt:at.toISOString(),provenance:{actor:'student' as const,source:'student-setting'},kind:'preference' as const,setting:'avoidance' as const,value:'cricket'}]);
const input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(workspace,target,at),action:'explain',instruction:'Gas appears inside a sealed bottle. Explain, no quiz.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]}};
const first={id:'gas',kind:'say',speech:'Gas has mass and is still inside the sealed bottle.',terms:[],reviewBeatEnd:true};
const second={id:'lid',kind:'say',speech:'The lid keeps the gas inside, so the scale still weighs it.',terms:[]};
const config={baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'teacher',reviewModel:'reviewer',reviewMode:'pipeline' as const};
const pass={status:'pass',checks:[{claim:'The trapped gas has mass.',check:'The sealed container retains the gas within the weighed total.'}]};
const response=(document:unknown)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(document)}}]}),{headers:{'content-type':'application/json'}});
const draft=(actions:unknown[])=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({tutorPerformance:{actions},handoff:(actions.at(-1) as any)?.kind==='ask'?'await_answer':'continue',newIdeaCount:1})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
afterEach(()=>vi.unstubAllGlobals());
describe('review overlaps drafting without unchecked playback',()=>{
 it('completes at the explicit DONE marker without waiting for the proxy connection to close',async()=>{
  let cancelled=false;const response=new Response(new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{content:'A complete thought.'}}]})+'\n\ndata: [DONE]\n\n'));},cancel(){cancelled=true;}}),{headers:{'content-type':'text/event-stream'}});
  const pieces=[];for await(const value of responseDeltas(response,AbortSignal.timeout(1000)))pieces.push(value);
  expect(pieces).toEqual(['A complete thought.']);expect(cancelled).toBe(true);
 });
 it('delivers an independently checked first beat while the draft tail has not been produced',async()=>{
  let upstream:ReadableStreamDefaultController<Uint8Array>|undefined;const encoder=new TextEncoder(),reviews:any[]=[];
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{
   const body=JSON.parse(options.body);if(body.stream)return new Response(new ReadableStream({start(controller){upstream=controller;controller.enqueue(encoder.encode('data: '+JSON.stringify({choices:[{delta:{content:'{"tutorPerformance":{"actions":['+JSON.stringify(first)}}]})+'\n\n'));}}),{headers:{'content-type':'text/event-stream'}});
   reviews.push(JSON.parse(body.messages[1].content));return response(pass);
  }));
  const iterator=streamLiveTurn(config,input,new AbortController().signal);
  const early=await iterator.next();expect(early.value?.event).toBe('action');expect(early.value?.data.action).toMatchObject(first);expect(reviews).toHaveLength(1);
  upstream!.enqueue(encoder.encode('data: '+JSON.stringify({choices:[{delta:{content:','+JSON.stringify(second)+']},"handoff":"continue","newIdeaCount":1}'}}]})+'\n\ndata: [DONE]\n\n'));upstream!.close();
  const rest=[];for await(const event of iterator)rest.push(event);
  expect(rest.at(-1)?.data.meta).toMatchObject({qualityReview:'reviewed-beat-pipeline'});
  expect(reviews[1].approvedPrefix[0].speech).toBe(first.speech);expect(reviews.at(-1).finalAudit||reviews.at(-1).finalBatch).toBe(true);
 });
 it('propagates a review correction to later beats and retains the same reviewer and full learner context',async()=>{
  const contexts:any[]=[],models:string[]=[];let count=0;
  const corrected={...first,speech:'The closed bottle keeps the gas within the weighed total.'};
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{const body=JSON.parse(options.body);models.push(body.model);if(body.stream)return draft([first,second]);const context=JSON.parse(body.messages[1].content);contexts.push(context);return response(count++===0?{status:'revise',edits:[{id:first.id,speech:corrected.speech}],handoff:'continue',checks:pass.checks}:pass);}));
  const events=[];for await(const event of streamLiveTurn(config,input,new AbortController().signal))events.push(event);
  expect(events[0].data.action).toMatchObject(corrected);expect(contexts[1].approvedPrefix[0].speech).toBe(corrected.speech);
  expect(contexts[0].actualLearnerContext).toEqual(input.learnerContext);expect(contexts[0].exampleContext).toMatchObject({interests:[],avoidances:[{value:'cricket',evidenceId:'avoid-cricket',scope:'global'}]});expect(models[0]).toBe('teacher');expect(models.slice(1).every(model=>model==='reviewer')).toBe(true);expect(contexts.at(-1).finalBatch||contexts.at(-1).finalAudit).toBe(true);
 });
 it('does not emit or commit an unchecked explanation when the first review fails',async()=>{
  const state=newKiroTurnState(),before=structuredClone(state);vi.stubGlobal('fetch',vi.fn(async(_url,options)=>JSON.parse(options.body).stream?draft([first]):response({status:'pass'})));
  const iterator=streamLiveTurn({...config,turnState:state},input,new AbortController().signal);await expect(iterator.next()).rejects.toThrow();expect(state).toEqual(before);
 });
 it('repairs rhetorical metadata before release without confusing it with a real student task',async()=>{
  const thought={...first,speech:'Why does the scale still count the gas? The closed lid keeps it inside.'};let count=0;
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>JSON.parse(options.body).stream?draft([thought]):response(++count===1?pass:count===2?{status:'revise',edits:[{id:thought.id,rhetorical:true}],handoff:'continue',checks:pass.checks}:pass)));
  const events=[];for await(const event of streamLiveTurn(config,input,new AbortController().signal))events.push(event);
  expect(events[0].data.action).toMatchObject({speech:thought.speech,rhetorical:true});expect(events.at(-1)?.event).toBe('yield');
 });
 it('reviews a content-free Hindi acknowledgment with its following teaching thought rather than as an entire lesson',async()=>{
  const contexts:any[]=[];const greeting={...first,id:'greeting',reviewBeatEnd:false,speech:'बिल्कुल ठीक है — एकदम शुरू से चलते हैं, धीरे-धीरे।'};
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{const body=JSON.parse(options.body);if(body.stream)return draft([greeting,first]);contexts.push(JSON.parse(body.messages[1].content));return response(pass);}));
  const events=[];for await(const event of streamLiveTurn({...config,kiro:{languageGuard:false}},input,new AbortController().signal))events.push(event);
  expect(contexts[0].actions.map((action:any)=>action.id)).toEqual(['greeting',first.id]);expect(events[0].data.action).toMatchObject({speech:greeting.speech});expect(events.at(-1)?.event).toBe('yield');
 });
 it('combines the final question review with the full audit even when its terminal frame is still queued',async()=>{
  let release:()=>void=()=>{};const wait=new Promise<void>(resolve=>release=resolve),contexts:any[]=[];
  const question={id:'ask',kind:'ask',speech:'What changes if we open the lid?',terms:[],checkIn:{type:'predict',smallerPrompt:'Can gas leave now?'}};
  const value={...input,instruction:'Explain, then ask me one question.'};
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{const body=JSON.parse(options.body);if(body.stream)return draft([first,second,question]);contexts.push(JSON.parse(body.messages[1].content));if(contexts.length===1)await wait;return response(pass);}));
  const iterator=streamLiveTurn(config,value,new AbortController().signal),next=iterator.next();await vi.waitFor(()=>expect(contexts).toHaveLength(1));await new Promise(resolve=>setTimeout(resolve,10));release();await next;const rest=[];for await(const event of iterator)rest.push(event);
  expect(contexts).toHaveLength(2);expect(contexts[1].finalBatch).toBe(true);expect(rest.at(-1)?.data).toMatchObject({meta:{reviewCalls:2}});
 });
 it('does not allow a later patch to rewrite an approved prefix',async()=>{
  let count=0;vi.stubGlobal('fetch',vi.fn(async(_url,options)=>JSON.parse(options.body).stream?draft([first,second]):response(count++===0?pass:{status:'revise',edits:[{id:'gas',speech:'Replace the earlier speech.'}],handoff:'continue',checks:pass.checks})));
  const iterator=streamLiveTurn(config,input,new AbortController().signal);expect((await iterator.next()).value?.event).toBe('action');await expect(iterator.next()).rejects.toThrow('current id');
 });
 it('holds coverage and state when the whole-sequence audit finds an inconsistency',async()=>{
  const state=newKiroTurnState();let count=0;vi.stubGlobal('fetch',vi.fn(async(_url,options)=>JSON.parse(options.body).stream?draft([first]):response(count++===0?pass:{status:'revise',edits:[{id:'gas',speech:'Needs correction.'}],handoff:'continue',checks:pass.checks})));
  const iterator=streamLiveTurn({...config,turnState:state},input,new AbortController().signal);expect((await iterator.next()).value?.event).toBe('action');await expect(iterator.next()).rejects.toThrow('coverage remains unfinished');expect(state.turn).toBe(0);
 });
 it('cancellation wakes a bounded queue producer and consumer',async()=>{
  const queue=new ReviewQueue<number>(1);await queue.push(1);const blocked=queue.push(2);queue.close(new DOMException('Cancelled','AbortError'));await expect(blocked).rejects.toThrow('Cancelled');await expect(queue.next()).rejects.toThrow('Cancelled');
 });
});
