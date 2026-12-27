import {afterEach,describe,expect,it,vi} from 'vitest';
import {createWorkspace, selectedLiveContext, topicTarget, lessonTarget, readServerEvents} from '@tutango/core';
import {buildApp, type Config} from '../app';
import {streamLiveTurn, liveRequestSchema, LIVE_SYSTEM, type LiveRequest, type LiveEvent} from './live';
import {inspectTeachingPerformance} from './whiteboard-pedagogy';
import {TurnGate,circuitCommands} from '@tutango/core';

const target=topicTarget('Mathematics','Fair shares',6);
const base:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Show equal sharing.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]}};
const gateway={baseUrl:'http://127.0.0.1:20128/v1',apiKey:'test-only-secret',model:'test-model',kiro:{"prompt":false,"allowContinue":false,"lessonPlan":false,"responseAdaptation":false,"adaptiveSilence":false,"presentation":false,"languageGuard":false,"contextAudit":false,"contextScope":"current"} as const};
const say={id:'reason',kind:'say',speech:"Nobody should get extra, and we need to use the whole pile.",terms:[]};
const ask={id:'check',kind:'ask',speech:'Which group should get the next counter?',checkIn:{type:'next_step',smallerPrompt:'Point to the group with fewer counters.'},terms:[]};
function response(actions:unknown[], cancelled=vi.fn()) {
  const text=JSON.stringify({tutorPerformance:{actions},handoff:'await_answer'});
  return new Response(new ReadableStream<Uint8Array>({
    start(controller){controller.enqueue(new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{content:text}}]})+'\n\n'));},
    cancel:cancelled,
  }),{headers:{'content-type':'text/event-stream'}});
}
async function collect(input=base){const events:LiveEvent[]=[];for await(const item of streamLiveTurn(gateway,input,new AbortController().signal))events.push(item);return events;}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('actual provider stream boundaries',()=>{
  it('rejects a fraction picture that calls colored outlines shaded, and an idk question that gives its answer away',()=>{
    const outlined={id:'fraction',kind:'say_draw',speech:'Here are three shaded parts out of four equal parts.',board:{blocks:[{type:'diagram',commands:[{kind:'rect',x:.1,y:.2,w:.2,h:.6,color:'blue'}]}]}};
    expect(inspectTeachingPerformance([outlined],{followup:true,questionBudget:1,shortTurn:true}).issues).toContain('shaded rectangles need a visible fill, not only colored outlines');
    const round={id:'round',kind:'say',speech:"Let's give each box one counter to start sharing."};
    // Word order differs from the common 'one counter in each box' phrasing.
    const question={...ask,speech:'How many counters are in just that first box right now?'};
    expect(inspectTeachingPerformance([round,question],{followup:true,questionBudget:1,shortTurn:true,completeTurn:true}).acceptable).toBe(false);
  });
  it('drops everything after the check-in even when it arrives in the same provider frame',async()=>{
    const cancelled=vi.fn(),mock=vi.fn<typeof fetch>(async()=>response([say,ask,{...say,id:'forbidden',speech:'This must never reach the learner.'}],cancelled));vi.stubGlobal('fetch',mock);
    const events=await collect();
    expect(events.map(e=>e.event)).toEqual(['action','action','yield']);
    expect(JSON.stringify(events)).not.toContain('forbidden');expect(cancelled).toHaveBeenCalledOnce();
    expect(events[0].data.delivery).toMatchObject({voiceSpeed:.90});
    const body=JSON.parse(mock.mock.calls[0][1]!.body as string);
    expect(body.store).toBe(false);expect(body.messages[0].content).toBe(LIVE_SYSTEM);
    const request=JSON.parse(body.messages[1].content);expect(request.teachingBrief.dossier.dimensions.procedure.state).toBe('unobserved');
    expect(body.messages[1].content).not.toContain('test-only-secret');
  });
  it.each([
    {speech:'Think of charge passing a point each second. We call that current.',known:['charge'],term:'current',meaning:'Think of charge passing a point each second',definedBy:'We call that current'},
    {speech:'This is a part that restricts the flow. We call that a resistor.',known:[],term:'resistor',meaning:'This is a part that restricts the flow',definedBy:'We call that a resistor'},
  ])('keeps an already spoken $term definition without a second model call for missing metadata',async fixture=>{
    const define={...say,speech:fixture.speech};
    const mock=vi.fn<typeof fetch>(async()=>response([define,ask]));vi.stubGlobal('fetch',mock);
    const events=await collect({...base,lessonContext:{knownTerms:fixture.known,conversation:[]}});
    expect(events[0].data.action).toMatchObject({terms:[{term:fixture.term,meaning:fixture.meaning,definedBy:fixture.definedBy}]});
    expect(events.at(-1)!.data.meta).toMatchObject({repairedActions:0});expect(mock).toHaveBeenCalledOnce();
  });
  it('supplies a scoped curriculum brief without private task keys or rubrics',async()=>{
    const checkedTarget=lessonTarget('linear-equations',8);
    const checkedInput={...base,target:checkedTarget,learnerContext:selectedLiveContext(createWorkspace(),checkedTarget)};
    const mock=vi.fn<typeof fetch>(async()=>response([say,ask]));vi.stubGlobal('fetch',mock);
    await collect(checkedInput);
    const body=JSON.parse(mock.mock.calls[0][1]!.body as string);
    const request=JSON.parse(body.messages[1].content);
    expect(request.curriculum.curriculumPack).toMatchObject({
      packId:'cbse-grade-8-linear-equations-v1',
      review:{status:'engineering-review-ready'},
      coverage:{officialEditionVerified:false},
    });
    expect(request.curriculum.curriculumPack).not.toHaveProperty('tasks');
    expect(body.messages[1].content).not.toContain('3x + 5 = 20');
    expect(body.messages[1].content).not.toContain('subtracting 7 from 19 gives 12');
  });
  it('uses the learner teaching language for checked source explanations',async()=>{
    const checkedTarget=lessonTarget('linear-equations',8);
    const workspace=createWorkspace();workspace.profile.language='hi';
    const checkedInput={...base,target:checkedTarget,learnerContext:selectedLiveContext(workspace,checkedTarget)};
    const mock=vi.fn<typeof fetch>(async()=>response([say,ask]));vi.stubGlobal('fetch',mock);
    await collect(checkedInput);
    const body=JSON.parse(mock.mock.calls[0][1]!.body as string);
    const request=JSON.parse(body.messages[1].content);
    expect(request.language).toBe('hi');
    expect(request.curriculum.text[0].explanation).toContain('समीकरण');
    expect(request.curriculum.text[0].explanation).not.toContain('An equation is like');
  });
  it('counts charge and a component name as jargon too, rather than hiding them inside a current definition',()=>{
    const overloaded={...say,speech:'Charge passes through a resistor each second. We call that current.',terms:[{term:'current',meaning:'Charge passes through a resistor each second',definedBy:'We call that current'}]};
    const inspected=inspectTeachingPerformance([overloaded],{followup:true,questionBudget:1,shortTurn:true,knownTerms:[]});
    expect(inspected.acceptable).toBe(false);
    expect(inspected.issues.join(' ')).toContain('one new technical term per turn');
    expect(inspected.issues.join(' ')).toContain('charge');
    expect(inspected.issues.join(' ')).toContain('resistor');
  });
  it('does not invent circuit terminology or direction arrows when a compact schematic omits them',()=>{
    const plain=circuitCommands({kind:'series-circuit'});
    expect(plain.filter(command=>command.kind==='text').map(command=>command.text)).toEqual(['+','−']);
    expect(plain.some(command=>command.kind==='arrow')).toBe(false);
    const labeled=circuitCommands({kind:'series-circuit',batteryLabel:'6 V',resistorLabel:'3 Ω',currentLabel:'I',flow:'conventional'});
    expect(labeled.filter(command=>command.kind==='text').map(command=>command.text)).toEqual(['+','−','6 V','3 Ω','I']);
    expect(labeled.some(command=>command.kind==='arrow')).toBe(true);
  });
  it('rejects a short board sentence and the misleading claim that a component slows the flow down',()=>{
    const boardSentence={...say,kind:'say_write',speech:'If any counters stay behind, our sharing is unfinished.',board:{blocks:[{type:'text',text:'Entire pile must be distributed'}]}};
    expect(inspectTeachingPerformance([boardSentence],{followup:true,questionBudget:1,shortTurn:true}).issues).toContain('keep the reason in voice; replace the board sentence with keywords or symbols');
    const misleading={...say,speech:'This part slows the flow down.'};
    expect(inspectTeachingPerformance([misleading],{followup:true,questionBudget:1,shortTurn:true}).issues).toContain('a resistor limits the steady amount passing each second throughout the loop; do not imply flow slows only at the component');
  });
  it('catches Hindi fraction readback and whole-question reminders, and keeps a capped check-in in Hindi',()=>{
    const repeated={...say,kind:'say_write',speech:'यह हिस्सा एक बटा दो है।',board:{blocks:[{type:'text',style:'equation',text:'1/2'}]}};
    expect(inspectTeachingPerformance([repeated],{followup:true,questionBudget:1,shortTurn:true}).issues).toContain('do not read the written equation aloud; say why the step works');
    const question={...ask,speech:'चार बराबर टुकड़ों से आधा हिस्सा पाने के लिए कितने टुकड़े चाहिए?',checkIn:{type:'predict' as const,smallerPrompt:'चार टुकड़ों में से आधा कितना होगा?'}};
    expect(inspectTeachingPerformance([question],{followup:true,questionBudget:1,shortTurn:true}).issues).toContain('make the Hindi counting reminder smaller: point to one item or count a subset, not the same collection');
    const gate=new TurnGate([],undefined,'hi');gate.accept({...say,speech:'दोनों हिस्से बराबर होंगे, तभी दोनों को उतनी ही रोटी मिलेगी।'});
    expect(gate.finish().speech).toContain('अपने शब्दों');
    expect(gate.actions.at(-1)?.checkIn?.smallerPrompt).not.toMatch(/[a-z]/i);
  });
  it('ends a capped turn with one concrete check-in instead of continuing a lecture',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>response([say,{...say,id:'two',speech:"We can put one counter into each box, so nobody gets extra."},{...say,id:'three',speech:"The boxes stand for people, and the dots stand for things they share."},{...say,id:'four',speech:'Another idea would start here.'}])));
    const events=await collect();expect(events.at(-1)!.event).toBe('yield');expect(events.at(-1)!.data.reason).toBe('cap');
    expect(JSON.stringify(events)).not.toContain('Another idea');expect(events.at(-2)!.data.action).toMatchObject({kind:'ask'});
  });
  it('makes idk turns smaller from selected records, rather than trusting a supplied browser brief',async()=>{
    const mock=vi.fn<typeof fetch>(async()=>response([say,ask]));vi.stubGlobal('fetch',mock);
    await collect({...base,instruction:'idk'});
    const body=JSON.parse(mock.mock.calls[0][1]!.body as string),context=JSON.parse(body.messages[1].content);
    expect(context.limits.teachingActions).toBe(2);expect(context.teachingBrief.preferredStepSize).toBe('small');
    const parsed=liveRequestSchema.parse({...base,personalization:{mastery:100},sessionContext:{unsafe:'not authoritative'}});
    expect(parsed).not.toHaveProperty('personalization');expect(parsed).not.toHaveProperty('sessionContext');
  });
  it('cancels a blocked provider stream on interruption and does not add a fallback question',async()=>{
    const cancelled=vi.fn();let providerSignal:AbortSignal|undefined;
    vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{providerSignal=init!.signal as AbortSignal;return new Response(new ReadableStream<Uint8Array>({cancel:cancelled}),{headers:{'content-type':'text/event-stream'}});}));
    const abort=new AbortController(),iterator=streamLiveTurn(gateway,base,abort.signal),next=iterator.next();
    await vi.waitFor(()=>expect(providerSignal).toBeDefined());abort.abort();
    await expect(next).rejects.toMatchObject({name:'AbortError'});expect(providerSignal!.aborted).toBe(true);expect(cancelled).toHaveBeenCalled();
  });
  it('reads an action repair returned as SSE by an OpenAI-compatible gateway',async()=>{
    const mock=vi.fn().mockResolvedValueOnce(response([{...say,speech:'Great question! Let us delve into it.'},ask])).mockResolvedValueOnce(new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(say)}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}}));
    vi.stubGlobal('fetch',mock);const events=await collect();
    expect(events[0].data.action).toMatchObject({speech:say.speech});expect(events.at(-1)!.data.meta).toMatchObject({repairedActions:1});expect(mock).toHaveBeenCalledTimes(2);
  });
  it('accepts an outer JSON fence from the gateway without bypassing action validation',async()=>{
    const mock=vi.fn().mockResolvedValueOnce(response([{...say,speech:'Great question! Let us delve into it.'},ask])).mockResolvedValueOnce(Response.json({choices:[{message:{content:'```json\n'+JSON.stringify(say)+'\n```'}}]}));
    vi.stubGlobal('fetch',mock);const events=await collect();
    expect(events[0].data.action).toMatchObject({speech:say.speech});expect(events.at(-1)!.data.meta).toMatchObject({repairedActions:1});
  });
  it('still refuses invalid teaching content inside a JSON fence',async()=>{
    const bad={...say,speech:'Great question! Let us delve into it.'};
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(response([bad,ask])).mockResolvedValueOnce(Response.json({choices:[{message:{content:'```json\n'+JSON.stringify(bad)+'\n```'}}]})));
    await expect(collect()).rejects.toThrow();
  });
});

describe('main-app scoped tutor route',()=>{
  const apps:Awaited<ReturnType<typeof buildApp>>[]=[];
  const config:Config={origin:'http://127.0.0.1:5190',gatewayUrl:gateway.baseUrl,gatewayKey:gateway.apiKey,model:gateway.model,minorProcessingApproved:true,liveValidated:false};
  async function setup(overrides:Partial<Config>={}){
    let closed=false;
    const stream=vi.fn(async function* (_c:unknown,input:LiveRequest,signal:AbortSignal){try{yield{event:'action' as const,data:{action:say}};yield{event:'yield' as const,data:{handoff:'await_answer'}};yield{event:'action' as const,data:{action:{...say,id:'late'}}};}finally{closed=true;}});
    const app=await buildApp({...config,...overrides},{authenticate:async token=>['student-a','student-b'].includes(token)?token:null,stream});apps.push(app);
    return {app,stream,closed:()=>closed};
  }
  afterEach(async()=>{await Promise.all(apps.splice(0).map(a=>a.close()));});
  async function grant(app:Awaited<ReturnType<typeof buildApp>>,headers={authorization:'Bearer student-a'}){
    return(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
  }
  it('requires a signed-in learner and scopes a grant to the exact topic',async()=>{
    const {app,stream}=await setup();
    expect((await app.inject({method:'POST',url:'/api/tutor/board-grants',payload:{target,consent:true}})).statusCode).toBe(401);
    const g=await grant(app);
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-b'},payload:{...base,grantId:g.id}})).statusCode).toBe(403);
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,grantId:g.id,target:topicTarget('Physics','Other topic',6)}})).statusCode).toBe(403);
    expect(stream).not.toHaveBeenCalled();
  });
  it('streams from the authorized main app and closes generation at terminal yield',async()=>{
    const {app,stream,closed}=await setup(),g=await grant(app);
    const res=await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,grantId:g.id}});
    expect(res.statusCode).toBe(200);expect(res.headers['content-type']).toContain('text/event-stream');expect(res.body).toContain('event: yield');
    expect(res.body).not.toContain('late');expect(stream).toHaveBeenCalledOnce();expect(closed()).toBe(true);
  });
  it('rejects a revoked grant and prevents another learner from revoking it',async()=>{
    const {app}=await setup(),g=await grant(app);
    expect((await app.inject({method:'DELETE',url:'/api/tutor/board-grants/'+g.id,headers:{authorization:'Bearer student-b'}})).statusCode).toBe(404);
    expect((await app.inject({method:'DELETE',url:'/api/tutor/board-grants/'+g.id,headers:{authorization:'Bearer student-a'}})).statusCode).toBe(200);
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,grantId:g.id}})).statusCode).toBe(403);
  });
  it('allows only a matching loopback Origin for the explicitly enabled developer preview',async()=>{
    const {app}=await setup({minorProcessingApproved:false,localTutorPreview:true});
    expect((await app.inject({method:'POST',url:'/api/tutor/board-grants',headers:{origin:'https://another.example'},payload:{target,consent:true}})).statusCode).toBe(401);
    const g=await grant(app,{origin:config.origin} as never);
    expect(g.localToken).toBeTruthy();
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer '+g.localToken},payload:{...base,grantId:g.id}})).statusCode).toBe(200);
    expect((await app.inject('/api/status')).json()).toMatchObject({whiteboard:true,ai:false,live:false});
  });
  it('cannot enable a development bypass on a hosted origin or in production',async()=>{
    await expect(buildApp({...config,localTutorPreview:true,origin:'https://tutango.example'})).rejects.toThrow(/loopback/);
    vi.stubEnv('NODE_ENV','production');
    await expect(buildApp({...config,localTutorPreview:true})).rejects.toThrow(/non-production/);
    vi.unstubAllEnvs();
  });
});
