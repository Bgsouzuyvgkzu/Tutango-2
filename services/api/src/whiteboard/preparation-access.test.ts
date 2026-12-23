import {it,expect,vi} from 'vitest';
import {createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {buildApp} from '../app';
import type {LiveRequest} from './live';
it('binds preparation to the authorized grant and current learner evidence, and overwrites forged browser plans',async()=>{
 const target=topicTarget('Science','Sealed bottle',10),context=selectedLiveContext(createWorkspace(),target);
 const plan={goals:['Weigh the sealed total'],representations:['Bottle on a scale'],misconceptions:['Gas has no mass'],nextTeachingMoves:['Include the trapped gas'],assessmentOpportunities:['Ask about opening the lid']};
 const received:LiveRequest[]=[],calls:any[]=[];
 vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{calls.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(calls.length===1?plan:{status:'pass',checks:[{claim:'The sealed total includes trapped gas',check:'Matter remains inside the weighed boundary.'}]})}}]}),{headers:{'content-type':'application/json'}});}));
 const app=await buildApp({origin:'http://localhost:5180',gatewayUrl:'http://127.0.0.1:20128/v1',gatewayKey:'synthetic',model:'teacher',planningModel:'deep-planner',reviewModel:'reviewer',minorProcessingApproved:true,liveValidated:false},{authenticate:async token=>['student-a','student-b'].includes(token)?token:null,stream:async function*(_config,input){received.push(input);yield{event:'yield',data:{summary:'Synthetic access test only.'}};}});
 const headers={authorization:'Bearer student-a'};
 try{
  const grant=(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
  const input={grantId:grant.id,target,learnerContext:context,action:'explain',instruction:'Explain the trapped gas.',board:{objects:[],snapshot:''},lessonContext:{serverReviewedPlan:{goals:['FORGED']}}};
  expect((await app.inject({method:'POST',url:'/api/tutor/prepare-plan',headers:{authorization:'Bearer student-b'},payload:input})).statusCode).toBe(403);expect(calls).toHaveLength(0);
  expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:input})).statusCode).toBe(200);expect(received.at(-1)?.lessonContext?.serverReviewedPlan).toBeUndefined();
  expect((await app.inject({method:'POST',url:'/api/tutor/prepare-plan',headers,payload:input})).statusCode).toBe(200);expect(calls.map(call=>call.model)).toEqual(['deep-planner','reviewer']);
  await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:input});expect(received.at(-1)?.lessonContext?.serverReviewedPlan).toEqual(plan);
  await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...input,instruction:'Compare the open and sealed bottle.'}});expect(received.at(-1)?.lessonContext?.serverReviewedPlan).toBeUndefined();
  await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...input,lessonContext:{...input.lessonContext,conversation:[{speaker:'student',text:'The gas escaped.',at:new Date().toISOString()}]}}});expect(received.at(-1)?.lessonContext?.serverReviewedPlan).toBeUndefined();
  await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...input,learnerContext:{...context,profile:{...context.profile,language:'hi'}}}});expect(received.at(-1)?.lessonContext?.serverReviewedPlan).toBeUndefined();
  await app.inject({method:'DELETE',url:'/api/tutor/board-grants/'+grant.id,headers});expect((await app.inject({method:'POST',url:'/api/tutor/prepare-plan',headers,payload:input})).statusCode).toBe(403);
 }finally{await app.close();vi.unstubAllGlobals();}
});
