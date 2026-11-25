import {afterEach,describe,it,expect,vi} from 'vitest';
import {teacherRequest,numericUsage,reportedQueueMs,promptPrefixHash,type TransportMetrics} from './tutor-transport.js';
const primary={baseUrl:'https://primary.test/v1',apiKey:'primary-private',model:'same-teacher'},alternate={baseUrl:'https://alternate.test/v1',apiKey:'alternate-private',model:'same-teacher'};
const body={model:'same-teacher',stream:true,reasoning_effort:'high',messages:[{role:'system',content:'Complete persona, explanation, assessment and source policy.'},{role:'user',content:'Synthetic current task.'}]};
const sse=(text:string)=>new Response('data: '+JSON.stringify({choices:[{delta:{content:text}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('same-quality first-beat transport',()=>{
 it('keeps native cancellation and exact request content when hedging is off',async()=>{
  const fetch=vi.fn(async(_url:unknown,_options:any)=>sse('hello'));vi.stubGlobal('fetch',fetch);const signal=new AbortController();
  const metrics:TransportMetrics={};const response=await teacherRequest(primary,body,signal.signal,{metrics});
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(body);expect(fetch.mock.calls[0][1].signal).toBe(signal.signal);expect(await response.text()).toContain('hello');expect(metrics.winner).toBe('primary');
 });
 it('does not duplicate a fast first response',async()=>{
  vi.useFakeTimers();const fetch=vi.fn(async()=>sse('early'));vi.stubGlobal('fetch',fetch);const metrics:TransportMetrics={};
  const response=await teacherRequest(primary,body,new AbortController().signal,{hedge:{alternate,afterMs:1000,firstBeat:true},metrics});
  await vi.advanceTimersByTimeAsync(1500);expect(fetch).toHaveBeenCalledOnce();expect(await response.text()).toContain('early');expect(metrics.hedged).toBeUndefined();
 });
 it('hedges model content rather than early HTTP headers and cancels the losing account',async()=>{
  vi.useFakeTimers();let loser:AbortSignal|undefined;const fetch=vi.fn(async(url,options)=>{
   if(String(url).includes('alternate'))return sse('winning thought');loser=options.signal;
   return new Response(new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode(': heartbeat\n\ndata: '+JSON.stringify({choices:[{delta:{content:'  '}}]})+'\n\n'));options.signal.addEventListener('abort',()=>controller.error(new DOMException('Cancelled','AbortError')),{once:true});}}),{headers:{'content-type':'text/event-stream'}});
  });vi.stubGlobal('fetch',fetch);const metrics:TransportMetrics={};
  const pending=teacherRequest(primary,body,new AbortController().signal,{hedge:{alternate,afterMs:1000,firstBeat:true},metrics});
  await vi.advanceTimersByTimeAsync(999);expect(fetch).toHaveBeenCalledOnce();await vi.advanceTimersByTimeAsync(1);
  const response=await pending;expect(await response.text()).toContain('winning thought');expect(loser?.aborted).toBe(true);expect(metrics).toMatchObject({hedged:1,winner:'alternate',attempts:2});
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual(body);
 });
 it('never substitutes a different model or hedges a continuation',async()=>{
  const fetch=vi.fn(async()=>sse('same teacher'));vi.stubGlobal('fetch',fetch);
  await expect(teacherRequest(primary,body,new AbortController().signal,{hedge:{alternate:{...alternate,model:'cheap-teacher'},afterMs:1000,firstBeat:true}})).rejects.toThrow('same explicitly configured');
  expect(fetch).not.toHaveBeenCalled();const response=await teacherRequest(primary,body,new AbortController().signal,{hedge:{alternate,afterMs:100,firstBeat:false}});await response.text();expect(fetch).toHaveBeenCalledOnce();
 });
 it('does not let a fast empty JSON response defeat a healthy alternate',async()=>{
  vi.useFakeTimers();vi.stubGlobal('fetch',vi.fn(async url=>new Response(JSON.stringify(String(url).includes('alternate')?{choices:[{message:{content:'A complete checked candidate.'}}]}:{error:{message:'busy'}}),{headers:{'content-type':'application/json'}})));
  const metrics:TransportMetrics={},pending=teacherRequest(primary,body,new AbortController().signal,{hedge:{alternate,afterMs:100,firstBeat:true},metrics});await vi.advanceTimersByTimeAsync(100);const response=await pending;
  expect((await response.json()).choices[0].message.content).toBe('A complete checked candidate.');expect(metrics.winner).toBe('alternate');
 });
 it('does not launch an alternate after student cancellation',async()=>{
  vi.useFakeTimers();const controller=new AbortController(),fetch=vi.fn((_url,options)=>new Promise<Response>((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true})));vi.stubGlobal('fetch',fetch);
  const pending=teacherRequest(primary,body,controller.signal,{hedge:{alternate,afterMs:1000,firstBeat:true}});const rejected=expect(pending).rejects.toThrow();controller.abort();await vi.advanceTimersByTimeAsync(2000);await rejected;expect(fetch).toHaveBeenCalledOnce();
 });
 it('keeps unreported cache/queue measurements unknown and reads supported native usage shapes',()=>{
  expect(numericUsage({usage:{prompt_tokens:12}})?.cachedTokens).toBeUndefined();expect(numericUsage({usage:{prompt_tokens:12,prompt_tokens_details:{cached_tokens:0}}})?.cachedTokens).toBe(0);
  expect(numericUsage({usage:{input_tokens:8,cache_read_input_tokens:10}})?.cachedTokens).toBe(10);
  expect(reportedQueueMs(new Headers())).toBeUndefined();expect(reportedQueueMs(new Headers({'server-timing':'queue;dur=12.5'}))).toBe(12.5);
  expect(promptPrefixHash('static')).toBe(promptPrefixHash('static'));expect(promptPrefixHash('static')).not.toBe(promptPrefixHash('changed'));
 });
});
