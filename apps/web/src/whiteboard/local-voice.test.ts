import {afterEach,describe,expect,it,vi} from 'vitest';
import {LocalVoiceClient,WorkerJobs,clearIdleVoice} from './local-voice';
const vad=vi.hoisted(()=>({options:null as any,destroy:vi.fn(async()=>{})}));
vi.mock('@ricky0123/vad-web',()=>({MicVAD:{new:vi.fn(async(options:any)=>{vad.options=options;return{start:async()=>{},destroy:vad.destroy};})}}));
afterEach(()=>{clearIdleVoice();vi.unstubAllGlobals();vi.useRealTimers();vad.destroy.mockClear();});
function setup(){
  const workers:any[]=[],sources:any[]=[];
  class FakeWorker {
    onmessage:any;onerror:any;terminate=vi.fn();messages:any[]=[];hold=false;
    constructor(){workers.push(this);}
    postMessage(message:any){
      this.messages.push(message);
      if(message.type==='cancel')return;
      if(this.hold&&message.type!=='warm')return;
      if(message.type==='stream'){
        queueMicrotask(()=>{this.onmessage?.({data:{id:message.id,type:'audio-chunk',text:message.text,samples:new Float32Array(96000),sampleRate:24000}});this.onmessage?.({data:{id:message.id,type:'complete'}});});return;
      }
      const reply=message.type==='generate'?{type:'audio',samples:new Float32Array(96000),sampleRate:24000}:message.type==='transcribe'?{type:'text',text:'Why is the amount unchanged?'}:{type:'ready'};
      queueMicrotask(()=>this.onmessage?.({data:{id:message.id,...reply}}));
    }
  }
  vi.stubGlobal('Worker',FakeWorker);
  const track={stop:vi.fn()},media=vi.fn(async()=>({getTracks:()=>[track]}));
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:media}});
  const audio={currentTime:0,resume:vi.fn(async()=>{}),close:vi.fn(async()=>{}),destination:{},
    createBuffer:(_c:number,n:number,rate:number)=>({duration:n/rate,copyToChannel:vi.fn()}),
    createBufferSource:()=>{const source={buffer:null as any,onended:null as any,connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn()};sources.push(source);return source;}};
  vi.stubGlobal('AudioContext',class{constructor(){return audio;}});
  vi.stubGlobal('window',{});
  const ui={status:vi.fn(),caption:vi.fn(),interrupt:vi.fn(),utterance:vi.fn()};
  return{client:new LocalVoiceClient(ui),ui,workers,sources,audio,media,track};
}
describe('local continuous voice lifecycle',()=>{
  it('reserves actual audio time for a question and drops the next whole sentence at the teaching cap',async()=>{
    const test=setup();await test.client.warm();test.client.beginTutorTurn('short-turn');test.workers[0].hold=true;
    const seconds=vi.fn(),budgetExceeded=vi.fn(),progress=vi.fn();
    const playing=test.client.speak('A complete idea. A second sentence.',{seconds,budgetExceeded,progress});
    await vi.waitFor(()=>expect(test.workers[0].messages.some((m:any)=>m.type==='stream')).toBe(true));
    const request=test.workers[0].messages.at(-1);
    for(const [text,duration] of [['A complete idea.',20],['A second sentence.',17]] as const)test.workers[0].onmessage({data:{id:request.id,type:'audio-chunk',text,samples:new Float32Array(24000*duration),sampleRate:24000}});
    test.workers[0].onmessage({data:{id:request.id,type:'complete'}});
    await vi.waitFor(()=>expect(test.sources).toHaveLength(1));test.sources[0].onended();await playing;
    expect(test.sources).toHaveLength(1);expect(seconds).toHaveBeenLastCalledWith(20);expect(budgetExceeded).toHaveBeenCalledExactlyOnceWith('A complete idea.');
    expect(progress).not.toHaveBeenCalledWith('A complete idea. A second sentence.',true);
    const question=test.client.speak('What changes?',{checkIn:true,seconds});
    await vi.waitFor(()=>expect(test.workers[0].messages.at(-1).text).toBe('What changes?'));
    const ask=test.workers[0].messages.at(-1);test.workers[0].onmessage({data:{id:ask.id,type:'audio-chunk',text:'What changes?',samples:new Float32Array(240000),sampleRate:24000}});test.workers[0].onmessage({data:{id:ask.id,type:'complete'}});
    await vi.waitFor(()=>expect(test.sources).toHaveLength(2));test.sources[1].onended();await question;
    expect(seconds).toHaveBeenLastCalledWith(10);test.client.stop();
  });
  it('plays the first streamed sentence before synthesis completes and preserves only heard sentences on interruption',async()=>{
    const test=setup();await test.client.start();test.workers[0].hold=true;
    const progress=vi.fn(),start=vi.fn();
    const playing=test.client.speak('First sentence. Second sentence.',{progress,start});
    await vi.waitFor(()=>expect(test.workers[0].messages.some((m:any)=>m.type==='stream')).toBe(true));
    const request=test.workers[0].messages.at(-1);
    test.workers[0].onmessage({data:{id:request.id,type:'audio-chunk',text:'First sentence.',samples:new Float32Array(48000),sampleRate:24000}});
    await vi.waitFor(()=>expect(test.sources).toHaveLength(1));expect(start).toHaveBeenCalledOnce();
    test.audio.currentTime=2;test.sources[0].onended();
    await Promise.resolve();await Promise.resolve();
    expect(progress).toHaveBeenLastCalledWith('First sentence.',false);
    test.client.cancelSpeech();await playing;
    expect(progress).toHaveBeenLastCalledWith('First sentence.',false,true);
    test.workers[0].onmessage({data:{id:request.id,type:'audio-chunk',text:'Second sentence.',samples:new Float32Array(48000),sampleRate:24000}});
    test.workers[0].onmessage({data:{id:request.id,type:'complete'}});
    expect(test.sources).toHaveLength(1);expect(progress).not.toHaveBeenCalledWith('First sentence. Second sentence.',true);test.client.stop();
  });
  it('plays successive PCM sentences in order and completes the full original narration once',async()=>{
    const test=setup();await test.client.warm();test.workers[0].hold=true;
    const progress=vi.fn(),start=vi.fn(),playing=test.client.speak('One two. Three four.',{progress,start});
    await vi.waitFor(()=>expect(test.workers[0].messages.some((m:any)=>m.type==='stream')).toBe(true));
    const request=test.workers[0].messages.at(-1);
    for(const text of ['One two.','Three four.'])test.workers[0].onmessage({data:{id:request.id,type:'audio-chunk',text,samples:new Float32Array(48000),sampleRate:24000}});
    test.workers[0].onmessage({data:{id:request.id,type:'complete'}});
    await vi.waitFor(()=>expect(test.sources).toHaveLength(1));test.sources[0].onended();
    await vi.waitFor(()=>expect(test.sources).toHaveLength(2));test.sources[1].onended();await playing;
    expect(start).toHaveBeenCalledOnce();expect(start).toHaveBeenCalledWith(4);
    expect(progress.mock.calls.filter(call=>call[1]===true)).toEqual([['One two. Three four.',true]]);test.client.stop();
  });
  it('starts drawing only at actual audio start and stops it on voice activity',async()=>{
    const test=setup();await test.client.start();
    const start=vi.fn(),progress=vi.fn();
    const playing=test.client.speak('One two three four five six',{start,progress});
    await vi.waitFor(()=>expect(test.sources).toHaveLength(1));
    expect(start).toHaveBeenCalledWith(4);
    test.audio.currentTime=2;
    vad.options.onSpeechStart();await playing;
    expect(test.sources[0].stop).toHaveBeenCalledOnce();
    expect(test.ui.interrupt).toHaveBeenCalledOnce();
    expect(progress).toHaveBeenLastCalledWith('One two three',false,true);
    test.sources[0].onended?.();expect(progress).not.toHaveBeenCalledWith('One two three four five six',true);
    test.client.stop();expect(test.track.stop).toHaveBeenCalledOnce();expect(vad.destroy).toHaveBeenCalledOnce();
  });
  it('discards cancelled synthesis and late worker results without playing them',async()=>{
    const test=setup();await test.client.warm();await Promise.resolve();
    test.workers[0].hold=true;
    const speech=test.client.speak('A different thought that has not played yet.');
    const assertion=expect(speech).rejects.toMatchObject({name:'AbortError'});
    await vi.waitFor(()=>expect(test.workers[0].messages.some((m:any)=>m.text?.startsWith('A different'))).toBe(true));
    const request=test.workers[0].messages.at(-1);
    test.client.cancelSpeech();
    test.workers[0].onmessage({data:{id:request.id,type:'audio',samples:new Float32Array(24000),sampleRate:24000}});
    await assertion;expect(test.sources).toHaveLength(0);test.client.stop();
  });
  it('recognizes an ended utterance locally when Chrome recognition is unavailable',async()=>{
    vi.useFakeTimers();const test=setup();await test.client.start();
    vad.options.onSpeechStart();vad.options.onSpeechEnd(new Float32Array(16000));
    await vi.advanceTimersByTimeAsync(260);
    expect(test.ui.utterance).toHaveBeenCalledWith('Why is the amount unchanged?',{source:'local'});
    test.client.stop();
  });
  it('ignores a slow recognition result after the learner starts a newer utterance',async()=>{
    vi.useFakeTimers();const test=setup();await test.client.start();
    const asr=test.workers[1];asr.hold=true;
    vad.options.onSpeechStart();vad.options.onSpeechEnd(new Float32Array(16000));
    await vi.advanceTimersByTimeAsync(260);
    const request=asr.messages.find((m:any)=>m.type==='transcribe');
    vad.options.onSpeechStart();
    asr.onmessage({data:{id:request.id,type:'text',text:'stale sentence'}});
    await Promise.resolve();await Promise.resolve();
    expect(test.ui.utterance).not.toHaveBeenCalled();test.client.stop();
  });
  it('stops a microphone permission grant that arrives after the lesson was closed',async()=>{
    const test=setup();let grant!:(value:unknown)=>void;
    test.media.mockImplementation(()=>new Promise(resolve=>{grant=resolve;}) as any);
    const starting=test.client.start();await vi.waitFor(()=>expect(grant).toBeTypeOf('function'));
    test.client.stop();grant({getTracks:()=>[test.track]});await starting;
    expect(test.track.stop).toHaveBeenCalledOnce();expect(test.ui.status).not.toHaveBeenCalledWith('ready',expect.anything());
  });
  it('settles a failed worker request and rejects all pending playback on close',async()=>{
    const test=setup();const worker=test.workers[0];worker.hold=true;
    const jobs=new WorkerJobs(worker as Worker);
    const pending=jobs.request('generate',{text:'Pending speech'});
    const assertion=expect(pending).rejects.toMatchObject({name:'AbortError'});
    jobs.close();await assertion;expect(worker.terminate).toHaveBeenCalled();test.client.stop();
  });
  it('uses a synthetic stream without opening the microphone for pipeline verification',async()=>{
    const test=setup();test.client.stop();const input=vi.fn(async()=>({getTracks:()=>[test.track]} as unknown as MediaStream));
    const client=new LocalVoiceClient(test.ui,{getStream:input,browserRecognition:false});await client.start();
    expect(input).toHaveBeenCalledOnce();expect(test.media).not.toHaveBeenCalled();client.stop();
  });
  it('keeps the model warm between lessons while stopping the old microphone and audio',async()=>{
    const test=setup();test.client.stop();
    const before=test.workers.length;
    const one=new LocalVoiceClient(test.ui,{keepWarm:true});
    await one.start();const worker=test.workers[before],count=test.workers.length;
    one.stop();expect(test.track.stop).toHaveBeenCalledOnce();expect(test.audio.close).toHaveBeenCalled();
    expect(worker.terminate).not.toHaveBeenCalled();
    const two=new LocalVoiceClient(test.ui,{keepWarm:true});await two.warm();
    expect(test.workers).toHaveLength(count);two.stop();clearIdleVoice();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it('retries a denied microphone when the sound control is used again',async()=>{
    const test=setup();test.media.mockRejectedValueOnce(new DOMException('Denied','NotAllowedError'));
    await test.client.start();expect(test.ui.status).toHaveBeenLastCalledWith('ready',expect.stringContaining('permission'));
    await test.client.start();expect(test.media).toHaveBeenCalledTimes(2);test.client.stop();
  });
});
