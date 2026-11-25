import {createHash} from 'node:crypto';
export type TeacherRoute={baseUrl:string;apiKey:string;model:string};
export type HedgeOptions={alternate:TeacherRoute;afterMs:number;firstBeat:boolean};
export type TransportMetrics={requestMs?:number;headersMs?:number;firstContentMs?:number;proxyQueueMs?:number;hedged?:number;winner?:'primary'|'alternate';attempts?:number};
export function promptPrefixHash(system:string){return createHash('sha256').update(system).digest('hex');}
export function numericUsage(raw:any){
 const usage=raw?.usage??raw?.response?.usage??raw?.usageMetadata;
 if(!usage)return undefined;
 const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:undefined;
 return {inputTokens:number(usage.prompt_tokens??usage.input_tokens??usage.promptTokenCount),
  cachedTokens:number(usage.prompt_tokens_details?.cached_tokens??usage.input_tokens_details?.cached_tokens??usage.cache_read_input_tokens??usage.cached_tokens??usage.prompt_cache_hit_tokens??usage.cachedContentTokenCount),
  reasoningTokens:number(usage.completion_tokens_details?.reasoning_tokens??usage.output_tokens_details?.reasoning_tokens??usage.thoughtsTokenCount),
  outputTokens:number(usage.completion_tokens??usage.output_tokens??usage.candidatesTokenCount)};
}
export function reportedQueueMs(headers:Headers){
 for(const name of ['x-proxy-queue-ms','x-queue-time-ms']){const raw=headers.get(name);if(raw!==null&&raw.trim()!==''&&Number.isFinite(Number(raw))&&Number(raw)>=0)return Number(raw);}
 const match=/(?:^|,)\s*(?:proxy-queue|queue)\s*;\s*dur=([\d.]+)/i.exec(headers.get('server-timing')??'');return match?Number(match[1]):undefined;
}
function assertRoute(route:TeacherRoute){const url=new URL(route.baseUrl);if(url.username||url.password||url.search||url.hash||url.protocol!=='https:'&&!(url.protocol==='http:'&&(['127.0.0.1','localhost','[::1]'].includes(url.hostname)||process.env.NODE_ENV==='test'&&url.hostname==='provider.test')))throw Error('Teacher route must use HTTPS or loopback and contain no embedded credentials.');}
function hasContent(text:string){
 for(const line of text.split(/\r?\n/)){if(!line.startsWith('data:'))continue;let data:any;try{data=JSON.parse(line.slice(5).trim());}catch{continue;}if(data.error||data.type==='error'||data.type==='response.failed')throw Error('Teacher stream failed before content.');if(typeof data.choices?.[0]?.delta?.content==='string'&&data.choices[0].delta.content.trim().length||data.type==='response.output_text.delta'&&typeof data.delta==='string'&&data.delta.trim().length)return true;}
 return false;
}
/** Race first model CONTENT, not a fast HTTP handshake/heartbeat. Both routes use
 * the same model, tier and complete prompt. All winner content still validates.
 * No account discovery, automatic model substitution or unconfigured forwarding.
 */
export async function teacherRequest(primary:TeacherRoute,body:Record<string,any>,signal:AbortSignal,options:{hedge?:HedgeOptions;metrics?:TransportMetrics;headers?:Record<string,string>;endpoint?:'chat/completions'|'responses'}={}):Promise<Response>{
 assertRoute(primary);const hedge=options.hedge?.firstBeat?options.hedge:undefined;
 if(hedge){assertRoute(hedge.alternate);if(hedge.alternate.model!==primary.model)throw Error('Hedging requires the same explicitly configured teacher model.');if(!Number.isFinite(hedge.afterMs)||hedge.afterMs<100)throw Error('Invalid hedge threshold.');}
 const metrics=options.metrics??{},started=performance.now();metrics.attempts=1;metrics.requestMs=0;
 if(!hedge){
  signal.throwIfAborted();const response=await fetch(primary.baseUrl.replace(/\/$/,'')+'/'+(options.endpoint??'chat/completions'),{method:'POST',signal,
   headers:{'content-type':'application/json',authorization:'Bearer '+primary.apiKey,...options.headers},body:JSON.stringify(body)});
  metrics.winner='primary';metrics.headersMs=performance.now()-started;metrics.proxyQueueMs=reportedQueueMs(response.headers);return response;
 }
 const primaryAbort=new AbortController(),alternateAbort=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined,rejectAlternate:((reason:unknown)=>void)|undefined;
 const cancel=()=>{clearTimeout(timer);rejectAlternate?.(signal.reason??new DOMException('Cancelled','AbortError'));primaryAbort.abort(signal.reason);alternateAbort.abort(signal.reason);};signal.throwIfAborted();signal.addEventListener('abort',cancel,{once:true});
 const send=async(route:TeacherRoute,controller:AbortController,winner:'primary'|'alternate')=>{
  const response=await fetch(route.baseUrl.replace(/\/$/,'')+'/'+(options.endpoint??'chat/completions'),{method:'POST',signal:controller.signal,
   headers:{'content-type':'application/json',authorization:'Bearer '+route.apiKey,...options.headers},body:JSON.stringify(body)});
  const headersMs=performance.now()-started,queue=reportedQueueMs(response.headers);
  if(!response.ok||!response.body)return{response,controller,winner,headersMs,queue};
  if(!response.headers.get('content-type')?.includes('text/event-stream')){
   const text=await response.text();let document:any;try{document=JSON.parse(text);}catch{throw Error('Teacher route returned no model content.');}
   const content=document.choices?.[0]?.message?.content??document.output_text;
   if(text.length>2_000_000||document.error||typeof content!=='string'||!content.trim())throw Error('Teacher route returned no model content.');
   return{response:new Response(text,{status:response.status,statusText:response.statusText,headers:response.headers}),controller,winner,headersMs,queue};
  }
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];const decoder=new TextDecoder();let prefix='',done=false;
  try{
   while(!done&&!hasContent(prefix)){
    const next=await reader.read();done=next.done;if(next.value){chunks.push(next.value);prefix+=decoder.decode(next.value,{stream:!done});if(prefix.length>2_000_000)throw Error('Teacher prefix exceeded its limit.');}
   }
   if(!hasContent(prefix))throw Error('Teacher stream ended before content.');
  }catch(error){await reader.cancel().catch(()=>{});throw error;}
  const stream=new ReadableStream<Uint8Array>({start(output){for(const chunk of chunks)output.enqueue(chunk);if(done)output.close();},async pull(output){try{const next=await reader.read();if(next.done)output.close();else output.enqueue(next.value);}catch(error){output.error(error);}},cancel(reason){controller.abort(reason);return reader.cancel(reason).catch(()=>{});}});
  return{response:new Response(stream,{status:response.status,statusText:response.statusText,headers:response.headers}),controller,winner,headersMs,queue};
 };
 try{
  let result;
  if(!hedge)result=await send(primary,primaryAbort,'primary');
  else{
   const primaryPromise=send(primary,primaryAbort,'primary');
   const alternatePromise=new Promise<Awaited<ReturnType<typeof send>>>((resolve,reject)=>{
    rejectAlternate=reject;
    timer=setTimeout(()=>{metrics.hedged=1;metrics.attempts=2;void send(hedge.alternate,alternateAbort,'alternate').then(resolve,reject);},hedge.afterMs);
   });
   // Failed routes do not win just because they answered quickly.
   const checked=async(promise:ReturnType<typeof send>)=>{const value=await promise;if(!value.response.ok){await value.response.body?.cancel();throw Error('Teacher route HTTP '+value.response.status);}return value;};
   result=await Promise.any([checked(primaryPromise),checked(alternatePromise)]);
  }
  clearTimeout(timer);metrics.winner=result.winner;metrics.headersMs=result.headersMs;metrics.proxyQueueMs=result.queue;metrics.firstContentMs=hedge?performance.now()-started:undefined;
  (result.winner==='primary'?alternateAbort:primaryAbort).abort();
  // Disconnect remains connected to the WINNING body until consumed/cancelled.
  const reader=result.response.body?.getReader();
  if(!reader){signal.removeEventListener('abort',cancel);return result.response;}
  return new Response(new ReadableStream<Uint8Array>({async pull(output){try{const next=await reader.read();if(next.done){signal.removeEventListener('abort',cancel);output.close();}else output.enqueue(next.value);}catch(error){signal.removeEventListener('abort',cancel);output.error(error);}},cancel(reason){cancel();signal.removeEventListener('abort',cancel);return reader.cancel(reason).catch(()=>{});}}),{status:result.response.status,statusText:result.response.statusText,headers:result.response.headers});
 }catch(error){clearTimeout(timer);cancel();signal.removeEventListener('abort',cancel);throw error;}
}
