import {
  attemptSchema, liveSnapshotSchema, liveTargetSchema, selectedLiveContext, observeLiveSignal,
  putLiveBoard, saveLiveNote, noteAnnotation, workspaceJournal, activeObservations, observe,
  putLiveReflection,
  type Workspace, type LiveTarget,
} from '@tutango/core';
import { supabase, cloudStatus } from '../lib/auth';

export function serverAttemptFrames(sessionId:string,conceptId:string){
  const decoder=new TextDecoder();let buffer='';
  const read=(bytes?:Uint8Array)=>{
    buffer+=decoder.decode(bytes,{stream:Boolean(bytes)}).replace(/\r/g,'');
    if(buffer.length>2_000_000)throw new Error('The checked-response stream is too large.');
    const attempts=[];let boundary;
    while((boundary=buffer.indexOf('\n\n'))>=0){
      const frame=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);
      const event=frame.split('\n').find(line=>line.startsWith('event:'))?.slice(6).trim();
      if(event!=='evidence')continue;
      const raw=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
      const candidate=JSON.parse(raw).observation;
      const attempt=attemptSchema.parse({...candidate,sessionId});
      if(attempt.conceptId!==conceptId||attempt.provenance.actor!=='application'||attempt.provenance.source!=='server-checked-live-task')
        throw new Error('Checked-response evidence did not match this lesson.');
      attempts.push(attempt);
    }
    return attempts;
  };
  return {push:(bytes:Uint8Array)=>read(bytes),finish:()=>read()};
}

interface Host {
  read(): Workspace;
  update(fn: (w: Workspace) => Workspace): void;
  notify(message: string): void;
  flush(): Promise<boolean>;
  exit(): void;
}
/** The embedded renderer never sees auth keys, a full workspace, or decrypted storage APIs. */
export function attachWorkspaceBoard(frame: HTMLIFrameElement, target: LiveTarget, sessionId: string, host: Host) {
  liveTargetSchema.parse(target);
  const requests = new Map<string, AbortController>();
  let closed = false;
  let frameRevision = 0;
  let previousOwnRevision = -1;
  let grant: Promise<{ id: string; token: string; expiresAt: string }> | undefined;
  let reviewTimer: ReturnType<typeof setTimeout> | undefined, reviewController: AbortController | undefined;
  let reviewPending=false, lastReviewed='';
  let preparationController:AbortController|undefined,preparedBasis='',hasAuthorizedTeaching=false,lastPreparationAt=0;
  let features:Record<string,boolean|string>={};
  const api = (path: string) => `${import.meta.env.VITE_API_BASE_URL ?? ''}${path}`;
  const post = (data: Record<string, unknown>) => { if (!closed) frame.contentWindow?.postMessage(data, location.origin); };
  let statusPromise:ReturnType<typeof cloudStatus>|undefined;
  const boardStatus=()=>statusPromise??=cloudStatus();
  const sendFlags=()=>void boardStatus().then(status=>{features=status?.kiro??{};post({type:'tutango:kiro-flags',flags:features});}).catch(()=>{});
  async function connect() {
    if (!grant) grant = (async () => {
      const status = await boardStatus();
      if (!status?.whiteboard) throw new Error('Kiro’s model connection is not configured for this app yet. Your board still works.');
      features=status.kiro??{};post({type:'tutango:kiro-flags',flags:features});
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token && !status.localTutorPreview) throw new Error('Sign in in Settings before connecting Kiro. Your board stays here.');
      const response = await fetch(api('/api/tutor/board-grants'), {
        method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ target, consent: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Kiro could not connect.');
      const result = { id: String(data.id), token: token ?? String(data.localToken), expiresAt: String(data.expiresAt) };
      if (closed) { void revoke(result); throw new DOMException('Closed', 'AbortError'); }
      return result;
    })().catch(error => { grant = undefined; throw error; });
    const result = await grant;
    if (Date.parse(result.expiresAt) <= Date.now() + 3000) { grant = undefined; return connect(); }
    return result;
  }
  async function revoke(value: { id: string; token: string }) {
    await fetch(api(`/api/tutor/board-grants/${value.id}`), { method: 'DELETE', keepalive: true, headers: { Authorization: `Bearer ${value.token}` } }).catch(() => {});
  }
  async function prepareBackground(){
    if(closed||!hasAuthorizedTeaching||requests.size||preparationController||Date.now()-lastPreparationAt<60000)return;
    const context=selectedLiveContext(host.read(),target);if(features.presentation)context.profile.presentation=host.read().profile.presentation;
    const basis=JSON.stringify(context);if(preparedBasis===basis)return;lastPreparationAt=Date.now();
    const controller=preparationController=new AbortController();let retryWithCurrentContext=false;
    try{const active=await connect();controller.signal.throwIfAborted();
      const response=await fetch(api('/api/tutor/prepare-plan'),{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${active.token}`},signal:controller.signal,
        body:JSON.stringify({grantId:active.id,target,learnerContext:context,action:'explain',instruction:'Prepare the current lesson strategy privately; actual work and questions take priority.',board:{objects:[],snapshot:''}})});
      if(response.ok&&!controller.signal.aborted){
        const current=selectedLiveContext(host.read(),target);if(features.presentation)current.profile.presentation=host.read().profile.presentation;
        if(JSON.stringify(current)===basis)preparedBasis=basis;
        else{lastPreparationAt=0;retryWithCurrentContext=true;}
      }
    }catch{/* Background failure never blocks a student turn. */}finally{
      const retryAfterInterruption=controller.signal.aborted&&!closed;
      if(preparationController===controller)preparationController=undefined;
      if((retryWithCurrentContext||retryAfterInterruption)&&!closed)setTimeout(()=>void prepareBackground(),0);
    }
  }
  function queueReview() {
    if(closed||!reviewPending)return;
    clearTimeout(reviewTimer);
    reviewTimer=setTimeout(()=>void review(),1800);
  }
  async function review() {
    if(closed||!reviewPending||reviewController||features.contextScope==='minimal')return;
    const context=selectedLiveContext(host.read(),target);
    const fingerprint=context.observations.map(o=>o.id).join('|');
    if(fingerprint===lastReviewed)return;
    const controller=reviewController=new AbortController();
    try{
      const active=await connect();controller.signal.throwIfAborted();if(features.contextScope==='minimal')return;
      const response=await fetch(api('/api/tutor/reflect'),{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${active.token}`},signal:controller.signal,
        body:JSON.stringify({grantId:active.id,target,learnerContext:context,action:'explain',instruction:'Review only the cited learner records for next-turn teaching.',board:{objects:[],snapshot:''}})});
      if(!response.ok)return;
      const result=await response.json();controller.signal.throwIfAborted();
      if(closed)return;
      host.update(w=>putLiveReflection(w,target,result.proposal,String(result.model)));
      lastReviewed=fingerprint;reviewPending=false;
      console.info('[Tutango learning review]',{status:'tentative',claims:result.proposal.claims.length});
    }catch{/* An optional interpretation must never delay, interrupt or invalidate live teaching. */}
    finally{if(reviewController===controller)reviewController=undefined;}
  }
  async function local(path: string, method: string, body: Record<string, unknown>) {
    const workspace = host.read();
    if (path === 'state' && method === 'GET') { const record = workspace.liveBoards?.[target.id]; frameRevision = record?.revision ?? 0; return { revision: frameRevision, state: record?.state ?? null }; }
    if (path === 'state' && method === 'PUT') {
      let revision = 0;
      host.update(w => { const next = putLiveBoard(w, target, body.state, Number(body.revision)); revision = next.liveBoards![target.id].revision; return next; });
      previousOwnRevision = frameRevision; frameRevision = revision;
      if (!await host.flush()) throw new Error('Your latest board is still in memory. Export the vault before closing.');
      return { revision };
    }
    if (path === 'signal' && method === 'POST') {
      const signal = body.signal as { id: string; kind: string; text: string; confirmed?: boolean; recognition?: unknown };
      if (!signal || typeof signal.id !== 'string' || typeof signal.text !== 'string') throw new Error('Invalid learning observation.');
      host.update(w => observeLiveSignal(w, target, sessionId, signal));
      reviewPending=true;
      return { saved: true };
    }
    if (path === 'notes' && method === 'GET') return { annotations: workspace.notes.filter(n => n.liveTarget?.id === target.id).map(noteAnnotation) };
    if (path === 'notes' && method === 'POST') {
      let annotation: unknown;
      host.update(w => { const result = saveLiveNote(w, target, sessionId, body); annotation = result.annotation; return result.workspace; });
      host.notify('Saved to your notebook, with a link to this board.');
      return { annotation };
    }
    if (path === 'memory' && method === 'GET') {
      const observations = activeObservations(workspaceJournal(workspace), new Date()).filter(o => o.conceptId === target.id || (o.conceptId === 'global' && o.kind === 'preference'));
      return { insights: [], observations: observations.flatMap(o => 'text' in o
        ? [{id:o.id,text:o.text}]
        : o.kind==='preference'
          ? [{id:o.id,text:o.setting==='interest' ? `Example preference: use ${o.value} when it helps.` : o.setting==='avoidance' ? `Example boundary: avoid ${o.value}.` : o.setting==='pace' ? `Preferred pace: ${o.value}.` : `Preferred explanation detail: ${o.value}.`}]
        : o.kind==='attempt'
          ? [{id:o.id,text:o.interpretation.basis==='deterministic-check' ? `Checked practice response: ${o.interpretation.outcome}. Support or answer exposure may be unknown.` : 'Practice response recorded without a correctness judgment. Support or answer exposure may be unknown.'}]
          : []) };
    }
    if (path.startsWith('memory/') && method === 'PATCH') {
      const targetId = decodeURIComponent(path.slice('memory/'.length));
      const observation=workspaceJournal(workspace).observations.find(o => o.id === targetId && (o.conceptId === target.id || (o.conceptId === 'global' && o.kind === 'preference')));
      if (!observation) throw new Error('This learning observation was not found.');
      host.update(w => observe(w, [{ version: 1, id: crypto.randomUUID(), conceptId: observation.conceptId, sessionId, occurredAt: new Date().toISOString(), provenance: { actor: 'student', source: 'live-whiteboard' }, kind: 'retraction', targetId, reason: 'Student removed this observation from active use.' }]));
      return { removed: true };
    }
    throw new Error('This board operation is not supported.');
  }
  async function receive(event: MessageEvent) {
    if (closed || event.origin !== location.origin || event.source !== frame.contentWindow) return;
    const message = event.data ?? {};
    if(message.type==='tutango:whiteboard-ready'){sendFlags();return;}
    if (message.type === 'tutango:whiteboard-exit') { host.exit(); return; }
    if (message.type === 'tutango:whiteboard-draft') {
      try {
        const parsed = liveSnapshotSchema.parse(message.state);
        // Drafts stay inside the vault. A pending save may already have advanced its revision.
        host.update(w => {
          if (Number(message.revision) !== frameRevision && Number(message.revision) !== previousOwnRevision) throw new Error('The board draft is from another saved version.');
          return putLiveBoard(w, target, parsed, frameRevision, true);
        });
      } catch { host.notify('This board draft could not be saved. Keep the lesson open.'); }
      return;
    }
    if (message.type === 'tutango:tutor-metrics' || message.type === 'tutango:voice-metrics') {
      console.info('[Tutango delivery]', {sayEvents:Number(message.metric?.sayEvents)||0,newTermsIntroduced:Number(message.metric?.newTermsIntroduced)||0});
      if(message.type==='tutango:tutor-metrics'&&!['interrupted','silence-offer'].includes(message.metric?.reason)){
        const turnId=String(message.metric?.turnId??'').slice(0,160);
        if(turnId && !workspaceJournal(host.read()).observations.some(o=>o.id===turnId))host.update(w=>observe(w,[{version:1,id:turnId,conceptId:target.id,sessionId,occurredAt:new Date().toISOString(),provenance:{actor:'application',source:'live-whiteboard-delivery'},kind:'teaching',representation:'visual',contentId:turnId,delivered:true}]));
        queueReview();
      }
      return;
    }
    if (message.type === 'tutango:host-cancel') { requests.get(message.id)?.abort(); return; }
    if (message.type !== 'tutango:host-request' || typeof message.id !== 'string' || typeof message.url !== 'string') return;
    const id = message.id, controller = new AbortController(); requests.set(id, controller);
    try {
      const url = new URL(message.url, location.origin);
      if (url.origin !== location.origin || !url.pathname.startsWith('/api/v1/whiteboard/')) throw new Error('Unsupported board endpoint.');
      const path = url.pathname.slice('/api/v1/whiteboard/'.length), method = message.method;
      const body = message.body ? JSON.parse(message.body) as Record<string, unknown> : {};
      if (!['GET', 'POST', 'PUT', 'PATCH'].includes(method)) throw new Error('Unsupported board operation.');
      if(path==='director'){
        if(method!=='POST')throw new Error('Unsupported director update.');
        const active=await connect();controller.signal.throwIfAborted();
        const response=await fetch(api('/api/tutor/director-state'),{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${active.token}`},signal:controller.signal,
          body:JSON.stringify({...body,grantId:active.id})});
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.error??'Session delivery state was not acknowledged.');
        post({type:'tutango:host-response',id,status:200,data});
      }else if (path === 'ai/stream' || path === 'ai') {
        if(preparationController){preparationController.abort();lastPreparationAt=0;}
        clearTimeout(reviewTimer);reviewController?.abort();
        if (method !== 'POST') throw new Error('Unsupported teaching request.');
        const active = await connect(); controller.signal.throwIfAborted();
        const selected:ReturnType<typeof selectedLiveContext>=features.contextScope==='minimal'?{profile:{grade:target.grade,language:host.read().profile.language},observations:[],notes:[],prerequisites:[]}:selectedLiveContext(host.read(), target);
        if(features.presentation)selected.profile.presentation=host.read().profile.presentation;
        const liveRequest: Record<string, unknown> = { ...body, target, grantId: active.id, learnerContext: selected };
        if(features.lessonPlan){const plan=host.read().liveBoards?.[target.id]?.state.lessonPlan;if(plan)liveRequest.lessonPlan=plan;}else delete liveRequest.lessonPlan;
        // The old browser brief is deliberately ignored; the server derives a fresh one from selected records.
        delete liveRequest.personalization; delete liveRequest.sessionContext; delete liveRequest.pedagogy; delete liveRequest.expectedResponse;
        const response = await fetch(api(body.action === 'analyze' ? '/api/tutor/board-analysis' : '/api/tutor/stream'), {
          method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${active.token}` }, body: JSON.stringify(liveRequest), signal: controller.signal,
        });
        if (!response.ok || body.action === 'analyze') { post({ type: 'tutango:host-response', id, status: response.status, data: await response.json() }); return; }
        hasAuthorizedTeaching=true;
        if (!response.body) throw new Error('Kiro’s connection has no teaching stream.');
        post({ type: 'tutango:host-response', id, status: 200, stream: true });
        const reader = response.body.getReader(), evidence=serverAttemptFrames(sessionId,target.id);
        const persistAttempts=async(attempts:ReturnType<typeof evidence.push>)=>{
          if(!attempts.length)return;
          host.update(w=>observe(w,attempts));reviewPending=true;
          if(!await host.flush()){host.notify('Your checked response is still in memory. Export your workspace before closing.');return;}
          await Promise.all(attempts.map(async attempt=>{
            await fetch(api('/api/tutor/evidence-ack'),{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${active.token}`},
              body:JSON.stringify({grantId:active.id,observationId:attempt.id})}).catch(()=>undefined);
          }));
        };
        try {
          while (!closed && !controller.signal.aborted) {
            const result = await reader.read(); if (result.done) break;
            await persistAttempts(evidence.push(result.value));
            post({ type: 'tutango:host-chunk', id, bytes: result.value });
          }
          await persistAttempts(evidence.finish());
        } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
        post({ type: 'tutango:host-end', id });
      } else {
        const data = await local(path, method, body);
        post({ type: 'tutango:host-response', id, status: 200, data });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const description = error instanceof Error ? error.message : 'This board action could not finish.';
        post({ type: 'tutango:host-response', id, status: /another saved version/i.test(description) ? 409 : 503, data: { error: description, message: description } });
        post({ type: 'tutango:host-end', id, error: description });
      }
    } finally { requests.delete(id);if(!closed&&!requests.size)setTimeout(()=>void prepareBackground(),0); }
  }
  window.addEventListener('message', receive);
  return () => {
    closed = true; window.removeEventListener('message', receive);
    preparationController?.abort();
    clearTimeout(reviewTimer);reviewController?.abort();
    for (const request of requests.values()) request.abort(); requests.clear();
    void grant?.then(revoke).catch(() => {});
  };
}

