import {LocalVoiceClient,type VoiceInput} from './local-voice';

/** Same-origin, frame-bound bridge. Speech stays on the device; teacher requests stay authenticated. */
export function attachLocalVoice(frame:HTMLIFrameElement,verification:{input?:VoiceInput;onEvent?:(event:Record<string,unknown>)=>void}={}) {
  let client:LocalVoiceClient|undefined;
  let closed=false;
  let connecting=false;
  const post=(data:Record<string,unknown>)=>{if(!closed){verification.onEvent?.(data);frame.contentWindow?.postMessage(data,location.origin);}};
  const create=()=>client ||= new LocalVoiceClient({
    status:(state,detail)=>post({type:'tutango:voice-status',state,detail}),
    caption:(speaker,text,final)=>{if(speaker==='student')post({type:'tutango:voice-caption',speaker,text,final});},
    interrupt:()=>post({type:'tutango:voice-interrupt'}),
    utterance:(text,recognition)=>post({type:'tutango:voice-utterance',text,recognition}),
    metrics:metric=>post({type:'tutango:voice-metrics',metric}),
  },verification.input);
  const receive=async(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow||closed)return;
    const {type,id}=event.data||{};
    try{
      if(type==='tutango:voice-warm'){await create().warm();return;}
      if(type==='tutango:voice-start'&&!connecting) {
        connecting=true;await create().start();connecting=false;return;
      }
      if(type==='tutango:voice-cancel'){client?.cancelSpeech();post({type:'tutango:voice-stopped',id});return;}
      if(type==='tutango:voice-turn'){create().beginTutorTurn(String(event.data.turnId||''),Number(event.data.maximum)||45,Number(event.data.teaching)||32);return;}
      if(type==='tutango:voice-mute'){client?.setMuted(Boolean(event.data.muted));return;}
      if(type==='tutango:voice-prefetch'){client?.prefetch(String(event.data.text||'').slice(0,1600),Number(event.data.speed)||1);return;}
      if(type==='tutango:voice-ack'){await client?.acknowledge();return;}
      if(type!=='tutango:voice-speak')return;
      await create().speak(String(event.data.text||'').slice(0,1600),{
        speed:Number(event.data.speed)||1,
        checkIn:Boolean(event.data.checkIn),unmetered:Boolean(event.data.unmetered),
        start:duration=>post({type:'tutango:voice-started',id,duration}),
        progress:(text,final,interrupted)=>post({type:'tutango:voice-progress',id,text,final,interrupted:Boolean(interrupted)}),
        seconds:seconds=>post({type:'tutango:voice-seconds',id,seconds}),
        budgetExceeded:heard=>post({type:'tutango:voice-budget',id,heard}),
      });
      post({type:'tutango:voice-ended',id});
    }catch(error){
      connecting=false;
      if(type==='tutango:voice-speak')post({type:'tutango:voice-ended',id,error:error instanceof Error?error.message:'Voice unavailable'});
      else post({type:'tutango:voice-status',state:'error',detail:'Kiro’s voice could not load. Your writing is saved; try the sound control again.'});
    }
  };
  window.addEventListener('message',receive);
  return ()=>{closed=true;client?.stop();window.removeEventListener('message',receive);};
}
