import {afterEach,describe,it,expect,vi} from 'vitest';
import {createWorkspace,observe,selectedLiveContext,topicTarget} from '@tutango/core';
import {prepareTeachingPlan,preparationBasis} from './kiro-preparation';
import type {LiveRequest} from './live';
const target=topicTarget('Science','Mass in a sealed bottle',10);
const input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Explain the trapped gas.',board:{objects:[],snapshot:''},lessonContext:{conversation:[],knownTerms:[]}};
const plan={goals:['Compare the sealed total before and after'],representations:['Bottle and trapped gas on one scale'],misconceptions:['Gas has no mass'],nextTeachingMoves:['Explain what the scale includes'],assessmentOpportunities:['Ask what changes when the lid opens']};
const config={baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'live-teacher',planningModel:'deep-planner',reviewModel:'independent-reviewer'};
const response=(value:unknown)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}]}),{headers:{'content-type':'application/json'}});
afterEach(()=>vi.unstubAllGlobals());
describe('private planning retains reasoning and actual evidence',()=>{
 it('uses the configured deep planner and independent reviewer without changing coverage or evidence',async()=>{
  const calls:any[]=[],before=structuredClone(input);vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{calls.push(JSON.parse(options.body));return response(calls.length===1?plan:{status:'pass',checks:[{claim:'Trapped gas is part of the weighed total',check:'No matter crosses the sealed boundary.'}]});}));
  expect(await prepareTeachingPlan(config,input,new AbortController().signal)).toEqual(plan);expect(calls.map(call=>call.model)).toEqual(['deep-planner','independent-reviewer']);expect(input).toEqual(before);expect(calls[0].messages[0].content).toContain('PRIVATE PLANNING ONLY');expect(JSON.parse(calls[1].messages[1].content).evidence.learnerContext).toEqual(input.learnerContext);
 });
 it('holds plans without concrete independent checks and cancels without a provider call',async()=>{
  let count=0;const fetch=vi.fn(async()=>response(count++===0?plan:{status:'pass'}));vi.stubGlobal('fetch',fetch);await expect(prepareTeachingPlan(config,input,new AbortController().signal)).rejects.toThrow();fetch.mockClear();const controller=new AbortController();controller.abort();await expect(prepareTeachingPlan(config,input,controller.signal)).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();
 });
 it('reuses a reviewed lesson strategy across the next request but invalidates changed evidence or target',()=>{
  const before=preparationBasis(input);
  expect(preparationBasis({...input,instruction:'Now compare the open and sealed bottle.'})).toBe(before);
  expect(preparationBasis({...input,action:'annotation_explain'})).toBe(before);
  expect(preparationBasis({...input,target:{...target,topic:'A changed topic'}})).not.toBe(before);
  expect(preparationBasis({...input,lessonContext:{...input.lessonContext,conversation:[{speaker:'student',text:'The gas escaped.',at:new Date().toISOString()}]}})).not.toBe(before);
  const changed=structuredClone(input);changed.learnerContext.profile.language='hi';expect(preparationBasis(changed)).not.toBe(before);
 });
 it('gives planner and reviewer the same bounded learner-authored example context',async()=>{
  const observedAt=new Date(),calls:any[]=[];
  const withPreference=(setting:'interest'|'avoidance')=>{
   const workspace=observe(createWorkspace(),[{version:1 as const,id:`example-${setting}`,conceptId:'global',sessionId:'preparation-context',occurredAt:observedAt.toISOString(),provenance:{actor:'student' as const,source:'student-setting'},kind:'preference' as const,setting,value:'cricket'}]);
   return {...input,grantId:crypto.randomUUID(),learnerContext:selectedLiveContext(workspace,target,observedAt)};
  };
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{const body=JSON.parse(options.body);calls.push(body);return response(body.model==='independent-reviewer'?{status:'pass',checks:[{claim:'The example boundary is preserved.',check:'Avoidances remain mandatory and interests remain optional.'}]}:plan);}));
  await prepareTeachingPlan(config,withPreference('interest'),new AbortController().signal);
  await prepareTeachingPlan(config,withPreference('avoidance'),new AbortController().signal);
  expect(calls.map(call=>JSON.parse(call.messages[1].content).evidence.exampleContext)).toMatchObject([
   {interests:[{value:'cricket',evidenceId:'example-interest',scope:'global'}],avoidances:[]},
   {interests:[{value:'cricket',evidenceId:'example-interest',scope:'global'}],avoidances:[]},
   {interests:[],avoidances:[{value:'cricket',evidenceId:'example-avoidance',scope:'global'}]},
   {interests:[],avoidances:[{value:'cricket',evidenceId:'example-avoidance',scope:'global'}]},
  ]);
 });

});
