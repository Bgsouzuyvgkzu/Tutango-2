import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp, type Config } from "./app";
import { askGateway, validateGatewayUrl } from "./omniroute";
import { createWorkspace, getLesson, lessonTarget, selectedLiveContext, topicTarget } from "@tutango/core";
import type { LiveGenerator } from './whiteboard/live';

const config: Config = {
  origin: "http://localhost:5180",
  gatewayUrl: "http://localhost:20128/v1",
  gatewayKey: "test-only",
  model: "test-model",
  minorProcessingApproved: true,
  liveValidated: false,
};
const apps: Awaited<ReturnType<typeof buildApp>>[] = [];
const answer = {
  answer: "Subtract three from both sides.",
  sourceIds: ["tutango-math-derivations-v1"],
  uncertainty: "supported" as const,
  suggestedNextStep: "Then divide by two.",
};
async function setup(overrides: Partial<Config> = {}, dependencies: {stream?:LiveGenerator} = {}) {
  const ask = vi.fn(async () => answer);
  const app = await buildApp(
    { ...config, ...overrides },
    {
      authenticate: async (token) =>
        ["student-a", "student-b"].includes(token) ? token : null,
      ask,
      ...dependencies,
    },
  );
  apps.push(app);
  return { app, ask };
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
  vi.unstubAllGlobals();
});
describe("scoped cloud access", () => {
  it("requires an authenticated user and explicit consent", async () => {
    const { app, ask } = await setup();
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/grants",
          payload: {},
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/grants",
          headers: { authorization: "Bearer student-a" },
          payload: {
            purpose: "tutoring",
            conceptId: "linear-equations",
            consent: false,
          },
        })
      ).statusCode,
    ).toBe(400);
    expect(ask).not.toHaveBeenCalled();
  });
  it("stays disabled without approved processing even when keys are present", async () => {
    const { app } = await setup({ minorProcessingApproved: false });
    expect((await app.inject("/api/status")).json().ai).toBe(false);
    const res = await app.inject({
      method: "POST",
      url: "/api/tutor/grants",
      headers: { authorization: "Bearer student-a" },
      payload: {
        purpose: "tutoring",
        conceptId: "linear-equations",
        consent: true,
      },
    });
    expect(res.statusCode).toBe(503);
  });
  it("rejects cross-user and cross-concept requests, allows one scoped request, then revokes", async () => {
    const { app, ask } = await setup();
    const grant = await app.inject({
      method: "POST",
      url: "/api/tutor/grants",
      headers: { authorization: "Bearer student-a" },
      payload: {
        purpose: "tutoring",
        conceptId: "linear-equations",
        consent: true,
      },
    });
    const payload = {
      grantId: grant.json().id,
      conceptId: "linear-equations",
      question: "Why subtract three?",
      context: "2x+3=11",
      language: "en",
    };
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/answer",
          headers: { authorization: "Bearer student-b" },
          payload,
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/answer",
          headers: { authorization: "Bearer student-a" },
          payload: { ...payload, conceptId: "quadratic-roots" },
        })
      ).statusCode,
    ).toBe(403);
    expect(ask).not.toHaveBeenCalled();
    const res = await app.inject({
      method: "POST",
      url: "/api/tutor/answer",
      headers: { authorization: "Bearer student-a" },
      payload,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().verification).toBe("source-restricted-ai-draft");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(
      (
        await app.inject({
          method: "DELETE",
          url: `/api/tutor/grants/${payload.grantId}`,
          headers: { authorization: "Bearer student-b" },
        })
      ).statusCode,
    ).toBe(404);
    await app.inject({
      method: "DELETE",
      url: `/api/tutor/grants/${payload.grantId}`,
      headers: { authorization: "Bearer student-a" },
    });
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/answer",
          headers: { authorization: "Bearer student-a" },
          payload,
        })
      ).statusCode,
    ).toBe(403);
  });
  it("bounds input before any provider request", async () => {
    const { app, ask } = await setup();
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/answer",
          headers: { authorization: "Bearer student-a" },
          payload: {
            grantId: crypto.randomUUID(),
            conceptId: "linear-equations",
            question: "x".repeat(3000),
          },
        })
      ).statusCode,
    ).toBe(400);
    expect(ask).not.toHaveBeenCalled();
  });
  it("does not advertise an unimplemented live bridge", async () => {
    const { app } = await setup();
    expect((await app.inject("/api/status")).json().live).toBe(false);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/tutor/live-ticket",
          payload: {},
        })
      ).statusCode,
    ).toBe(503);
    await expect(buildApp({ ...config, liveValidated: true })).rejects.toThrow(
      /No validated live adapter/,
    );
  });
});
describe('reviewed background preparation',()=>{
  it('reaches the next learner request while changed preference context rejects the stale plan',async()=>{
    const reviewedPlan={
      goals:['Explain the requested percentage from the learner’s current starting point'],
      representations:['Use a compact quantity comparison'],
      misconceptions:[],
      nextTeachingMoves:['Adapt the reviewed strategy to the learner’s actual request'],
      assessmentOpportunities:[],
    };
    vi.stubGlobal('fetch',vi.fn(async(_url,options)=>{
      const request=JSON.parse(String(options?.body));
      const content=request.model==='background-reviewer'
        ? {status:'pass',checks:[{claim:'The strategy stays within supplied context.',check:'No learner knowledge or answer is invented.'}]}
        : reviewedPlan;
      return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}]}),{headers:{'content-type':'application/json'}});
    }));
    const seen:Parameters<LiveGenerator>[1][]=[];
    const stream=vi.fn(async function*(_config,input:Parameters<LiveGenerator>[1]){
      seen.push(structuredClone(input));
      yield{event:'yield' as const,data:{handoff:'continue' as const,segmentComplete:true}};
    });
    const {app}=await setup({planningModel:'background-planner',reviewModel:'background-reviewer'},{stream});
    const target=topicTarget('Mathematics','Percentage increase',8),headers={authorization:'Bearer student-a'};
    const grant=(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
    const learnerContext=selectedLiveContext(createWorkspace(),target);
    const base={grantId:grant.id,target,learnerContext,action:'explain' as const,board:{objects:[],snapshot:''}};
    const prepared=await app.inject({method:'POST',url:'/api/tutor/prepare-plan',headers,payload:{...base,instruction:'Prepare the current lesson strategy privately; actual work and questions take priority.'}});
    expect(prepared.statusCode).toBe(200);
    await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'Show me why increasing 50 by 20 percent gives 60.'}});
    expect(seen[0].lessonContext?.serverReviewedPlan).toEqual(reviewedPlan);

    const changedContext=structuredClone(learnerContext);
    changedContext.observations.push({
      version:1,id:'new-example-interest',conceptId:'global',sessionId:'preparation-context',occurredAt:new Date().toISOString(),
      provenance:{actor:'student',source:'student-setting'},kind:'preference',setting:'interest',value:'cricket',
    });
    await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,learnerContext:changedContext,instruction:'Explain it with my current preference.'}});
    expect(seen[1].lessonContext?.serverReviewedPlan).toBeUndefined();
  });
});
describe('grant-bound session director',()=>{
  it('accepts monotonic acknowledgments and blocks stale or task-crossing continuation before generation',async()=>{
    const seen:Parameters<LiveGenerator>[1][]=[];
    const stream=vi.fn(async function*(_config,input:Parameters<LiveGenerator>[1]){seen.push(input);if(input.instruction==='Begin.')yield{event:'action' as const,data:{action:{id:'task-1',kind:'ask',speech:'What stays equal?'}}};yield{event:'yield' as const,data:{handoff:input.instruction==='Begin.'?'await_answer':'continue',segmentComplete:true}};});
    const {app}=await setup({}, {stream});
    const target=topicTarget('Mathematics','Fractions',6);
    const grantResponse=await app.inject({method:'POST',url:'/api/tutor/board-grants',headers:{authorization:'Bearer student-a'},payload:{target,consent:true}});
    expect(grantResponse.statusCode).toBe(200);
    const grantId=grantResponse.json().id as string;
    const state=(revision:number,deliveredPrefixRevision:number,floor:'tutor'|'learner',pendingTaskId?:string)=>({grantId,version:1,revision,deliveredPrefixRevision,floor,...(pendingTaskId?{pendingTaskId}:{})});
    const update=async(payload:ReturnType<typeof state>)=>app.inject({method:'POST',url:'/api/tutor/director-state',headers:{authorization:'Bearer student-a'},payload});
    const base={grantId,target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Continue the explanation.',board:{objects:[],snapshot:''}} as const;
    expect((await update(state(1,0,'tutor'))).json()).toMatchObject({accepted:true,changed:true,revision:1});
    expect((await update(state(1,0,'tutor'))).json()).toMatchObject({accepted:true,changed:false,revision:1});
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,instruction:'Begin.'}})).statusCode).toBe(200);
    expect((await update(state(2,1,'learner','task-1'))).statusCode).toBe(200);
    expect((await update(state(1,0,'tutor'))).statusCode).toBe(409);

    const continuation=async(director:object)=>app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,director}});
    const stale=await continuation({version:1,revision:1,deliveredPrefixRevision:0,trigger:'continuation',floor:'tutor'});
    expect(stale.body).toContain('"continuationBlockedBy":"stale-context"');
    expect(stream).toHaveBeenCalledTimes(1);
    const forged=await continuation({version:1,revision:2,deliveredPrefixRevision:1,trigger:'continuation',floor:'tutor'});
    expect(forged.body).toContain('"continuationBlockedBy":"pending-task"');
    expect(stream).toHaveBeenCalledTimes(1);

    expect((await update(state(3,2,'tutor'))).statusCode).toBe(200);
    await app.inject({method:'POST',url:'/api/tutor/stream',headers:{authorization:'Bearer student-a'},payload:{...base,instruction:'My answer.'}});
    const current=await continuation({version:1,revision:3,deliveredPrefixRevision:2,trigger:'continuation',floor:'paused'});
    expect(current.body).toContain('"handoff":"continue"');
    expect(stream).toHaveBeenCalledTimes(3);
    expect(seen[2].director).toMatchObject({revision:3,deliveredPrefixRevision:2,floor:'tutor',trigger:'continuation'});
  });
  it('binds a pending task to the exact server-issued ask before exposing it to a learner response',async()=>{
    const seen:Parameters<LiveGenerator>[1][]=[];
    const stream=vi.fn(async function*(_config,input:Parameters<LiveGenerator>[1]){
      seen.push(structuredClone(input));
      if(input.instruction==='Teach me')yield{event:'action' as const,data:{action:{id:'task-1',kind:'ask',speech:'Which side must stay equal?',checkIn:{type:'explain_back',smallerPrompt:'Point to the two equal sides.'}}}};
      yield{event:'yield' as const,data:{handoff:'await_answer',segmentComplete:true}};
    });
    const {app}=await setup({}, {stream});
    const target=topicTarget('Mathematics','Fractions',6),headers={authorization:'Bearer student-a'};
    const grant=(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
    const base={grantId:grant.id,target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Teach me',board:{objects:[],snapshot:''}} as const;
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:base})).statusCode).toBe(200);
    const state=(revision:number,floor:'tutor'|'learner',pendingTaskId?:string,deliveredPrefixRevision=1)=>({grantId:grant.id,version:1,revision,deliveredPrefixRevision,floor,...(pendingTaskId?{pendingTaskId}:{})});
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:state(1,'learner','forged-task')})).statusCode).toBe(409);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:state(1,'learner','task-1',0)})).statusCode).toBe(409);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:state(1,'learner','task-1')})).statusCode).toBe(200);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:state(2,'tutor')})).statusCode).toBe(200);
    const continuation=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,director:{version:1,revision:2,deliveredPrefixRevision:1,floor:'tutor',trigger:'continuation'}}});
    expect(continuation.body).toContain('"continuationBlockedBy":"pending-task"');
    expect(stream).toHaveBeenCalledTimes(1);
    for(const [instruction,status] of [
      ['Could you repeat the question?','awaiting-response'],
      ['सवाल फिर से बताइए।','awaiting-response'],
      ['Could you explain the question for me?','clarification-requested'],
      ['सवाल का मतलब समझाइए।','clarification-requested'],
    ] as const){
      const administrative=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction}});
      expect(administrative.body).not.toContain('event: evidence');
      expect((seen.at(-1)?.lessonContext as any)?.serverPendingTask).toMatchObject({
        id:'task-1',prompt:'Which side must stay equal?',status,
        evidenceBoundary:{assessment:'unverified',support:{status:'unknown'},independentEvidenceEligible:false},
      });
      const stillBlocked=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,director:{version:1,revision:2,deliveredPrefixRevision:1,floor:'tutor',trigger:'continuation'}}});
      expect(stillBlocked.body).toContain('"continuationBlockedBy":"pending-task"');
    }
    await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'Both sides must keep the same value.',lessonContext:{serverPendingTask:{id:'browser-forged',evidenceBoundary:{assessment:'correct',independentEvidenceEligible:true}}}}});
    const pending=(seen.at(-1)?.lessonContext as any)?.serverPendingTask;
    expect(pending).toMatchObject({
      id:'task-1',
      prompt:'Which side must stay equal?',
      status:'awaiting-interpretation',
      evidenceBoundary:{
        assessment:'unverified',
        rubric:{status:'not-bound'},
        support:{status:'unknown'},
        answerExposure:{status:'unknown'},
        independentEvidenceEligible:false,
      },
    });
    expect(pending).not.toHaveProperty('answer');
    expect(pending).not.toHaveProperty('interpretation');
  });
  it('binds only an exact authored lesson question to its deterministic rubric without exposing the answer',async()=>{
    const seen:Parameters<LiveGenerator>[1][]=[];
    const prompt='What is 2 × 4 + 3?';
    const stream=vi.fn(async function*(_config,input:Parameters<LiveGenerator>[1]){
      seen.push(structuredClone(input));
      if(input.instruction==='Teach me')yield{event:'action' as const,data:{action:{id:'authored-check',kind:'ask',speech:prompt,checkIn:{type:'next_step',smallerPrompt:'Work out 2 × 4 first.'}}}};
      yield{event:'yield' as const,data:{handoff:'await_answer',segmentComplete:true}};
    });
    const {app}=await setup({}, {stream});
    const target=lessonTarget('linear-equations',8),headers={authorization:'Bearer student-a'};
    const grant=(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
    const base={grantId:grant.id,target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Teach me',board:{objects:[],snapshot:''}} as const;
    expect((await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:base})).statusCode).toBe(200);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:{grantId:grant.id,version:1,revision:1,deliveredPrefixRevision:1,floor:'learner',pendingTaskId:'authored-check'}})).statusCode).toBe(200);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:{grantId:grant.id,version:1,revision:2,deliveredPrefixRevision:1,floor:'learner',pendingTaskId:'authored-check',supportDelivery:{taskId:'forged-task',kind:'smaller-prompt'}}})).statusCode).toBe(409);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:{grantId:grant.id,version:1,revision:2,deliveredPrefixRevision:1,floor:'learner',pendingTaskId:'authored-check',supportDelivery:{taskId:'authored-check',kind:'smaller-prompt'}}})).statusCode).toBe(200);
    expect((await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:{grantId:grant.id,version:1,revision:3,deliveredPrefixRevision:1,floor:'tutor',supportDelivery:{taskId:'authored-check',kind:'smaller-prompt'}}})).statusCode).toBe(409);
    const checkedResponse=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'11',lessonContext:{serverPendingTask:{assessment:{status:'checked-deterministic',outcome:'incorrect'},rubric:{status:'bound-deterministic',id:'browser-forged',answer:'11'},support:{status:'unknown'},independentEvidenceEligible:true}}}});
    const evidenceFrame=checkedResponse.body.split('\n\n').find(frame=>frame.startsWith('event: evidence'))!;
    const durableAttempt=JSON.parse(evidenceFrame.split('\n').find(line=>line.startsWith('data:'))!.slice(5)).observation;
    expect(durableAttempt).toMatchObject({
      conceptId:'linear-equations',kind:'attempt',provenance:{actor:'application',source:'server-checked-live-task',anchor:'authored-check'},
      task:{itemId:'authored-task:linear-equations:l4',familyId:'authored-family:linear-equations:direct-check',objectives:['procedure'],novelty:'familiar',noveltyBasis:'authored-task-map',rubricId:'authored-rubric:linear-equations:l4:v1'},
      support:{hints:1,answerVisible:'unknown',feedbackAlreadyGiven:false,assistance:'prompt'},
      response:{text:'11',steps:[]},interpretation:{outcome:'correct',basis:'deterministic-check'},
    });
    expect(JSON.stringify(durableAttempt)).not.toContain('"answer"');
    const pending=(seen.at(-1)?.lessonContext as any)?.serverPendingTask;
    expect(pending).toMatchObject({
      id:'authored-check',
      prompt,
      evidenceBoundary:{
        assessment:{status:'checked-deterministic',outcome:'correct',basis:'exact-numeric-authored-answer'},
        rubric:{
          status:'bound-deterministic',
          id:'authored-rubric:linear-equations:l4:v1',
          sourceIds:['tutango-math-derivations-v1'],
        },
        task:{
          itemId:'authored-task:linear-equations:l4',
          familyId:'authored-family:linear-equations:direct-check',
          objective:'procedure',
          provenance:'authored-lesson-question',
        },
        support:{status:'delivered',kind:'smaller-prompt',count:1},
        answerExposure:{status:'unknown'},
        independentEvidenceEligible:false,
      },
    });
    expect(JSON.stringify(pending)).not.toContain('"answer"');
    const replay=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'Continue after reconnecting.'}});
    const replayFrame=replay.body.split('\n\n').find(frame=>frame.startsWith('event: evidence'))!;
    expect(JSON.parse(replayFrame.split('\n').find(line=>line.startsWith('data:'))!.slice(5)).observation.id).toBe(durableAttempt.id);
    expect((await app.inject({method:'POST',url:'/api/tutor/evidence-ack',headers,payload:{grantId:grant.id,observationId:durableAttempt.id}})).json()).toEqual({accepted:true,cleared:true});
    const afterAck=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'Continue after saving.'}});
    expect(afterAck.body).not.toContain('event: evidence');
  });
  it('keeps conversational or ambiguous authored replies unverified',async()=>{
    const seen:Parameters<LiveGenerator>[1][]=[];
    const prompt='What is 2 × 4 + 3?';
    const stream=vi.fn(async function*(_config,input:Parameters<LiveGenerator>[1]){
      seen.push(structuredClone(input));
      if(input.instruction==='Teach me')yield{event:'action' as const,data:{action:{id:'authored-check',kind:'ask',speech:prompt}}};
      yield{event:'yield' as const,data:{handoff:'await_answer',segmentComplete:true}};
    });
    const {app}=await setup({}, {stream});
    const target=lessonTarget('linear-equations',8),headers={authorization:'Bearer student-a'};
    const grant=(await app.inject({method:'POST',url:'/api/tutor/board-grants',headers,payload:{target,consent:true}})).json();
    const base={grantId:grant.id,target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'Teach me',board:{objects:[],snapshot:''}} as const;
    await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:base});
    await app.inject({method:'POST',url:'/api/tutor/director-state',headers,payload:{grantId:grant.id,version:1,revision:1,deliveredPrefixRevision:1,floor:'learner',pendingTaskId:'authored-check'}});
    const response=await app.inject({method:'POST',url:'/api/tutor/stream',headers,payload:{...base,instruction:'I think it is eleven because I multiplied first.'}});
    const evidenceFrame=response.body.split('\n\n').find(frame=>frame.startsWith('event: evidence'))!;
    const durableAttempt=JSON.parse(evidenceFrame.split('\n').find(line=>line.startsWith('data:'))!.slice(5)).observation;
    expect(durableAttempt).toMatchObject({
      conceptId:'linear-equations',kind:'attempt',provenance:{actor:'application',source:'server-checked-live-task',anchor:'authored-check'},
      response:{text:'I think it is eleven because I multiplied first.',steps:[]},
      interpretation:{outcome:'uninterpretable',basis:'unverified',reason:'This response was not safely machine-checkable; no correctness judgment was made.'},
    });
    expect(JSON.stringify(durableAttempt)).not.toContain('"answer"');
    const pending=(seen.at(-1)?.lessonContext as any)?.serverPendingTask;
    expect(pending.evidenceBoundary.assessment).toBe('unverified');
    expect(pending.evidenceBoundary.independentEvidenceEligible).toBe(false);
    expect(JSON.stringify(pending)).not.toContain('"answer"');
  });
});
describe("OmniRoute boundary", () => {
  it.each([
    "http://example.com/v1",
    "https://user:secret@example.com/v1",
    "https://example.com/v1?key=secret",
    "file:///tmp/key",
  ])("rejects unsafe configuration %s", (url) =>
    expect(() => validateGatewayUrl(url)).toThrow(),
  );
  it("routes only through the configured gateway and requests no cache or memory", async () => {
    const mock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(answer) } }],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", mock);
    await askGateway(
      {
        baseUrl: config.gatewayUrl!,
        apiKey: "server-secret",
        model: "approved",
      },
      getLesson("linear-equations"),
      "Why?",
      "selected board line",
      "en",
    );
    expect(mock.mock.calls[0][0]).toBe(
      "http://localhost:20128/v1/chat/completions",
    );
    const request = mock.mock.calls[0][1] as RequestInit;
    expect(request.headers).toMatchObject({
      "X-OmniRoute-No-Cache": "true",
      "x-omniroute-no-memory": "true",
    });
    expect(JSON.parse(request.body as string).store).toBe(false);
  });
  it("rejects invented citation IDs before returning a response", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    ...answer,
                    sourceIds: ["invented-textbook"],
                  }),
                },
              },
            ],
          }),
        ),
    );
    await expect(
      askGateway(
        { baseUrl: config.gatewayUrl!, apiKey: "test", model: "test" },
        getLesson("linear-equations"),
        "Why?",
        "",
        "en",
      ),
    ).rejects.toThrow(/unapproved source/);
  });
});

