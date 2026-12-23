import {test,expect,type Page,type Route} from '@playwright/test';

async function openBoard(page:Page,directorStates:any[]=[]){
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/status',route=>route.fulfill({json:{auth:false,ai:true,whiteboard:true,live:false,localTutorPreview:true,kiro:{prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,adaptiveSilence:true,presentation:true,languageGuard:true,contextScope:'current'}}}));
 await page.route('**/api/tutor/board-grants',route=>route.fulfill({json:{id:'00000000-0000-4000-8000-000000000001',localToken:'synthetic-only',expiresAt:new Date(Date.now()+600000).toISOString()}}));
 await page.route('**/api/tutor/director-state',route=>{const state=route.request().postDataJSON();directorStates.push(state);return route.fulfill({json:{accepted:true,changed:true,revision:state.revision,deliveredPrefixRevision:state.deliveredPrefixRevision}});});
 await page.route('**/api/tutor/reflect',route=>route.fulfill({json:{status:'no-proposal'}}));
 await page.goto('/');await page.getByRole('button',{name:'Learn with Kiro',exact:true}).first().click();
 await expect(page.frameLocator('iframe').locator('#board')).toBeVisible();
 const frame=page.frames().find(f=>f.url().includes('/whiteboard-v17/'))!;
 await frame.waitForFunction(()=>Boolean((window as any).AIWhiteboard?.addPlan));
 await frame.evaluate(()=>{(document.getElementById('voiceEnabled') as HTMLInputElement).checked=false;});
 return frame;
}
const picture={response:'',blocks:[{type:'diagram',title:'A connected explanation',preferredWidth:440,preferredHeight:200,commands:[{kind:'rect',x:0,y:.1,w:1,h:.7,color:'blue'},{kind:'line',x:.5,y:.1,x2:.5,y2:.8,color:'blue'},{kind:'text',x:.03,y:.24,w:.4,text:'Starting condition',style:'label'},{kind:'text',x:.56,y:.24,w:.4,text:'Result',style:'label'}]}]};

test('actual task delivery, hidden suspension, and exit are acknowledged monotonically',async({page})=>{
 const directorStates:any[]=[],requests:any[]=[];
 await page.route('**/api/tutor/stream',route=>{
  requests.push(route.request().postDataJSON());
  const action={id:'task-1',kind:'ask',speech:'Which side keeps the same starting condition?',terms:[],checkIn:{type:'next_step',smallerPrompt:'Point to the starting side.'}};
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action})+event('yield',{handoff:'await_answer',reason:'question',segmentComplete:true,checkIn:action.checkIn,contract:{allowContinue:false}})});
 });
 const frame=await openBoard(page,directorStates),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Help me compare these two cases.'));
 await expect.poll(()=>[...directorStates].reverse().find(state=>state.floor==='learner')?.pendingTaskId).toBe('task-1');
 const delivered=[...directorStates].reverse().find(state=>state.floor==='learner');
 expect(delivered).toMatchObject({deliveredPrefixRevision:1,floor:'learner',pendingTaskId:'task-1'});
 expect(requests[0].director).toMatchObject({version:1,trigger:'learner',floor:'tutor'});
 await expect(board.locator('#nextTopic')).toBeHidden();
 await frame.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
 await expect.poll(()=>directorStates.at(-1)?.floor).toBe('paused');
 expect(directorStates.at(-1).deliveredPrefixRevision).toBe(1);
 await board.locator('#exitTutor').click();
 await expect.poll(()=>directorStates.some(state=>state.floor==='closed')).toBe(true);
 const revisions=directorStates.map(state=>state.revision);
 expect(revisions).toEqual([...revisions].sort((a,b)=>a-b));
});

test('teaching uses four fifths of the visible board on desktop and mobile without changing saved ink',async({page})=>{
 const frame=await openBoard(page);
 await frame.evaluate(plan=>(window as any).AIWhiteboard.addPlan(plan),picture);
 const measure=()=>frame.evaluate(()=>{
  const group=(window as any).AIWhiteboard.getScene().at(-1),canvas=document.getElementById('board') as HTMLCanvasElement;
  const wrap=canvas.closest('.canvas-wrap') as HTMLElement,scale=canvas.getBoundingClientRect().width/canvas.width;
  return{ratio:group.bbox.w*scale/wrap.clientWidth,x:group.bbox.x*scale-wrap.scrollLeft,right:(group.bbox.x+group.bbox.w)*scale-wrap.scrollLeft,width:wrap.clientWidth};
 });
 await expect.poll(async()=>(await measure()).ratio).toBeGreaterThan(.77);
 expect((await measure()).ratio).toBeLessThan(.83);
 await page.screenshot({path:'outputs/tutor-universal-20261022-board-desktop.png'});
 const original=await frame.evaluate(()=>(window as any).AIWhiteboard.getScene());
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>frame.evaluate(()=>document.documentElement.clientWidth)).toBeLessThan(400);
 await frame.evaluate(plan=>(window as any).AIWhiteboard.addPlan(plan),picture);
 await expect.poll(async()=>(await measure()).ratio).toBeGreaterThan(.77);
 const mobile=await measure();expect(mobile.ratio).toBeLessThan(.83);expect(mobile.x).toBeGreaterThanOrEqual(0);expect(mobile.right).toBeLessThanOrEqual(mobile.width+1);
 expect(await frame.evaluate(()=>(window as any).AIWhiteboard.getScene().slice(0,1))).toEqual(original);
 await frame.evaluate(()=>{const c=document.getElementById('board') as HTMLCanvasElement,w=c.closest('.canvas-wrap') as HTMLElement,g=(window as any).AIWhiteboard.getScene().at(-1);w.scrollTop=Math.max(0,g.bbox.y*c.getBoundingClientRect().width/c.width-20);});
 await page.screenshot({path:'outputs/tutor-universal-20261022-board-mobile.png'});
});

test('short notes share a row instead of wasting its right half',async({page})=>{
 const frame=await openBoard(page);
 for(const text of ['MEANING','WHY IT WORKS'])await frame.evaluate(text=>(window as any).AIWhiteboard.addPlan({blocks:[{type:'text',style:'subheading',text}]}),text);
 const groups=await frame.evaluate(()=>(window as any).AIWhiteboard.getScene());
 expect(groups).toHaveLength(2);expect(Math.abs(groups[1].bbox.y-groups[0].bbox.y)).toBeLessThan(8);
 expect(groups[1].bbox.x).toBeGreaterThan(groups[0].bbox.x+groups[0].bbox.w);
});

test('padding in a model diagram does not shrink its actual ink back to half the board',async({page})=>{
 const frame=await openBoard(page);
 await frame.evaluate(()=>(window as any).AIWhiteboard.addPlan({blocks:[{type:'diagram',preferredWidth:440,preferredHeight:200,commands:[{kind:'rect',x:.1,y:.2,w:.8,h:.6,color:'blue'},{kind:'text',x:.3,y:.4,w:.3,text:'Meaning',style:'label'}]}]}));
 const ratio=await frame.evaluate(()=>{const g=(window as any).AIWhiteboard.getScene().at(-1),c=document.getElementById('board') as HTMLCanvasElement,w=c.closest('.canvas-wrap') as HTMLElement;return g.bbox.w*c.getBoundingClientRect().width/c.width/w.clientWidth;});
 expect(ratio).toBeGreaterThan(.77);expect(ratio).toBeLessThan(.83);
});

test('wrapped mobile captions stay clear of the diagram outline',async({page})=>{
 const frame=await openBoard(page);await page.setViewportSize({width:390,height:844});await frame.waitForFunction(()=>document.documentElement.clientWidth<400);
 await frame.evaluate(()=>(window as any).AIWhiteboard.addPlan({blocks:[{type:'diagram',preferredWidth:440,preferredHeight:200,commands:[{kind:'rect',x:.1,y:.1,w:.8,h:.8,color:'blue'},{kind:'text',x:.3,y:.05,w:.35,text:'Container with a closed boundary',style:'label'}]}]}));
 const measured=await frame.evaluate(()=>{const group=(window as any).AIWhiteboard.getScene().at(-1),regions=group.semantic.textRegions.filter((region:any)=>region.diagramLabel===0),points=group.strokes[0].points;return{label:{left:Math.min(...regions.map((r:any)=>r.bbox.x)),right:Math.max(...regions.map((r:any)=>r.bbox.x+r.bbox.w)),top:Math.min(...regions.map((r:any)=>r.bbox.y)),bottom:Math.max(...regions.map((r:any)=>r.bbox.y+r.bbox.h))},outline:{left:Math.min(...points.map((p:any)=>p.x)),right:Math.max(...points.map((p:any)=>p.x)),top:Math.min(...points.map((p:any)=>p.y)),bottom:Math.max(...points.map((p:any)=>p.y))}};});
 const {label,outline}=measured;
 const outside=label.bottom<outline.top||label.top>outline.bottom||label.right<outline.left||label.left>outline.right;
 const inside=label.left>outline.left&&label.right<outline.right&&label.top>outline.top&&label.bottom<outline.bottom;
 expect(outside||inside).toBe(true); // A caption may sit inside a box, but no border may cut its words.
});

test('an interrupted segment stays unfinished and Resume requests the missing connection',async({page})=>{
 const requests:any[]=[];
 await page.route('**/api/tutor/stream',route=>{
  requests.push(route.request().postDataJSON());
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action:{id:'start',kind:'say',speech:'We need the same starting condition before comparing the results.',terms:[]}})+event('yield',{handoff:'continue',reason:'provider-stop',segmentComplete:false,contract:{allowContinue:true}})});
 });
 const frame=await openBoard(page),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain the comparison without a quiz.'));
 await expect(board.locator('#nextTopic')).toHaveText('Resume explanation →');
 const lesson=await frame.evaluate(()=>(window as any).AIWhiteboard.getLessonState());
 expect(lesson.topicFinished).toBe(false);expect(lesson.pendingExplanation).toBe(true);
 await board.locator('#nextTopic').click();
 await expect.poll(()=>requests.length).toBe(2);
 expect(requests[1].instruction).toContain('last complete thought');expect(requests[1].instruction).not.toContain('different concrete example');
 expect(requests[1].director).toMatchObject({version:1,trigger:'continuation',floor:'tutor'});
});

test('a service failure leaves an enabled Retry button and retains the original question',async({page})=>{
 const requests:any[]=[];
 await page.route('**/api/tutor/stream',route=>{
  requests.push(route.request().postDataJSON());
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const body=requests.length===1?event('failure',{message:'The tutor service is temporarily busy.'}):event('action',{index:0,action:{id:'retry',kind:'say',speech:'Keep the system boundary fixed when comparing the two measurements.',terms:[]}})+event('yield',{handoff:'continue',reason:'continue',segmentComplete:true,contract:{allowContinue:true}});
  return route.fulfill({contentType:'text/event-stream',body});
 });
 const frame=await openBoard(page),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain the closed-bottle example, including why the boundary matters.'));
 await expect(board.locator('#nextTopic')).toHaveText('Retry explanation →');await expect(board.locator('#nextTopic')).toBeEnabled();
 await board.locator('#nextTopic').click();await expect.poll(()=>requests.length).toBe(2);
 expect(requests[1].instruction).toBe(requests[0].instruction);
 await expect.poll(()=>frame.evaluate(()=>(window as any).AIWhiteboard.getLessonState().pendingExplanation)).toBe(false);
});

test('a stream ending without its final event does not invent a quiz',async({page})=>{
 const requests:any[]=[];
 await page.route('**/api/tutor/stream',route=>{requests.push(route.request().postDataJSON());return route.fulfill({contentType:'text/event-stream',body:'event: action\ndata: '+JSON.stringify({index:0,action:{id:'heard',kind:'say',speech:'The comparison needs the same reference point.',terms:[]}})+'\n\n'});});
 const frame=await openBoard(page),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain the comparison. No quiz.'));
 await expect(board.locator('#nextTopic')).toHaveText('Resume explanation →');
 await board.locator('#nextTopic').click();await expect.poll(()=>requests.length).toBe(2);
 const tutor=requests[1].lessonContext.conversation.filter((message:any)=>message.speaker==='tutor');
 expect(tutor.map((message:any)=>message.text)).toEqual(['The comparison needs the same reference point.']);
});

test('partial playback cannot commit a plan claiming the remaining lesson is covered',async({page})=>{
 let calls=0;
 await page.route('**/api/tutor/stream',route=>{
  calls++;const request=route.request().postDataJSON(),partial=calls>1;
  const plan={topicId:request.target.id,createdTurn:1,revision:calls,beats:[{id:1,idea:'Meaning',status:partial?'done':'current'},{id:2,idea:'Example and conditions',status:partial?'done':'todo'}]};
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action:{id:'part',kind:'say',speech:'The two cases use the same reference point.',terms:[]}})+event('yield',{handoff:'continue',reason:partial?'provider-stop':'continue',segmentComplete:!partial,contract:{allowContinue:true},lessonPlan:plan})});
 });
 const frame=await openBoard(page),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain the meaning and conditions. No quiz.'));
 await expect(board.locator('#nextTopic')).toHaveText('Continue learning →');
 await board.locator('#nextTopic').click();await expect(board.locator('#nextTopic')).toHaveText('Resume explanation →');
 expect((await frame.evaluate(()=>(window as any).AIWhiteboard.getLessonState())).remainingGoals).toEqual(['Meaning','Example and conditions']);
});


test('one delivered segment continues automatically once and then yields to a real learner task',async({page})=>{
 const requests:any[]=[],directorStates:any[]=[];
 await page.route('**/api/tutor/stream',route=>{
  requests.push(route.request().postDataJSON());
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  if(requests.length===1){
   const action={id:'foundation',kind:'say',speech:'Keep the starting condition fixed so the comparison is fair.',terms:[]};
   return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action})+event('yield',{handoff:'continue',reason:'continue',segmentComplete:true,contract:{allowContinue:true},remainingGoals:['Connect the result']})});
  }
  const action={id:'check-understanding',kind:'ask',speech:'Which condition must stay fixed in your own words?',terms:[],checkIn:{type:'explain_back',smallerPrompt:'Name the condition that stays the same.'}};
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action})+event('yield',{handoff:'await_answer',reason:'question',segmentComplete:true,checkIn:action.checkIn,contract:{allowContinue:false}})});
 });
 const frame=await openBoard(page,directorStates),board=page.frameLocator('iframe');
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain how to compare these two cases.'));
 await expect.poll(()=>requests.length,{timeout:10000}).toBe(2);
 expect(requests[1].director).toMatchObject({version:1,trigger:'continuation',floor:'tutor',deliveredPrefixRevision:1});
 expect(requests[1].lessonContext).toMatchObject({continuation:true,spokenFollowup:false});
 await expect.poll(()=>directorStates.at(-1)?.pendingTaskId).toBe('check-understanding');
 await expect(board.locator('#nextTopic')).toBeHidden();
 await page.waitForTimeout(400);expect(requests).toHaveLength(2);
});

test('pause during delayed delivered-prefix acknowledgment cannot launch an automatic segment',async({page})=>{
 const requests:any[]=[],directorStates:any[]=[];
 let release!:()=>void,waiting=false;
 const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/api/tutor/stream',route=>{
  requests.push(route.request().postDataJSON());
  const event=(name:string,data:unknown)=>'event: '+name+'\ndata: '+JSON.stringify(data)+'\n\n';
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action:{id:'meaning',kind:'say',speech:'Compare both cases using the same starting point.',terms:[]}})+event('yield',{handoff:'continue',reason:'continue',segmentComplete:true,contract:{allowContinue:true}})});
 });
 const frame=await openBoard(page,directorStates),board=page.frameLocator('iframe');
 await page.route('**/api/tutor/director-state',async route=>{
  const state=route.request().postDataJSON();
  directorStates.push(state);
  if(state.floor==='tutor'&&state.deliveredPrefixRevision===1){waiting=true;await held;}
  return route.fulfill({json:{accepted:true,changed:true,revision:state.revision,deliveredPrefixRevision:state.deliveredPrefixRevision}});
 });
 await frame.evaluate(()=>{void (window as any).AIWhiteboard.explain('Explain the comparison.');});
 await expect.poll(()=>waiting).toBe(true);
 await board.getByRole('button',{name:'Pause Kiro'}).click();
 release();
 await expect.poll(()=>directorStates.at(-1)?.floor).toBe('paused');
 await expect(board.getByRole('button',{name:'Resume Kiro'})).toBeVisible();
 await page.waitForTimeout(500);
 expect(requests).toHaveLength(1);
 expect((await frame.evaluate(()=>(window as any).AIWhiteboard.getDirectorState())).floor).toBe('paused');
 await board.getByRole('button',{name:'Resume Kiro'}).click();
 await expect(board.locator('#playbackToggle')).toBeHidden();
 await expect.poll(()=>directorStates.at(-1)?.floor).toBe('tutor');
 expect(directorStates.at(-1).deliveredPrefixRevision).toBe(1);
 expect(requests).toHaveLength(1);
});

test('visible pause preserves the heard prefix and resumes coordinated speech and drawing once',async({page})=>{
 const directorStates:any[]=[];
 await page.addInitScript(()=>{
  if(window!==window.top)return;
  const harness={complete:false,speechId:'',prefix:'',full:''};
  (window as any).__tutangoPauseVoice=harness;
  window.addEventListener('message',event=>{
   const type=event.data?.type;
   if(type!=='tutango:voice-speak'&&type!=='tutango:voice-cancel')return;
   event.stopImmediatePropagation();
   const target=event.source as Window;
   if(type==='tutango:voice-cancel'){
    if(harness.speechId&&harness.prefix)target.postMessage({type:'tutango:voice-progress',id:harness.speechId,text:harness.prefix,interrupted:true},location.origin);
    target.postMessage({type:'tutango:voice-stopped',id:event.data.id},location.origin);
    return;
   }
   harness.speechId=String(event.data.id);
   harness.full=String(event.data.text||'');
   const words=harness.full.split(/\s+/);
   harness.prefix=words.slice(0,Math.max(4,Math.ceil(words.length*.7))).join(' ');
   target.postMessage({type:'tutango:voice-started',id:harness.speechId,duration:8},location.origin);
   setTimeout(()=>{
    if(harness.complete){
     target.postMessage({type:'tutango:voice-progress',id:harness.speechId,text:harness.full,final:true},location.origin);
     target.postMessage({type:'tutango:voice-ended',id:harness.speechId},location.origin);
    }else target.postMessage({type:'tutango:voice-progress',id:harness.speechId,text:harness.prefix},location.origin);
   },40);
  },true);
 });
 await page.route('**/api/tutor/stream',route=>{
  const action={id:'pause-action',kind:'say_draw',speech:'Keep the system boundary fixed so the comparison tells us what changed inside.',terms:[],coordination:'together',board:{blocks:[{type:'diagram',title:'What stays fixed',preferredWidth:440,preferredHeight:220,commands:[{kind:'line',x:.497,y:.1,x2:.503,y2:.1,color:'blue'},{kind:'line',x:.5,y:.1,x2:.5,y2:.85,color:'blue'},{kind:'rect',x:.05,y:.1,w:.9,h:.75,color:'blue'},{kind:'text',x:.1,y:.3,w:.3,text:'Same boundary',style:'label'},{kind:'text',x:.58,y:.3,w:.3,text:'Compare change',style:'label'}]}]}};
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action})+event('yield',{handoff:'continue',reason:'continue',segmentComplete:true,contract:{allowContinue:true}})});
 });
 const frame=await openBoard(page,directorStates),board=page.frameLocator('iframe');
 await frame.evaluate(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>{const iframe=document.querySelector('iframe') as HTMLIFrameElement;iframe.contentWindow?.postMessage({type:'tutango:voice-status',state:'ready'},location.origin);});
 await frame.locator('#kiroSound').click();
 await expect.poll(()=>frame.evaluate(()=>(document.getElementById('voiceEnabled') as HTMLInputElement).checked)).toBe(true);
 await frame.evaluate(()=>{void (window as any).AIWhiteboard.explain('Compare these two cases without changing the system boundary.');});
 await expect(board.getByRole('button',{name:'Pause Kiro'})).toBeVisible();
 await expect(board.locator('#liveCaption')).toContainText('Keep the system boundary fixed');
 // Wait for the deliberately tiny first mark to complete; the longer drawing remains in progress.
 await page.waitForTimeout(750);
 await board.getByRole('button',{name:'Pause Kiro'}).click();
 await expect(board.getByRole('button',{name:'Resume Kiro'})).toBeVisible();
 await expect.poll(()=>directorStates.at(-1)?.floor).toBe('paused');
 expect(directorStates.at(-1).deliveredPrefixRevision).toBe(0);
 await expect.poll(()=>frame.evaluate(()=>(window as any).AIWhiteboard.getScene().some((item:any)=>item.semantic?.partial))).toBe(true);
 await expect(frame.locator('#transcript')).toContainText('Keep the system boundary fixed');
 await page.evaluate(()=>{(window as any).__tutangoPauseVoice.complete=true;});
 await board.getByRole('button',{name:'Resume Kiro'}).click();
 await expect(board.locator('#playbackToggle')).toBeHidden({timeout:15000});
 await expect.poll(()=>directorStates.at(-1)?.deliveredPrefixRevision).toBe(1);
 const result=await frame.evaluate(()=>{
  const scene=(window as any).AIWhiteboard.getScene();
  return{partial:scene.some((item:any)=>item.semantic?.partial),completed:scene.filter((item:any)=>item.semantic?.title==='What stays fixed').length,director:(window as any).AIWhiteboard.getDirectorState()};
 });
 expect(result).toMatchObject({partial:false,completed:1,director:{floor:'tutor',deliveredPrefixRevision:1}});
 const revisions=directorStates.map(state=>state.revision);
 expect(revisions).toEqual([...revisions].sort((a,b)=>a-b));
});

test('the real grant API blocks a continuation after the browser loses its delivered-prefix acknowledgment',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/tutor/reflect',route=>route.fulfill({json:{status:'no-proposal'}}));
 await page.route('**/api/tutor/prepare-plan',route=>route.fulfill({status:503,json:{error:'No authored preparation in this acceptance.'}}));
 let streamCalls=0,continuationBody='';
 const streamRoute=async(route:Route)=>{
  streamCalls++;
  if(streamCalls>1){
   const response=await route.fetch();continuationBody=await response.text();
   return route.fulfill({response,body:continuationBody});
  }
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  return route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action:{id:'delivered-prefix',kind:'say',speech:'Keep the starting condition fixed before comparing results.',terms:[]}})+event('yield',{handoff:'continue',reason:'provider-stop',segmentComplete:false,contract:{allowContinue:true}})});
 };
 await page.route('**/api/tutor/stream',streamRoute);
 await page.goto('/');
 const status=await page.evaluate(async()=>fetch('/api/status').then(response=>response.json()));
 expect(status).toMatchObject({whiteboard:true,localTutorPreview:true});
 await page.getByRole('button',{name:'Learn with Kiro',exact:true}).first().click();
 const board=page.frameLocator('iframe');
 await expect(board.locator('#board')).toBeVisible();
 const frame=page.frames().find(candidate=>candidate.url().includes('/whiteboard-v17/'))!;
 await frame.waitForFunction(()=>Boolean((window as any).AIWhiteboard?.explain));
 await frame.evaluate(()=>{(document.getElementById('voiceEnabled') as HTMLInputElement).checked=false;});

 let rejectedState:any;
 const directorRoute=async(route:Route)=>{
  const state=route.request().postDataJSON();
  if(state.deliveredPrefixRevision>0){
   rejectedState=state;
   return route.fulfill({status:503,json:{error:'Simulated lost acknowledgment.'}});
  }
  return route.fallback();
 };
 await page.route('**/api/tutor/director-state',directorRoute);
 await frame.evaluate(()=>(window as any).AIWhiteboard.explain('Explain the comparison without a quiz.'));
 await expect(board.locator('#nextTopic')).toHaveText('Resume explanation →');
 await expect.poll(()=>rejectedState?.deliveredPrefixRevision).toBe(1);
 // Keep the lost-acknowledgment condition active through Resume's preflight update.
 await board.locator('#nextTopic').click();
 await expect.poll(()=>continuationBody).toContain('"continuationBlockedBy":"stale-context"');
 expect(streamCalls).toBe(2);
 expect(rejectedState).toMatchObject({deliveredPrefixRevision:1,floor:'tutor'});
});
