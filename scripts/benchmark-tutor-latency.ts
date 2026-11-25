import {mkdir,writeFile} from 'node:fs/promises';
import {createWorkspace,topicTarget,selectedLiveContext,readServerEvents} from '@tutango/core';
import {provider,streamLiveTurn,type LiveGateway,type LiveRequest} from '../services/api/src/whiteboard/live';
const gateway:LiveGateway={baseUrl:process.env.OMNIROUTE_BASE_URL!,apiKey:process.env.OMNIROUTE_API_KEY!,model:process.env.OMNIROUTE_TUTOR_MODEL!};
const target=topicTarget('Mathematics','Combining counters',6),workspace=createWorkspace();workspace.profile.grade=6;
const input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(workspace,target),action:'explain',instruction:'Use two small groups of counters. Show why combining the groups preserves the counters, without giving the final total. Ask me to try one next step.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]},renderer:{teachingCues:true}};
const results:Record<string,unknown>[]=[];
const save=()=>writeFile('outputs/live-integration/latency-benchmark.json',JSON.stringify({synthetic:true,generatedAt:new Date().toISOString(),model:gateway.model,caution:'Small sequential sample with uncontrolled gateway load; no student records or private prompt caching.',results},null,2));
await mkdir('outputs/live-integration',{recursive:true});
const began=performance.now();
try{
  const response=await provider(gateway,[{role:'system',content:'Reply only as JSON {"word":"hello"}.'},{role:'user',content:'Say hello.'}],true,AbortSignal.timeout(60000),128);
  let firstTokenMs:number|undefined;
  for await(const event of readServerEvents(response.body!)){
    if(event.data==='[DONE]')break;
    const data=JSON.parse(event.data);if(data.choices?.[0]?.delta?.content)firstTokenMs??=Math.round(performance.now()-began);
  }
  results.push({case:'tiny provider control',firstTokenMs,totalMs:Math.round(performance.now()-began)});
}catch(error){results.push({case:'tiny provider control',error:error instanceof Error?error.message:'failed'});}
await save();console.info(JSON.stringify(results.at(-1)));
for(const effort of [undefined,'low','none'] as const){
  const started=performance.now();
  try{
    let final:Record<string,unknown>|undefined;
    for await(const event of streamLiveTurn({...gateway,reasoningEffort:effort},input,AbortSignal.timeout(100000)))if(event.event==='yield')final=event.data;
    results.push({case:'full tutor / '+(effort??'gateway-default'),elapsedMs:Math.round(performance.now()-started),meta:final?.meta,reason:final?.reason});
  }catch(error){results.push({case:'full tutor / '+(effort??'gateway-default'),error:error instanceof Error?error.message:'failed'});}
  await save();console.info(JSON.stringify(results.at(-1)));
}
