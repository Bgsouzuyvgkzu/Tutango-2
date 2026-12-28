import { randomUUID } from 'node:crypto';
import {kiroFlags,type KiroFlags} from './whiteboard/kiro-flags';
import {newKiroTurnState,type KiroTurnState} from './whiteboard/kiro-state';
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { createClient } from "@supabase/supabase-js";
import {
  attemptSchema,
  checkAnswer,
  getLesson,
  parseNumber,
  grantRequestSchema,
  tutorRequestSchema,
  type TutorAnswer,
  type ConceptId,
  type AttemptObservation,
  liveTargetSchema, type LiveTarget,
} from "@tutango/core";
import { askGateway, validateGatewayUrl } from "./omniroute";
import { z } from 'zod';
import { liveRequestSchema, sessionDirectorStateSchema, continuationBlockReason, blockedContinuationEvent, streamLiveTurn, analyzeLiveBoard, reflectLiveLearning, type LiveGenerator, type LiveGateway, type SessionDirectorState } from './whiteboard/live';
import {prepareTeachingPlan,preparationBasis,type PrivateTeachingPlan} from './whiteboard/kiro-preparation';
export interface Config {
  kiro?:Partial<KiroFlags>;
  origin: string;
  supabaseUrl?: string;
  supabaseKey?: string;
  gatewayUrl?: string;
  gatewayKey?: string;
  model?: string;
  minorProcessingApproved: boolean;
  liveUrl?: string;
  liveValidated: boolean;
  localTutorPreview?: boolean;
  reasoningEffort?: LiveGateway['reasoningEffort'];
  reflectionModel?: string;
  reviewModel?:string;
  planningModel?:string;
  reviewMode?:LiveGateway['reviewMode'];
  hedge?:LiveGateway['hedge'];
}
interface LiveTaskEvidenceBoundary {
  assessment:
    | 'unverified'
    | {status:'checked-deterministic';outcome:'correct'|'incorrect';basis:'exact-numeric-authored-answer'};
  rubric:
    | {status:'not-bound'}
    | {status:'bound-deterministic';id:string;sourceIds:string[]};
  task?:{
    itemId:string;
    familyId:string;
    objective:'procedure';
    provenance:'authored-lesson-question';
  };
  support:
    | {status:'unknown'}
    | {status:'delivered';kind:'smaller-prompt';count:1};
  answerExposure:{status:'unknown'};
  independentEvidenceEligible:false;
}
interface IssuedLearnerTask {
  id:string;
  prompt:string;
  checkIn?:unknown;
  issuedAt:string;
  evidenceBoundary:LiveTaskEvidenceBoundary;
}
function liveTaskEvidence(target:LiveTarget,prompt:string):LiveTaskEvidenceBoundary {
  const base={
    assessment:'unverified' as const,
    support:{status:'unknown' as const},
    answerExposure:{status:'unknown' as const},
    independentEvidenceEligible:false as const,
  };
  if(target.checkedConcept){
    const lesson=getLesson(target.checkedConcept);
    const normalized=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ');
    const beat=lesson.beats.find(candidate=>candidate.question&&normalized(candidate.question.prompt)===normalized(prompt));
    if(beat?.question)return {
      ...base,
      rubric:{
        status:'bound-deterministic',
        id:`authored-rubric:${lesson.id}:${beat.id}:v1`,
        sourceIds:lesson.sources.filter(source=>source.verification==='mathematical-derivation').map(source=>source.id),
      },
      task:{
        itemId:`authored-task:${lesson.id}:${beat.id}`,
        familyId:`authored-family:${lesson.id}:direct-check`,
        objective:'procedure',
        provenance:'authored-lesson-question',
      },
    };
  }
  // A reviewed ask is not automatically a checked task or a trustworthy assistance ledger.
  return {...base,rubric:{status:'not-bound'}};
}
function checkedLiveTask(task:IssuedLearnerTask,target:LiveTarget,response:string):IssuedLearnerTask {
  const evidence=task.evidenceBoundary;
  if(evidence.rubric.status!=='bound-deterministic'||!evidence.task||!target.checkedConcept||parseNumber(response)===null)return task;
  const lesson=getLesson(target.checkedConcept);
  const normalized=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ');
  const beat=lesson.beats.find(candidate=>candidate.question&&normalized(candidate.question.prompt)===normalized(task.prompt));
  if(!beat?.question||evidence.task.itemId!==`authored-task:${lesson.id}:${beat.id}`)return task;
  return {...task,evidenceBoundary:{...evidence,assessment:{status:'checked-deterministic',outcome:checkAnswer(response,beat.question.answer)?'correct':'incorrect',basis:'exact-numeric-authored-answer'},independentEvidenceEligible:false}};
}
function pendingTaskAdministration(text:string):'repeat'|'clarify'|undefined{
  const clean=text.normalize('NFC').trim();
  const repeat=/^(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:repeat|say)\s+(?:the|that)\s+question(?:\s+again)?[.!?]*$/iu.test(clean)
    || /^what\s+was\s+the\s+question[.!?]*$/iu.test(clean)
    || /^(?:कृपया\s+)?(?:सवाल|प्रश्न)\s+(?:फिर\s+से\s+)?(?:दोहराओ|दोहराइए|बताओ|बताइए)[।.!?]*$/u.test(clean);
  if(repeat)return 'repeat';
  const clarify=/^(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:explain|clarify)\s+(?:the|that)\s+question(?:\s+(?:for\s+me|again))?[.!?]*$/iu.test(clean)
    || /^(?:what\s+does\s+(?:the|that)\s+question\s+mean|i\s+do\s+not\s+understand\s+(?:the|that)\s+question)[.!?]*$/iu.test(clean)
    || /^(?:कृपया\s+)?(?:सवाल|प्रश्न)(?:\s+का\s+मतलब)?\s+(?:समझाओ|समझाइए|स्पष्ट\s+करो|स्पष्ट\s+कीजिए)[।.!?]*$/u.test(clean)
    || /^(?:सवाल|प्रश्न)\s+का\s+मतलब\s+क्या\s+है[।.!?]*$/u.test(clean);
  return clarify?'clarify':undefined;
}
/** Repeating or clarifying a task is administration, not an attempted answer. */
interface Grant {
  pendingEvidence?:AttemptObservation;
  preparation?:{basis:string;plan:PrivateTeachingPlan;expires:number};
  issuedTask?:IssuedLearnerTask;
  pendingTask?:IssuedLearnerTask;
  kiroState?:KiroTurnState;
  directorState?:SessionDirectorState;
  id: string;
  userId: string;
  conceptId: string;
  target?: LiveTarget;
  localToken?: string;
  expiresAt: number;
  controller: AbortController;
}
interface Dependencies {
  authenticate?: (token: string) => Promise<string | null>;
  ask?: (
    concept: ConceptId,
    question: string,
    context: string,
    language: string,
    signal: AbortSignal,
  ) => Promise<TutorAnswer>;
  stream?: LiveGenerator;
}
export async function buildApp(config: Config, deps: Dependencies = {}) {
  const app = Fastify({
    logger: false,
    bodyLimit: 3 * 1024 * 1024,
    requestTimeout: 120000,
  });
  await app.register(cors, {
    origin: config.origin,
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });
  await app.register(helmet);
  await app.register(rateLimit, { max: 60, timeWindow: "1 minute" });
  const client =
    config.supabaseUrl && config.supabaseKey
      ? createClient(config.supabaseUrl, config.supabaseKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;
  const authenticate =
    deps.authenticate ??
    (async (token: string) => {
      if (!client) return null;
      const { data, error } = await client.auth.getUser(token);
      return error ? null : (data.user?.id ?? null);
    });
  const grants = new Map<string, Grant>();
  const ai = Boolean(
    config.gatewayUrl &&
    config.gatewayKey &&
    config.model &&
    config.minorProcessingApproved,
  );
  const live = false;
  const loopback = (value: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(value).hostname);
  // A developer's loopback preview never substitutes for a configured account or production consent.
  const localPreview = config.localTutorPreview === true && process.env.NODE_ENV !== 'production' && loopback(config.origin) && !!config.gatewayUrl && loopback(config.gatewayUrl);
  if (config.localTutorPreview && !localPreview) throw new Error('Local tutor preview requires a non-production loopback app and gateway.');
  const whiteboard = Boolean((ai || localPreview) && config.gatewayUrl && config.gatewayKey && config.model);
  if (config.gatewayUrl) validateGatewayUrl(config.gatewayUrl);
  // A protocol-aware bridge is a separate phase. A generic relay cannot enforce
  // approved model, tools, context or audio limits, even behind a consent ticket.
  if (config.liveValidated)
    throw new Error("No validated live adapter is implemented in this phase.");
  const cleanup = setInterval(() => {
    for (const [id, g] of grants)
      if (g.expiresAt < Date.now()) {
        g.controller.abort();
        grants.delete(id);
      }
  }, 15000);
  cleanup.unref();
  app.addHook("onClose", () => {
    clearInterval(cleanup);
    for (const g of grants.values()) g.controller.abort();
  });
  async function user(header: unknown) {
    if (typeof header !== "string" || !header.startsWith("Bearer "))
      return null;
    try {
      return await authenticate(header.slice(7));
    } catch {
      return null;
    }
  }
  app.get("/api/status", async () => ({
    kiro:kiroFlags(config.kiro),
    auth: Boolean(client),
    ai,
    live,
    whiteboard,
    localTutorPreview: localPreview,
    mode: ai ? "configured" : "local-only",
    privatePromptLogging: false,
  }));
  app.get("/api/health", async () => ({ ok: true }));
  app.post("/api/tutor/grants", async (req, reply) => {
    const uid = await user(req.headers.authorization);
    if (!uid)
      return reply
        .code(401)
        .send({ error: "Sign in to authorize a tutoring session." });
    const input = grantRequestSchema.safeParse(req.body);
    if (!input.success)
      return reply.code(400).send({ error: "Invalid session consent." });
    if (!ai)
      return reply.code(503).send({
        error: "Private AI processing is not configured and approved.",
      });
    if ([...grants.values()].filter((g) => g.userId === uid).length >= 3)
      return reply
        .code(429)
        .send({ error: "Close an existing session first." });
    const g: Grant = {
      id: crypto.randomUUID(),
      userId: uid,
      conceptId: input.data.conceptId,
      expiresAt: Date.now() + 30 * 60000,
      controller: new AbortController(),
    };
    grants.set(g.id, g);
    return {
      id: g.id,
      expiresAt: new Date(g.expiresAt).toISOString(),
      scope: "selected-lesson-context",
      processor: "Tutango session service and configured OmniRoute provider",
    };
  });
  app.delete<{ Params: { id: string } }>(
    "/api/tutor/grants/:id",
    async (req, reply) => {
      const uid = await user(req.headers.authorization);
      if (!uid)
        return reply.code(401).send({ error: "Authentication required." });
      const g = grants.get(req.params.id);
      if (!g || g.userId !== uid)
        return reply.code(404).send({ error: "Session not found." });
      g.controller.abort();
      grants.delete(g.id);
      return { revoked: true };
    },
  );
  app.post("/api/tutor/answer", async (req, reply) => {
    const uid = await user(req.headers.authorization);
    if (!uid)
      return reply.code(401).send({ error: "Authentication required." });
    const input = tutorRequestSchema.safeParse(req.body);
    if (!input.success)
      return reply.code(400).send({ error: "Invalid question." });
    const { grantId, conceptId, question, context, language } = input.data;
    const grant = grants.get(grantId);
    if (
      !grant ||
      grant.userId !== uid ||
      grant.conceptId !== conceptId ||
      grant.expiresAt <= Date.now() ||
      grant.controller.signal.aborted
    )
      return reply
        .code(403)
        .send({ error: "This session is not authorized for that context." });
    if (!ai) return reply.code(503).send({ error: "AI is not configured." });
    try {
      const signal = AbortSignal.any([
        grant.controller.signal,
        AbortSignal.timeout(30000),
      ]);
      const answer = deps.ask
        ? await deps.ask(conceptId, question, context, language, signal)
        : await askGateway(
            {
              baseUrl: config.gatewayUrl!,
              apiKey: config.gatewayKey!,
              model: config.model!,kiro:config.kiro,
            },
            getLesson(conceptId),
            question,
            context,
            language,
            signal,
          );
      if (grant.controller.signal.aborted)
        return reply
          .code(403)
          .send({ error: "Session authorization was revoked." });
      return { ...answer, verification: "source-restricted-ai-draft" };
    } catch {
      return reply.code(502).send({
        error:
          "Kiro could not verify an answer right now. Your work is safe; try again shortly.",
      });
    }
  });
  app.post("/api/tutor/live-ticket", async (_req, reply) =>
    reply
      .code(503)
      .send({
        error:
          "The OmniRoute live bridge has not been implemented and validated.",
      }),
  );
  app.post('/api/tutor/board-grants', async (req, reply) => {
    const input = z.object({ target: liveTargetSchema, consent: z.literal(true) }).strict().safeParse(req.body);
    if (!input.success) return reply.code(400).send({ error: 'Invalid lesson context.' });
    if (!whiteboard) return reply.code(503).send({ error: 'Kiro’s model connection is not configured for this app yet.' });
    const uid = await user(req.headers.authorization);
    const local = !uid && localPreview && req.headers.origin === config.origin;
    if (!uid && !local) return reply.code(401).send({ error: 'Sign in before connecting Kiro.' });
    const g: Grant = { id: crypto.randomUUID(), userId: uid ?? crypto.randomUUID(), conceptId: input.data.target.id, target: input.data.target,
      expiresAt: Date.now() + 30 * 60000, controller: new AbortController(), ...(local ? { localToken: crypto.randomUUID() } : {}) };
    if ([...grants.values()].filter(g => uid && g.userId === uid).length >= 3) return reply.code(429).send({ error: 'Close an existing lesson first.' });
    if (local && [...grants.values()].filter(g => g.localToken).length >= 20) return reply.code(429).send({ error: 'Close an existing local lesson first.' });
    grants.set(g.id, g);
    return { id: g.id, expiresAt: new Date(g.expiresAt).toISOString(), localToken: g.localToken, scope: 'selected-topic-and-relevant-learning-records', processor: 'Configured OmniRoute model. Voice synthesis remains on device.' };
  });
  async function authorizedBoard(header: unknown, grantId: string, target?: LiveTarget) {
    const grant = grants.get(grantId);
    if (!grant?.target || grant.expiresAt <= Date.now() || grant.controller.signal.aborted) return null;
    const authorized = grant.localToken ? header === `Bearer ${grant.localToken}` : (await user(header)) === grant.userId;
    if (!authorized || (target && JSON.stringify(target) !== JSON.stringify(grant.target))) return null;
    return grant;
  }
  app.delete<{ Params: { id: string } }>('/api/tutor/board-grants/:id', async (req, reply) => {
    const grant = await authorizedBoard(req.headers.authorization, req.params.id);
    if (!grant) return reply.code(404).send({ error: 'Lesson session not found.' });
    grant.controller.abort(); grants.delete(grant.id); return { revoked: true };
  });
  const gateway = (turnState?:KiroTurnState): LiveGateway => ({ planningModel:config.planningModel,hedge:config.hedge,reviewMode:config.reviewMode??'segment',kiro:config.kiro,turnState, baseUrl: config.gatewayUrl!, apiKey: config.gatewayKey!, model: config.model!,reviewModel:config.reviewModel, reasoningEffort: config.reasoningEffort });
  const directorUpdateSchema=sessionDirectorStateSchema.extend({grantId:z.string().uuid()});
  app.post('/api/tutor/director-state',async(req,reply)=>{
    const parsed=directorUpdateSchema.safeParse(req.body);if(!parsed.success)return reply.code(400).send({error:'Invalid session director state.'});
    const {grantId,...next}=parsed.data;
    const grant=await authorizedBoard(req.headers.authorization,grantId);if(!grant)return reply.code(403).send({error:'This lesson session has ended.'});
    const current=grant.directorState;
    if(current&&next.revision===current.revision){
      if(JSON.stringify(next)!==JSON.stringify(current))return reply.code(409).send({error:'Session director revision already has different state.'});
      return{accepted:true,changed:false,revision:current.revision,deliveredPrefixRevision:current.deliveredPrefixRevision};
    }
    if(current&&(next.revision<current.revision||next.deliveredPrefixRevision<current.deliveredPrefixRevision))
      return reply.code(409).send({error:'Session director state is stale.'});
    if(next.floor==='learner'){
      const pending=grant.pendingTask?.id===next.pendingTaskId?grant.pendingTask:undefined;
      const issued=grant.issuedTask?.id===next.pendingTaskId?grant.issuedTask:undefined;
      const task=pending??issued;
      if(!task)return reply.code(409).send({error:'The acknowledged learner task was not issued by this session.'});
      if(issued&&next.deliveredPrefixRevision!==(current?.deliveredPrefixRevision??0)+1)
        return reply.code(409).send({error:'A newly delivered learner task must advance the delivered prefix exactly once.'});
      let acknowledgedTask=task;
      if(next.supportDelivery){
        const currentTask=current?.floor==='learner'&&current.pendingTaskId===task.id&&grant.pendingTask?.id===task.id;
        const exactNext=current&&next.revision===current.revision+1&&next.deliveredPrefixRevision===current.deliveredPrefixRevision;
        const checkIn=task.checkIn&&typeof task.checkIn==='object'?task.checkIn as {smallerPrompt?:unknown}:undefined;
        if(!currentTask||!exactNext||next.supportDelivery.taskId!==task.id||typeof checkIn?.smallerPrompt!=='string'||!checkIn.smallerPrompt.trim())
          return reply.code(409).send({error:'Delivered support must match the current server-issued learner task.'});
        acknowledgedTask={...task,evidenceBoundary:{...task.evidenceBoundary,support:{status:'delivered',kind:'smaller-prompt',count:1},independentEvidenceEligible:false}};
      }
      grant.pendingTask=acknowledgedTask;
      if(issued)grant.issuedTask=undefined;
    }else if(next.pendingTaskId||next.supportDelivery)return reply.code(409).send({error:'Only learner-floor state may carry a pending task or support delivery.'});
    grant.directorState=next;
    return{accepted:true,changed:true,revision:next.revision,deliveredPrefixRevision:next.deliveredPrefixRevision};
  });
  const evidenceAckSchema=z.object({grantId:z.string().uuid(),observationId:z.string().min(1).max(160)}).strict();
  app.post('/api/tutor/evidence-ack',async(req,reply)=>{
    const parsed=evidenceAckSchema.safeParse(req.body);if(!parsed.success)return reply.code(400).send({error:'Invalid evidence acknowledgment.'});
    const grant=await authorizedBoard(req.headers.authorization,parsed.data.grantId);if(!grant)return reply.code(403).send({error:'This lesson session has ended.'});
    const cleared=grant.pendingEvidence?.id===parsed.data.observationId;
    if(cleared)grant.pendingEvidence=undefined;
    return{accepted:true,cleared};
  });
  app.post('/api/tutor/prepare-plan',async(req,reply)=>{
    const parsed=liveRequestSchema.safeParse(req.body);if(!parsed.success)return reply.code(400).send({error:'Invalid preparation context.'});
    const grant=await authorizedBoard(req.headers.authorization,parsed.data.grantId,parsed.data.target);if(!grant)return reply.code(403).send({error:'Lesson session ended.'});
    const basis=preparationBasis(parsed.data);if(grant.preparation?.basis===basis&&grant.preparation.expires>Date.now())return{ready:true};
    const controller=new AbortController(),disconnect=()=>controller.abort();req.raw.on('aborted',disconnect);reply.raw.on('close',disconnect);
    try{const plan=await prepareTeachingPlan(gateway(),parsed.data,AbortSignal.any([controller.signal,grant.controller.signal,AbortSignal.timeout(90000)]));
      grant.preparation={basis,plan,expires:Date.now()+5*60_000};return{ready:true};
    }catch{return reply.code(503).send({error:'Background preparation unavailable; live teaching remains available.'});}
    finally{req.raw.off('aborted',disconnect);reply.raw.off('close',disconnect);}
  });
  app.post('/api/tutor/stream', async (req, reply) => {
    const parsed = liveRequestSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.action === 'analyze') return reply.code(400).send({ error: 'Invalid teaching turn.' });
    const grant = await authorizedBoard(req.headers.authorization, parsed.data.grantId, parsed.data.target);
    if (!grant) return reply.code(403).send({ error: 'This lesson session has ended or belongs to another topic.' });
    if (!whiteboard) return reply.code(503).send({ error: 'Kiro’s model is not configured.' });
    const controller = new AbortController();
    const revoked = () => controller.abort();
    grant.controller.signal.addEventListener('abort', revoked, { once: true });
    const disconnected = () => { if (!reply.raw.writableEnded) controller.abort(); };
    req.raw.on('aborted', disconnected); reply.raw.on('close', disconnected);
    reply.hijack();
    const headers = Object.fromEntries(Object.entries(reply.getHeaders()).filter(([, value]) => value !== undefined));
    reply.raw.writeHead(200, { ...headers, 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    reply.raw.write(': tutoring connection open\n\n');
    const heartbeat = setInterval(() => { if (!reply.raw.destroyed) reply.raw.write(': waiting for the teacher\n\n'); }, 10000);
    try {
      const generate = deps.stream ?? streamLiveTurn;
      const preparation=grant.preparation;
      const pendingForTurn=parsed.data.director?.trigger==='continuation'?undefined:grant.pendingTask;
      const taskAdministration=pendingForTurn?pendingTaskAdministration(parsed.data.instruction):undefined;
      const respondingTo=taskAdministration?undefined:pendingForTurn;
      const checkedTask=respondingTo?checkedLiveTask(respondingTo,parsed.data.target,parsed.data.instruction):undefined;
      const taskForContext=checkedTask??(taskAdministration?pendingForTurn:undefined);
      const checked=checkedTask?.evidenceBoundary;
      const durableAttempt=checked&&checked.rubric.status==='bound-deterministic'&&checked.task
        ? attemptSchema.parse({
            version:1,id:randomUUID(),conceptId:parsed.data.target.id,sessionId:grant.id,occurredAt:new Date().toISOString(),
            provenance:{actor:'application',source:'server-checked-live-task',anchor:checkedTask.id},kind:'attempt',
            task:{itemId:checked.task.itemId,familyId:checked.task.familyId,objectives:[checked.task.objective],novelty:'familiar',noveltyBasis:'authored-task-map',rubricId:checked.rubric.id},
            support:checked.support.status==='delivered'
              ? {hints:checked.support.count,answerVisible:'unknown',feedbackAlreadyGiven:false,assistance:'prompt'}
              : {hints:'unknown',answerVisible:'unknown',feedbackAlreadyGiven:false,assistance:'unknown'},
            response:{text:parsed.data.instruction,steps:[]},
            interpretation:typeof checked.assessment==='object'
              ? {outcome:checked.assessment.outcome,basis:'deterministic-check',reason:'Exact numeric response checked against the authored answer.'}
              : {outcome:'uninterpretable',basis:'unverified',reason:'This response was not safely machine-checkable; no correctness judgment was made.'},
          })
        : undefined;
      if(durableAttempt)grant.pendingEvidence=durableAttempt;
      const evidenceToSend=durableAttempt??grant.pendingEvidence;
      parsed.data.lessonContext={...parsed.data.lessonContext,
        serverReviewedPlan:preparation&&preparation.expires>Date.now()&&preparation.basis===preparationBasis(parsed.data)?preparation.plan:undefined,
        serverPendingTask:taskForContext?{...taskForContext,status:taskAdministration==='repeat'?'awaiting-response':taskAdministration==='clarify'?'clarification-requested':'awaiting-interpretation'}:undefined,
      };
      if(respondingTo)grant.pendingTask=undefined;
      if(parsed.data.director?.trigger!=='continuation')grant.issuedTask=undefined;
      let events:ReturnType<LiveGenerator>;
      if(parsed.data.director?.trigger==='continuation'){
        const requested=parsed.data.director,current=grant.directorState;
        const stale=!current||requested.revision!==current.revision||requested.deliveredPrefixRevision!==current.deliveredPrefixRevision;
        const authoritative={...(current??requested),trigger:'continuation' as const};
        parsed.data.director=authoritative;
        const blockedBy=stale?'stale-context':grant.pendingTask?'pending-task':continuationBlockReason(authoritative);
        events=blockedBy?(async function*(){yield blockedContinuationEvent(authoritative,blockedBy);})():generate(gateway(grant.kiroState??=newKiroTurnState()),parsed.data,controller.signal);
      }else events=generate(gateway(grant.kiroState??=newKiroTurnState()),parsed.data,controller.signal);
      if(evidenceToSend)reply.raw.write(`event: evidence\ndata: ${JSON.stringify({observation:evidenceToSend})}\n\n`);
      for await (const event of events) {
        if (controller.signal.aborted || reply.raw.destroyed) break;
        const action=event.event==='action'&&event.data.action&&typeof event.data.action==='object'?event.data.action as Record<string,unknown>:undefined;
        if(action?.kind==='ask'&&typeof action.id==='string'&&action.id&&typeof action.speech==='string'&&action.speech.trim())
          grant.issuedTask={id:action.id.slice(0,120),prompt:action.speech.trim().slice(0,1600),...(action.checkIn?{checkIn:action.checkIn}:{}),issuedAt:new Date().toISOString(),evidenceBoundary:liveTaskEvidence(parsed.data.target,action.speech.trim())};
        reply.raw.write(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
        if (event.event === 'yield') break;
      }
    } catch {
      if (!controller.signal.aborted && !reply.raw.destroyed) reply.raw.write('event: failure\ndata: {"message":"Kiro could not finish this thought. Your writing is safe; try sound again."}\n\n');
    } finally {
      clearInterval(heartbeat); controller.abort(); grant.controller.signal.removeEventListener('abort', revoked);
      req.raw.off('aborted', disconnected); reply.raw.off('close', disconnected);
      if (!reply.raw.destroyed) reply.raw.end();
    }
  });
  app.post('/api/tutor/board-analysis', async (req, reply) => {
    const parsed = liveRequestSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.action !== 'analyze') return reply.code(400).send({ error: 'Invalid board reading.' });
    const grant = await authorizedBoard(req.headers.authorization, parsed.data.grantId, parsed.data.target);
    if (!grant) return reply.code(403).send({ error: 'This lesson session has ended.' });
    try {
      return await analyzeLiveBoard(gateway(), parsed.data, AbortSignal.any([grant.controller.signal, AbortSignal.timeout(30000)]));
    } catch { return reply.code(502).send({ error: 'I couldn’t read that clearly. Try saying what you wrote.' }); }
  });
  app.post('/api/tutor/reflect',async(req,reply)=>{
    const parsed=liveRequestSchema.safeParse(req.body);
    if(!parsed.success)return reply.code(400).send({error:'Invalid learning context.'});
    const grant=await authorizedBoard(req.headers.authorization,parsed.data.grantId,parsed.data.target);
    if(!grant)return reply.code(403).send({error:'This lesson session has ended.'});
    try{return await reflectLiveLearning({...gateway(),reflectionModel:config.reflectionModel},parsed.data,AbortSignal.any([grant.controller.signal,AbortSignal.timeout(20000)]));}
    catch{return reply.code(502).send({error:'The optional learning review could not finish.'});}
  });
  app.setErrorHandler((error, req, reply) => {
    const candidate =
      error instanceof Error && "statusCode" in error
        ? error.statusCode
        : undefined;
    const status =
      typeof candidate === "number" && candidate >= 400 && candidate < 500
        ? candidate
        : 500;
    reply.code(status).send({
      error:
        status === 429
          ? "Please wait a moment before trying again."
          : status === 400
            ? "Invalid request."
            : "The request could not be completed.",
    });
  });
  return app;
}

