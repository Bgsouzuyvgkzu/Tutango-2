import {createWorkspace,topicTarget,observe,type Workspace, type LiveTarget} from '@tutango/core';
import {attachWorkspaceBoard} from './workspace-bridge';
import {attachLocalVoice} from './whiteboard-bridge';
if(!import.meta.env.DEV)throw new Error('Development checks are unavailable in the built app.');
const byId=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
let workspace:Workspace=createWorkspace(),target:LiveTarget,frame:HTMLIFrameElement|undefined,detach:(()=>void)|undefined,audio:AudioContext|undefined;
let events:Record<string,unknown>[]=[];
let interruptNext=false,interruptTimer:ReturnType<typeof setTimeout>|undefined;
const report=()=>{byId('report').textContent=JSON.stringify({synthetic:true,target,events,notes:workspace.notes,journal:workspace.learnerJournal,reflections:workspace.liveReflections,state:workspace.liveBoards?.[target?.id]?.state},null,2);};
function close(){clearTimeout(interruptTimer);interruptNext=false;detach?.();detach=undefined;void audio?.close();audio=undefined;}
function studentReply(){
  frame?.contentWindow?.postMessage({type:'tutango:voice-interrupt'},location.origin);
  frame?.contentWindow?.postMessage({type:'tutango:voice-utterance',text:byId<HTMLInputElement>('reply').value,recognition:{source:'local'}},location.origin);
}
async function open(reopen=false){
  close();
  if(!reopen){
    events=[];workspace=createWorkspace();workspace.profile.grade=10;workspace.profile.language=byId<HTMLSelectElement>('language').value as 'en'|'hi';
    const topic=byId<HTMLSelectElement>('topic').value;
    const physics=topic==='physics'||topic==='symbol';
    target=topicTarget(physics?'Physics':'Mathematics',topic==='physics'?'Why current is not used up in a resistor':topic==='symbol'?'What the 3 Ω label means in a 6 V circuit':topic==='division'?'Sharing twelve equally between three groups':'Equivalent fractions',physics?10:6);
    workspace=observe(workspace,[{version:1,id:crypto.randomUUID(),conceptId:'global',sessionId:'synthetic',occurredAt:new Date().toISOString(),provenance:{actor:'student',source:'verification-fixture'},kind:'preference',setting:'pace',value:byId<HTMLSelectElement>('pace').value}]);
  }
  audio=new AudioContext();await audio.resume();const destination=audio.createMediaStreamDestination();
  frame=document.createElement('iframe');frame.title='Integrated live tutor verification';frame.src='/whiteboard-v17/index.html';byId('studio').replaceChildren(frame);
  const sessionId=crypto.randomUUID(),started=performance.now();
  const host=attachWorkspaceBoard(frame,target,sessionId,{read:()=>workspace,update:fn=>{workspace=fn(workspace);},flush:async()=>true,notify:text=>{byId('status').textContent=text;report();},exit:()=>{close();frame?.remove();byId<HTMLButtonElement>('reopen').disabled=false;byId('status').textContent='Exited to the host. Board and notebook remain available.';report();}});
  const voice=attachLocalVoice(frame,{input:{getStream:async()=>destination.stream,browserRecognition:false,keepWarm:true,language:workspace.profile.language},onEvent:event=>{
    if(['tutango:voice-started','tutango:voice-ended','tutango:voice-interrupt','tutango:voice-metrics','tutango:voice-budget'].includes(String(event.type))||event.type==='tutango:voice-progress'&&(event.final||event.interrupted)||event.type==='tutango:voice-status'&&event.state==='error'){
      events.push({...event,elapsedMs:Math.round(performance.now()-started)});report();
    }
    if(event.type==='tutango:voice-started'&&interruptNext){
      interruptNext=false;
      interruptTimer=setTimeout(()=>{
        events.push({verification:'timed-interruption',afterSeconds:1.2,studentWords:byId<HTMLInputElement>('reply').value});
        studentReply();report();
      },1200);
    }
  }});
  const receive=(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
    if(event.data?.type==='tutango:whiteboard-ready'){
      frame.contentWindow!.postMessage({type:'tutango:whiteboard-start',...target,language:workspace.profile.language,scopeId:target.id,vaultHosted:true,theme:{dark:false,tokens:{ink:'#263c36','ink-muted':'#6d7c74',primary:'#216c56','primary-soft':'#eaf4ed',surface:'#fffefa',canvas:'#f8f9f6',border:'#e4e9e1'}}},location.origin);
      frame.contentWindow!.postMessage({type:'tutango:voice-bridge-ready'},location.origin);
    }
    if(event.data?.type==='tutango:tutor-metrics'){events.push({metric:event.data.metric});report();}
    if(event.data?.type==='tutango:host-request'&&String(event.data.url).endsWith('/ai/stream')){
      const request=JSON.parse(event.data.body||'{}');
      events.push({verification:'teacher-request',action:request.action,conversation:request.lessonContext?.conversation,knownTerms:request.lessonContext?.knownTerms,
        objects:request.board?.objects?.map((object:Record<string,unknown>)=>({id:object.id,label:object.label,bbox:object.bbox,semantic:object.semantic}))});report();
    }
  };
  window.addEventListener('message',receive);
  detach=()=>{host();voice();window.removeEventListener('message',receive);};
  for(const id of ['reply-button','draw','save-mark','interrupt-next'])byId<HTMLButtonElement>(id).disabled=false;
  byId('status').textContent='Tap sound in the board. Its input is silent; no microphone can open.';
  report();
}
byId('open').addEventListener('click',()=>void open());
byId('reopen').addEventListener('click',()=>void open(true));
byId('refresh').addEventListener('click',report);
byId('reply-button').addEventListener('click',studentReply);
byId('interrupt-next').addEventListener('click',()=>{interruptNext=true;byId('status').textContent='Armed: the next real waveform will be interrupted after 1.2 seconds.';});
byId('draw').addEventListener('click',()=>{
  const canvas=frame?.contentDocument?.querySelector('canvas') as HTMLCanvasElement|undefined;
  if(!canvas)return;
  const bounds=canvas.getBoundingClientRect();
  const objects=workspace.liveBoards?.[target.id]?.state.scene??[];
  const regions=objects.flatMap(o=>((o.semantic as {textRegions?:{text?:string;bbox?:{x:number;y:number;w:number;h:number}}[]})?.textRegions??[]));
  const region=regions.find(r=>/Ω/.test(r.text??''))??regions.find(r=>r.bbox);
  const box=region?.bbox??objects.find(o=>o.author==='ai')?.bbox;
  const cx=bounds.left+(box?box.x+box.w/2:150)*bounds.width/canvas.width;
  const cy=bounds.top+(box?box.y+box.h/2:100)*bounds.height/canvas.height;
  const rx=(box?box.w/2+12:55)*bounds.width/canvas.width,ry=(box?box.h/2+12:35)*bounds.height/canvas.height;
  const win=frame!.contentWindow! as Window & {PointerEvent:typeof PointerEvent};
  // This fixture emulates capture because synthetic PointerEvents have no hardware pointer ID.
  // Production pointer handlers and annotation inference remain unchanged.
  let captured=false;
  const capture=canvas.setPointerCapture,hasCapture=canvas.hasPointerCapture,release=canvas.releasePointerCapture;
  canvas.setPointerCapture=()=>{captured=true;};canvas.hasPointerCapture=()=>captured;canvas.releasePointerCapture=()=>{captured=false;};
  try{for(let i=0;i<=40;i++){
    const angle=i/40*Math.PI*2;
    canvas.dispatchEvent(new win.PointerEvent(i===0?'pointerdown':'pointermove',{bubbles:true,pointerId:501,pointerType:'pen',isPrimary:true,buttons:1,pressure:.6,clientX:cx+rx*Math.cos(angle),clientY:cy+ry*Math.sin(angle)}));
  }
  canvas.dispatchEvent(new win.PointerEvent('pointerup',{bubbles:true,pointerId:501,pointerType:'pen',isPrimary:true,buttons:0,clientX:cx+rx,clientY:cy}));
  }finally{canvas.setPointerCapture=capture;canvas.hasPointerCapture=hasCapture;canvas.releasePointerCapture=release;}
  byId('status').textContent='Test pen events sent. Inspect the board and saved scene for a user stroke.';report();
});
byId('save-mark').addEventListener('click',()=>{
  const doc=frame?.contentDocument;
  doc?.getElementById('keepAnnotation')?.click();
  byId('status').textContent='Requested the normal “Keep this” action for the detected mark.';
});
window.addEventListener('pagehide',close);
