import {WorkerJobs} from './local-voice';
import {attachLocalVoice} from './whiteboard-bridge';
const button=document.querySelector<HTMLButtonElement>('#run')!;
const status=document.querySelector<HTMLElement>('#status')!;
const report=document.querySelector<HTMLElement>('#report')!;
let fixture:{samples:Float32Array;sampleRate:number}|undefined;
const liveButton=document.querySelector<HTMLButtonElement>('#live-check')!;
button.addEventListener('click',async()=>{
  button.disabled=true;
  const vadAudio=new AudioContext();await vadAudio.resume();
  const voice=new WorkerJobs(new Worker(new URL('./voice-worker.ts',import.meta.url),{type:'module'}),p=>{status.textContent='Loading local voice: '+p.toFixed(0)+'%';});
  const recognition=new WorkerJobs(new Worker(new URL('./recognition-worker.ts',import.meta.url),{type:'module'}));
  const started=performance.now(),text="We made more pieces, but we didn't add any shaded area. Each old quarter became twenty-five hundredths, so our three shaded quarters still cover seventy-five of the hundred tiny pieces.";
  try {
    status.textContent='Loading Kokoro on this device…';
    const runtime=await voice.request('warm',{device:document.querySelector<HTMLSelectElement>('#runtime')!.value});const modelReadyMs=Math.round(performance.now()-started);
    const firstStart=performance.now();await voice.request('generate',{text:'Right, so.',speed:1});const firstInferenceMs=Math.round(performance.now()-firstStart);
    const generationStart=performance.now();
    const result=await voice.request('generate',{text,speed:1});
    if(!result.samples||!result.sampleRate)throw new Error('No local audio returned');
    fixture={samples:result.samples,sampleRate:result.sampleRate};liveButton.disabled=false;
    const generationMs=Math.round(performance.now()-generationStart);
    const wav=new ArrayBuffer(44+result.samples.length*2),view=new DataView(wav);
    const write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
    write(0,'RIFF');view.setUint32(4,36+result.samples.length*2,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,result.sampleRate,true);view.setUint32(28,result.sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,result.samples.length*2,true);
    result.samples.forEach((sample,index)=>view.setInt16(44+index*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true));
    document.querySelector<HTMLAudioElement>('#sample')!.src=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
    const download=document.querySelector<HTMLAnchorElement>('#download')!;download.href=document.querySelector<HTMLAudioElement>('#sample')!.src;download.hidden=false;
    const summary:{[key:string]:unknown}={voice:'Kokoro-82M / af_heart',device:runtime.device,dtype:runtime.dtype,modelReadyMs,firstInferenceMs,generationMs,audioSeconds:result.samples.length/result.sampleRate,text};
    status.textContent='Measuring the first streamed sentence…';
    const streamStart=performance.now(),chunks:{text:string;elapsedMs:number;audioSeconds:number}[]=[];
    await voice.request('stream',{text,speed:1},[],part=>{
      chunks.push({text:part.text||'',elapsedMs:Math.round(performance.now()-streamStart),audioSeconds:(part.samples?.length||0)/(part.sampleRate||24000)});
    });
    summary.firstSentenceMs=chunks[0]?.elapsedMs;summary.streamCompleteMs=Math.round(performance.now()-streamStart);summary.streamChunks=chunks;
    report.textContent=JSON.stringify(summary,null,2);
    status.textContent='Natural local voice generated. Checking interruption detection…';
    const destination=vadAudio.createMediaStreamDestination();
    const {MicVAD}=await import('@ricky0123/vad-web');
    let onsetMs:number|undefined;
    const vad=await MicVAD.new({audioContext:vadAudio,model:'v5',startOnLoad:false,baseAssetPath:'/voice-assets/',onnxWASMBasePath:'/voice-assets/vad/',ortConfig:ort=>{ort.env.wasm.numThreads=1;},getStream:async()=>destination.stream,pauseStream:async()=>{},resumeStream:async()=>destination.stream,onSpeechStart:()=>{onsetMs??=Math.round(performance.now()-vadStart);}});
    await vad.start();
    const testBuffer=vadAudio.createBuffer(1,result.samples.length,result.sampleRate);testBuffer.copyToChannel(result.samples as Float32Array<ArrayBuffer>,0);
    const testSource=vadAudio.createBufferSource();testSource.buffer=testBuffer;testSource.connect(destination);
    const vadStart=performance.now();
    await new Promise<void>(resolve=>{testSource.onended=()=>resolve();testSource.start();});
    summary.voiceDetectionMs=onsetMs;await vad.destroy();
    report.textContent=JSON.stringify(summary,null,2);
    status.textContent='Checking local recognition…';
    const offline=new OfflineAudioContext(1,Math.ceil(result.samples.length*16000/result.sampleRate),16000);
    const buffer=offline.createBuffer(1,result.samples.length,result.sampleRate);buffer.copyToChannel(result.samples as Float32Array<ArrayBuffer>,0);
    const source=offline.createBufferSource();source.buffer=buffer;source.connect(offline.destination);source.start();
    const rendered=await offline.startRendering(),samples=rendered.getChannelData(0).slice();
    const asrStart=performance.now();const recognized=await recognition.request('transcribe',{samples},[samples.buffer]);
    summary.recognitionMs=Math.round(performance.now()-asrStart);summary.recognizedText=recognized.text;
    report.textContent=JSON.stringify(summary,null,2);
    status.textContent='Local voice and local recognition completed. No microphone was used.';
  }catch(error){status.textContent=error instanceof Error?error.message:'Local check failed';}
  finally{voice.close();recognition.close();await vadAudio.close();button.disabled=false;}
});

liveButton.addEventListener('click',async()=>{
  if(!fixture)return;liveButton.disabled=true;
  const inputAudio=new AudioContext();await inputAudio.resume();
  const destination=inputAudio.createMediaStreamDestination();
  const frame=document.createElement('iframe');frame.title='Synthetic live whiteboard check';frame.src='/whiteboard-v17/index.html';frame.style.cssText='width:100%;height:650px;border:1px solid #53627f';
  document.querySelector('#studio')!.replaceChildren(frame);
  const started=performance.now();let injected=false,interrupted=false,answered=false,spokenActions=0;
  let activated=0;
  const events:Record<string,unknown>[]=[];
  const scope={subject:'Mathematics',topic:'Equivalent fractions (live check '+new Date().toISOString()+')'};
  const update=()=>{report.textContent=JSON.stringify({test:'Synthetic full lesson; no microphone',scope,events,passed:interrupted&&answered},null,2);};
  const detach=attachLocalVoice(frame,{input:{getStream:async()=>destination.stream,browserRecognition:false},onEvent:event=>{
    if(!['tutango:voice-started','tutango:voice-interrupt','tutango:voice-utterance','tutango:voice-progress'].includes(String(event.type)))return;
    events.push({...event,elapsedMs:Math.round(performance.now()-started),...(event.type==='tutango:voice-started'?{afterActivationMs:Math.round(performance.now()-activated)}:{})});update();
    if(event.type==='tutango:voice-started'&&!injected&&++spokenActions===2){
      injected=true;status.textContent='Kiro started speaking. Sending synthetic student audio to interrupt…';
      setTimeout(()=>{
        const buffer=inputAudio.createBuffer(1,fixture!.samples.length,fixture!.sampleRate);buffer.copyToChannel(fixture!.samples as Float32Array<ArrayBuffer>,0);
        const source=inputAudio.createBufferSource();source.buffer=buffer;source.connect(destination);source.start();
      },1000);
    }else if(event.type==='tutango:voice-interrupt'&&injected){interrupted=true;status.textContent='Audio interrupted. Waiting for recognition and Kiro’s reply…';}
    else if(event.type==='tutango:voice-started'&&interrupted){
      answered=true;status.textContent='Kiro answered the transcribed student. Checking the saved conversation…';
      setTimeout(async()=>{
        frame.contentDocument?.getElementById('exitTutor')?.click();
        await new Promise(resolve=>setTimeout(resolve,700));
        const saved=await (await fetch('/api/v1/whiteboard/state?'+new URLSearchParams(scope))).json();
        events.push({savedConversation:saved.state?.conversation,sceneObjects:saved.state?.scene?.length,checkpoint:Boolean(saved.state?.checkpoint)});update();
        status.textContent='Full local pipeline passed: speech → interruption → recognition → streamed reply. No microphone was used.';
        detach();window.removeEventListener('message',receive);await inputAudio.close();liveButton.disabled=false;
      },800);
    }
  }});
  const receive=(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
    if(event.data?.type==='tutango:voice-start')activated=performance.now();
    if(event.data?.type==='tutango:whiteboard-ready'){
      frame.contentWindow?.postMessage({type:'tutango:whiteboard-start',...scope,grade:11,scopeId:'synthetic-live-pipeline:'+scope.topic},location.origin);
      frame.contentWindow?.postMessage({type:'tutango:voice-bridge-ready'},location.origin);
    }
  };
  window.addEventListener('message',receive);
  status.textContent='Open the sound icon in the test board. Its input is the synthetic stream; this check cannot open your microphone.';
  update();
});

// Inspect a new, real teacher-generated board without capturing a physical microphone.
// This developer-only preset does not restrict the student's arbitrary-topic teacher.
const inspectButton=document.querySelector<HTMLButtonElement>('#inspect-board')!;
inspectButton.addEventListener('click',async()=>{
  inspectButton.disabled=true;
  const inputAudio=new AudioContext();await inputAudio.resume();
  const destination=inputAudio.createMediaStreamDestination();
  const frame=document.createElement('iframe');frame.title='Complete lesson inspection';frame.src='/whiteboard-v17/index.html';frame.style.cssText='width:100%;height:650px;border:1px solid #53627f';
  document.querySelector('#studio')!.replaceChildren(frame);
  // Give each inspection its own validation board, so a repeated check cannot
  // accidentally resume a stale partial lesson from an earlier fixture run.
  const scope={subject:'Physics',topic:'Why current is not used up in a resistor (check '+new Date().toISOString()+')'};
  const events:Record<string,unknown>[]=[];
  const started=performance.now();
  const update=()=>{
    const debug=frame.contentDocument?.getElementById('tutorTurnMetrics')?.textContent||'[]';
    report.textContent=JSON.stringify({test:'Real short teacher turns; silent virtual microphone',scope,
      elapsedMs:Math.round(performance.now()-started),events,turnMetrics:JSON.parse(debug)},null,2);
  };
  const detach=attachLocalVoice(frame,{input:{getStream:async()=>destination.stream,browserRecognition:false},onEvent:event=>{
    if(!['tutango:voice-turn','tutango:voice-started','tutango:voice-seconds','tutango:voice-ended','tutango:voice-budget','tutango:voice-progress'].includes(String(event.type)))return;
    if(event.type==='tutango:voice-progress'&&!event.final&&!event.interrupted)return;
    events.push({...event,elapsedMs:Math.round(performance.now()-started)});
    setTimeout(update,100);
  }});
  const receive=async(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
    if(event.data?.type==='tutango:whiteboard-ready'){
      frame.contentWindow?.postMessage({type:'tutango:whiteboard-start',...scope,grade:11,scopeId:'complete-board-inspection:'+scope.topic},location.origin);
      frame.contentWindow?.postMessage({type:'tutango:voice-bridge-ready'},location.origin);
    }
    if(event.data?.type==='tutango:whiteboard-exit'){
      const saved=await (await fetch('/api/v1/whiteboard/state?'+new URLSearchParams(scope))).json();
      update();
      const measured=JSON.parse(report.textContent||'{}');
      report.textContent=JSON.stringify({...measured,sceneObjects:saved.state?.scene?.length,conversation:saved.state?.conversation,knownTerms:saved.state?.knownTerms,lastCheckIn:saved.state?.lastCheckIn},null,2);
      const link=document.querySelector<HTMLAnchorElement>('#open-board')!;
      link.href='/#/lesson?'+new URLSearchParams(scope);link.hidden=false;
      status.textContent='Board saved. Open it in Tutango to inspect the actual student layout.';
      detach();window.removeEventListener('message',receive);await inputAudio.close();inspectButton.disabled=false;
    }
  };
  window.addEventListener('message',receive);
  status.textContent='Start sound in the inspection board, then mute Kiro if you want silent writing. Input is a silent virtual stream; no microphone can open. Exit after the explanation finishes to save it.';
});
