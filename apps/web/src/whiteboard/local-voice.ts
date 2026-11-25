import {deliveredSpeech} from '@tutango/core';
import {firstClauseUnits} from './speech-units';
import {firstAudibleSample,audioOnsetEstimate} from './audio-onset';
import {cleanSpeech} from '@tutango/core';
import {LIMITS,COHERENT_LIMITS} from '@tutango/core';

type SpeechResult = {samples:Float32Array; sampleRate:number};
type SpeechChunk = SpeechResult & {text:string};
type SpeechStream = {chunks:SpeechChunk[];complete:boolean;error?:Error;changed:Set<()=>void>};
type WorkerReply = {id?:string;type:string;message?:string;progress?:number;samples?:Float32Array;sampleRate?:number;text?:string;device?:string;dtype?:string};
type RecognitionEvent = {resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>} ;
type BrowserRecognition = {lang:string;continuous:boolean;interimResults:boolean;onresult:((e:RecognitionEvent)=>void)|null;onend:(()=>void)|null;onerror:((e:{error:string})=>void)|null;start():void;abort():void};
type RecognitionConstructor = new()=>BrowserRecognition;
export type VoiceUI = {
  status:(state:string,detail:string)=>void;
  caption:(speaker:'student'|'tutor',text:string,final:boolean)=>void;
  interrupt:()=>void;
  utterance:(text:string,recognition?:{source:'browser'|'local'})=>void;
  metrics?:(metric:Record<string,unknown>)=>void;
};
export type VoiceInput = {getStream?:()=>Promise<MediaStream>;browserRecognition?:boolean;language?:'en'|'hi';keepWarm?:boolean};

export class WorkerJobs {
  private closed=false;
  get available(){return !this.closed;}
  private pending=new Map<string,{resolve:(reply:WorkerReply)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>;type:string;chunk?:(reply:WorkerReply)=>void}>();
  constructor(private worker:Worker,progress:(p:number)=>void=()=>{}) {
    worker.onmessage=(event:MessageEvent<WorkerReply>)=>{
      const data=event.data;
      if(data.type==='progress') {progress(data.progress||0);return;}
      const item=data.id&&this.pending.get(data.id); if(!item)return;
      if(data.type==='audio-chunk'){item.chunk?.(data);return;}
      clearTimeout(item.timer);this.pending.delete(data.id!);
      if(data.type==='error')item.reject(new Error(data.message||'Speech processing failed'));
      else if(data.type==='cancelled')item.reject(new DOMException('Cancelled','AbortError'));
      else item.resolve(data);
    };
    worker.onerror=()=>this.close(new Error('The local speech worker could not load'));
  }
  request(type:string,args:Record<string,unknown>={},transfer:Transferable[]=[],chunk?:(reply:WorkerReply)=>void):Promise<WorkerReply>{
    if(this.closed)return Promise.reject(new DOMException('Lesson closed','AbortError'));
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('Local speech loading took too long. Try the sound control again.'));},300_000);
      this.pending.set(id,{resolve,reject,timer,type,chunk});
      this.worker.postMessage({type,id,...args},transfer);
    });
  }
  cancel() {
    if(this.closed)return;
    this.worker.postMessage({type:'cancel'});
    for(const [id,item] of this.pending)if(item.type!=='warm'){clearTimeout(item.timer);item.reject(new DOMException('Cancelled','AbortError'));this.pending.delete(id);}
  }
  close(error:Error=new DOMException('Lesson closed','AbortError')) {
    this.closed=true;
    for(const item of this.pending.values()){clearTimeout(item.timer);item.reject(error);}this.pending.clear();this.worker.terminate();
  }
}

let idleVoice:{worker:WorkerJobs;timer:ReturnType<typeof setTimeout>;ack?:SpeechResult;language:'en'|'hi'}|undefined;
export function clearIdleVoice(){if(idleVoice){clearTimeout(idleVoice.timer);idleVoice.worker.close();idleVoice=undefined;}}

/** Local speech is independent of the teacher provider. No Gemini Live or paid speech calls. */
export class LocalVoiceClient {
  private voice:WorkerJobs;
  private asr?:WorkerJobs;
  private audio?:AudioContext;
  private stream?:MediaStream;
  private vad?:import('@ricky0123/vad-web').MicVAD;
  private recognition?:BrowserRecognition;
  private closed=false;
  private listening=false;
  private warmPromise?:Promise<void>;
  private voiceReady=false;
  private muted=false;
  private epoch=0;
  private turn=0;
  private speaking=false;
  private finalText='';
  private interimText='';
  private commitTimer?:ReturnType<typeof setTimeout>;
  private restartTimer?:ReturnType<typeof setTimeout>;
  private source?:AudioBufferSourceNode;
  private finishPlayback?:()=>void;
  private playback?:{text:string;prefix:string;start:number;duration:number;onProgress:(text:string,final:boolean,interrupted?:boolean)=>void;meter:(seconds:number)=>void};
  private utterancePlayback?:{prefix:string;onProgress:(text:string,final:boolean,interrupted?:boolean)=>void};
  private cache=new Map<string,SpeechResult>();
  private preparing=new Map<string,Promise<SpeechResult>>();
  private speechStreams=new Map<string,SpeechStream>();
  private lastAck=0;
  private interrupted=false;
  private tutorBudget?:{id:string;seconds:number;maximum:number;teaching:number};
  beginTutorTurn(id:string,maximum=LIMITS.spokenSeconds,teaching=LIMITS.teachingSeconds){
    // Match the bounded, server-selected segment budget instead of silently
    // applying the obsolete 32-second teaching cap to a longer explanation.
    this.tutorBudget={id,seconds:0,maximum:Math.min(COHERENT_LIMITS.spokenSeconds,Math.max(1,maximum)),teaching:Math.min(COHERENT_LIMITS.teachingSeconds,Math.max(1,teaching),Math.max(1,maximum))};
  }
  constructor(private ui:VoiceUI,private input:VoiceInput={}) {
    if(input.keepWarm&&idleVoice?.worker.available){
      const idle=idleVoice;clearTimeout(idle.timer);idleVoice=undefined;this.voice=idle.worker;
      if(idle.ack&&idle.language===(input.language||'en'))this.cache.set(JSON.stringify([input.language==='hi'?'ठीक है, तो।':'Right, so.',1]),idle.ack);
    }else this.voice=this.createVoiceWorker();
  }
  private createVoiceWorker(){
    return new WorkerJobs(new Worker(new URL('./voice-worker.ts',import.meta.url),{type:'module'}),()=> {
      if(!this.voiceReady&&!this.closed)this.ui.status('warming','Getting Kiro’s voice ready for this device…');
    });
  }
  async warm() {
    if(this.closed)return;
    if(!this.voice.available){this.voice=this.createVoiceWorker();this.warmPromise=undefined;this.voiceReady=false;this.cache.clear();this.preparing.clear();}
    const began=performance.now();
    this.warmPromise ||= this.voice.request('warm',{language:this.input.language}).then(async()=>{
      // Compile the first inference while the lesson is opening, not after the
      // teacher's first thought has arrived. This also caches one acknowledgment.
      await this.prepare(this.input.language==='hi'?'ठीक है, तो।':'Right, so.',1).catch(error=>{if(error.name!=='AbortError'||this.closed)throw error;});
      if(this.closed)return;this.voiceReady=true;
      this.ui.metrics?.({phase:'voice-warm',milliseconds:performance.now()-began});
      this.ui.status('voice-ready','Kiro’s voice is ready. Tap sound to start talking.');
    }).catch(error=>{this.warmPromise=undefined;throw error;});
    return this.warmPromise;
  }
  async start() {
    if(this.closed)return;
    if(this.listening){await this.warm();this.ui.status('ready','Kiro is listening. Speak or write whenever you like.');return;}
    this.audio ||= new AudioContext();
    await this.audio.resume();
    const voiceLoading=this.warm();
    void voiceLoading.catch(()=>undefined);
    this.ui.status('connecting',this.input.getStream?'Connecting the audio input…':'Opening your microphone…');
    let micError='';
    try {
      this.stream=this.input.getStream?await this.input.getStream():await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:false});
      if(this.closed){this.stream.getTracks().forEach(track=>track.stop());return;}
      const {MicVAD}=await import('@ricky0123/vad-web');
      this.vad=await MicVAD.new({
        audioContext:this.audio,model:'v5',startOnLoad:false,
        ortConfig:ort=>{ort.env.wasm.numThreads=1;},
        baseAssetPath:'/voice-assets/',onnxWASMBasePath:'/voice-assets/vad/',
        getStream:async()=>this.stream!,pauseStream:async()=>{},resumeStream:async()=>this.stream!,
        positiveSpeechThreshold:.8,negativeSpeechThreshold:.45,
        redemptionMs:650,preSpeechPadMs:200,minSpeechMs:180,
        onSpeechStart:()=>this.speechStarted(),
        onSpeechEnd:audio=>{void this.speechEnded(audio);},
        onVADMisfire:()=>{this.speaking=false;this.finalText='';this.interimText='';this.interrupted=false;this.ui.status('misfire','I’m listening. You can also write on the board.');},
      });
      if(this.closed){await this.vad.destroy();return;}
      this.listening=true;this.startBrowserRecognition();
      await this.vad.start();
    }catch(error) {
      this.listening=false;this.stream?.getTracks().forEach(track=>track.stop());this.stream=undefined;
      micError=error instanceof DOMException&&error.name==='NotAllowedError'?'Microphone permission is off. You can still write and hear Kiro.':'The microphone could not start. You can still write and hear Kiro.';
    }
    await voiceLoading;
    if(!this.closed)this.ui.status('ready',micError||'Kiro is listening. Speak or write whenever you like.');
  }
  private startBrowserRecognition() {
    const ctor=this.input.browserRecognition===false?undefined:(window as Window & {SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor}).SpeechRecognition ||
      (window as Window & {webkitSpeechRecognition?:RecognitionConstructor}).webkitSpeechRecognition;
    if(!ctor) {void this.loadLocalRecognition();return;}
    const recognition=this.recognition=new ctor();
    recognition.lang=this.input.language==='hi'?'hi-IN':'en-IN';recognition.continuous=true;recognition.interimResults=true;
    recognition.onresult=(event)=>{
      if(this.closed||!this.listening)return;
      let interim='';
      for(let i=event.resultIndex;i<event.results.length;i++){
        const result=event.results[i],text=result[0].transcript.trim();
        if(result.isFinal)this.finalText=[this.finalText,text].filter(Boolean).join(' ');else interim+=text+' ';
      }
      this.interimText=interim.trim();
      // Interim recognition is additional evidence of a voice interruption when VAD is late.
      if(this.interimText&&!this.speaking)this.speechStarted();
      this.ui.caption('student',[this.finalText,this.interimText].filter(Boolean).join(' '),false);
    };
    recognition.onerror=(event)=>{
      if(this.closed)return;
      if(['not-allowed','service-not-allowed','network','language-not-supported'].includes(event.error)){
        recognition.onend=null;recognition.abort();this.recognition=undefined;void this.loadLocalRecognition();
      }
    };
    recognition.onend=()=>{
      if(this.closed||!this.listening||this.recognition!==recognition)return;
      this.restartTimer=setTimeout(()=>{try{recognition.start();}catch{this.recognition=undefined;void this.loadLocalRecognition();}},120);
    };
    try{recognition.start();}catch{this.recognition=undefined;void this.loadLocalRecognition();}
  }
  private async loadLocalRecognition() {
    if(!this.asr?.available)this.asr=new WorkerJobs(new Worker(new URL('./recognition-worker.ts',import.meta.url),{type:'module'}));
    this.ui.status('recognition-loading','Getting speech recognition ready. Your writing still works.');
    try {await this.asr.request('warm',{language:this.input.language});if(!this.closed)this.ui.status('listening','Kiro is listening. Speak or write whenever you like.');}
    catch{if(!this.closed)this.ui.status('microphone-error','Speech recognition could not load. Write on the board, or try the sound control again.');}
  }
  private speechStarted() {
    if(this.closed||!this.listening||this.speaking)return;
    clearTimeout(this.commitTimer);
    this.speaking=true;this.interrupted=true;this.turn++;
    this.cancelSpeech();
    this.ui.interrupt();this.ui.status('listening','Listening to you…');
  }
  private async speechEnded(samples:Float32Array) {
    if(this.closed||!this.listening)return;
    this.speaking=false;
    const turn=this.turn;
    clearTimeout(this.commitTimer);
    const endpointAt=performance.now();
    this.commitTimer=setTimeout(async()=>{
      if(this.closed||turn!==this.turn||this.speaking)return;
      let text=[this.finalText,this.interimText].filter(Boolean).join(' ').trim();
      let recognitionSource:'browser'|'local'='browser';
      this.finalText='';this.interimText='';
      if(!text) {
        recognitionSource='local';
        if(!this.asr?.available)this.asr=new WorkerJobs(new Worker(new URL('./recognition-worker.ts',import.meta.url),{type:'module'}));
        this.ui.status('recognizing','Listening to your last thought…');
        try {const reply=await this.asr.request('transcribe',{samples,language:this.input.language},[samples.buffer as ArrayBuffer]);text=reply.text?.trim()||'';}
        catch{if(!this.closed)this.ui.status('microphone-error','I couldn’t hear that clearly. Say it again or write it on the board.');return;}
      }
      if(this.closed||turn!==this.turn||this.speaking||!text||/^\[.*\]$/.test(text))return;
      this.ui.metrics?.({phase:'input-commit',recognitionSource,monotonicEpochAt:performance.timeOrigin+endpointAt,millisecondsAfterEndpoint:performance.now()-endpointAt});
      this.ui.caption('student',text,true);this.ui.utterance(text.slice(0,3000),{source:recognitionSource});
    },this.finalText.trim()?80:250);
  }
  private async prepare(text:string,speed=1):Promise<SpeechResult> {
    text=cleanSpeech(text);
    const key=JSON.stringify([text,speed]);
    const cached=this.cache.get(key);if(cached)return cached;
    const pending=this.preparing.get(key);if(pending)return pending;
    const epoch=this.epoch;
    const promise=this.voice.request('generate',{text,speed,language:this.input.language}).then(reply=>{
      if(this.closed||epoch!==this.epoch)throw new DOMException('Cancelled','AbortError');
      if(!reply.samples?.length||!reply.sampleRate)throw new Error('Kiro’s voice returned no audio');
      if(reply.samples.some(sample=>!Number.isFinite(sample)))throw new Error('Kiro’s voice returned invalid audio');
      const result={samples:reply.samples,sampleRate:reply.sampleRate};
      this.cache.set(key,result);while(this.cache.size>24)this.cache.delete(this.cache.keys().next().value!);
      return result;
    }).finally(()=>{if(this.preparing.get(key)===promise)this.preparing.delete(key);});
    this.preparing.set(key,promise);return promise;
  }
  private prepareStream(text:string,speed=1):SpeechStream {
    text=cleanSpeech(text);
    const key=JSON.stringify([text,speed]),existing=this.speechStreams.get(key);
    if(existing)return existing;
    const cached=this.cache.get(key);
    const stream:SpeechStream={chunks:cached?[{...cached,text}]:[],complete:Boolean(cached),changed:new Set()};
    this.speechStreams.set(key,stream);
    while(this.speechStreams.size>24){const oldest=this.speechStreams.keys().next().value!;this.speechStreams.delete(oldest);}
    if(cached)return stream;
    const epoch=this.epoch;
    const changed=()=>{for(const wake of stream.changed)wake();stream.changed.clear();};
    this.ui.metrics?.({phase:'tts-request',monotonicEpochAt:performance.timeOrigin+performance.now(),turnId:this.tutorBudget?.id});
    const onChunk=(reply:WorkerReply)=>{
      if(this.closed||epoch!==this.epoch)return;
      if(!reply.samples?.length||!reply.sampleRate||!reply.text||reply.samples.some(sample=>!Number.isFinite(sample))){stream.error=new Error('Kiro’s voice returned invalid audio');changed();return;}
      stream.chunks.push({samples:reply.samples,sampleRate:reply.sampleRate,text:reply.text});changed();
      this.ui.metrics?.({phase:'tts-ready',monotonicEpochAt:performance.timeOrigin+performance.now(),turnId:this.tutorBudget?.id});
    };
    const produce=async()=>{for(const unit of firstClauseUnits(text,this.input.language)){if(this.closed||epoch!==this.epoch)throw new DOMException('Cancelled','AbortError');await this.voice.request('stream',{text:unit,speed,language:this.input.language},[],onChunk);}};
    void produce().then(()=>{
      stream.complete=true;if(!stream.chunks.length)stream.error=new Error('Kiro’s voice returned no audio');changed();
    }).catch(error=>{
      stream.error=error;stream.complete=true;this.speechStreams.delete(key);changed();
    });
    return stream;
  }
  prefetch(text:string,speed=1) {if(this.voiceReady&&!this.muted&&!this.closed)this.prepareStream(text,speed);}
  async speak(text:string,options:{speed?:number;start?:(duration:number)=>void;progress?:(text:string,final:boolean,interrupted?:boolean)=>void;seconds?:(seconds:number)=>void;checkIn?:boolean;budgetExceeded?:(heard:string)=>void;unmetered?:boolean}={}) {
    const requestedAt=performance.now();
    text=cleanSpeech(text);
    const epoch=this.epoch;
    const budget=options.unmetered?undefined:this.tutorBudget;
    let spokenSeconds=0;
    if(this.muted||this.closed)return;
    await this.warm();
    this.audio ||= new AudioContext();await this.audio.resume();
    if(epoch!==this.epoch||this.muted||this.closed)return;
    const stream=this.prepareStream(text,options.speed);
    // A cached acknowledgment may still be playing when a fast teacher reply
    // arrives. Settle it before starting the real thought; never overlap voices.
    const onProgress=options.progress||(()=>{});
    let prefix='',began=false;
    for(let index=0;;index++){
      while(!stream.chunks[index]&&!stream.complete&&!stream.error)await new Promise<void>(resolve=>stream.changed.add(resolve));
      if(epoch!==this.epoch||this.muted||this.closed){if(!began&&stream.error)throw stream.error;return;}
      if(stream.error){if(began&&prefix)onProgress(prefix,false,true);this.utterancePlayback=undefined;throw stream.error;}
      const chunk=stream.chunks[index];if(!chunk)break;
      const duration=chunk.samples.length/chunk.sampleRate;
      const remaining=budget?(options.checkIn?budget.maximum:budget.teaching)-budget.seconds:Infinity;
      // Complete sentences only. Reserve room for the question, and never cut a
      // waveform mid-word to make an arbitrary deadline.
      if(duration>remaining+.001){
        if(prefix)onProgress(prefix,false,true);
        this.utterancePlayback=undefined;options.budgetExceeded?.(prefix);return;
      }
      const buffer=this.audio.createBuffer(1,chunk.samples.length,chunk.sampleRate);
      buffer.copyToChannel(chunk.samples as Float32Array<ArrayBuffer>,0);
      if(!began&&this.source){try{this.source.stop();}catch{}this.finishPlayback?.();}
      const source=this.source=this.audio.createBufferSource();source.buffer=buffer;source.connect(this.audio.destination);
      this.utterancePlayback={prefix,onProgress};
      let metered=false;
      const meter=(seconds:number)=>{
        if(metered)return;metered=true;
        const played=Math.max(0,Math.min(buffer.duration,seconds));spokenSeconds+=played;
        if(budget)budget.seconds+=played;options.seconds?.(spokenSeconds);
      };
      this.playback={text:chunk.text,prefix,start:this.audio.currentTime,duration:buffer.duration,onProgress,meter};
      await new Promise<void>(resolve=>{
      let settled=false;
      let progressTimer:ReturnType<typeof setInterval>|undefined;
      const settle=()=>{if(settled)return;settled=true;clearInterval(progressTimer);if(this.source===source)this.source=undefined;this.playback=undefined;this.finishPlayback=undefined;source.disconnect();resolve();};
      this.finishPlayback=settle;
      source.onended=()=>{
        if(!settled&&epoch===this.epoch&&!this.muted&&!this.closed){meter(buffer.duration);onProgress([prefix,chunk.text].filter(Boolean).join(' '),false);}
        settle();
      };
      source.start();
      const audible=firstAudibleSample(chunk.samples,chunk.sampleRate);
      if(!began&&audible!==null){
        const onset=audioOnsetEstimate(this.audio!,this.audio!.currentTime,audible/chunk.sampleRate,performance.now());
        const onsetEpoch=this.epoch,turnId=this.tutorBudget?.id;
        setTimeout(()=>{if(onsetEpoch===this.epoch&&!this.closed&&!this.muted)this.ui.metrics?.({phase:'content-onset',turnId,monotonicEpochAt:performance.timeOrigin+onset.at,onsetMethod:onset.method});},Math.max(0,onset.at-performance.now()));
      }
      if(!began){
        began=true;
        this.ui.metrics?.({phase:'first-audio',millisecondsAfterSpeechRequest:performance.now()-requestedAt,cached:Boolean(this.cache.get(JSON.stringify([text,options.speed||1])))});
        const readySeconds=stream.chunks.reduce((sum,item)=>sum+item.samples.length/item.sampleRate,0);
        const duration=stream.complete?readySeconds:Math.max(readySeconds,text.trim().split(/\s+/).length/2.7/(options.speed||1));
        options.start?.(duration);onProgress('',false);
      }
      let last='';
      progressTimer=setInterval(()=>{
        if(epoch!==this.epoch||!this.audio)return;
        // Kokoro exposes an audio duration, not word timestamps. Keep caption
        // progress conservative and label interrupted history as an estimate.
        const played=deliveredSpeech(chunk.text,(this.audio.currentTime-this.playback!.start)/buffer.duration);
        if(played&&played!==last){last=played;onProgress([prefix,played].filter(Boolean).join(' '),false);}
      },120);
      });
      if(epoch!==this.epoch||this.muted||this.closed)return;
      prefix=[prefix,chunk.text].filter(Boolean).join(' ');
      this.utterancePlayback={prefix,onProgress};
    }
    this.utterancePlayback=undefined;
    if(epoch===this.epoch&&!this.muted&&!this.closed)onProgress(text,true);
  }
  async acknowledge() {
    if(!this.interrupted||this.muted||!this.voiceReady||Date.now()-this.lastAck<18_000)return;
    this.interrupted=false;
    const acknowledgement=this.input.language==='hi'?'ठीक है, तो।':'Right, so.';
    if(!this.cache.has(JSON.stringify([acknowledgement,1])))return;
    this.lastAck=Date.now();
    await this.speak(acknowledgement,{unmetered:true});
  }
  cancelSpeech() {
    const playback=this.playback;
    if(playback&&this.audio){playback.meter(this.audio.currentTime-playback.start);playback.onProgress([playback.prefix,deliveredSpeech(playback.text,(this.audio.currentTime-playback.start)/playback.duration)].filter(Boolean).join(' '),false,true);}
    else if(this.utterancePlayback)this.utterancePlayback.onProgress(this.utterancePlayback.prefix,false,true);
    this.utterancePlayback=undefined;
    this.epoch++;this.voice.cancel();this.preparing.clear();
    for(const [key,stream] of this.speechStreams)if(!stream.complete)this.speechStreams.delete(key);
    try{this.source?.stop();}catch{}this.finishPlayback?.();this.source=undefined;
  }
  setMuted(muted:boolean) {this.muted=muted;if(muted)this.cancelSpeech();}
  stop() {
    if(this.closed)return;this.closed=true;this.listening=false;this.turn++;
    clearTimeout(this.commitTimer);clearTimeout(this.restartTimer);this.cancelSpeech();
    if(this.recognition){this.recognition.onend=null;this.recognition.abort();}
    void this.vad?.destroy().catch(()=>undefined);this.stream?.getTracks().forEach(track=>track.stop());
    void this.audio?.close().catch(()=>undefined);
    if(this.input.keepWarm&&this.voice.available&&this.voiceReady){
      clearIdleVoice();
      const worker=this.voice,language=this.input.language||'en',ack=this.cache.get(JSON.stringify([language==='hi'?'ठीक है, तो।':'Right, so.',1]));
      idleVoice={worker,language,ack,timer:setTimeout(()=>{if(idleVoice?.worker===worker)clearIdleVoice();},180000)};
    }else this.voice.close();
    this.cache.clear();this.asr?.close();
    this.ui.status('off','');
  }
}
