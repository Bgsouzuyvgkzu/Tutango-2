import { describe, expect, it } from 'vitest';
import { createWorkspace } from '../learning';
import { parseWorkspace } from '../validation';
import { createVault, encryptRecord, decryptRecord } from '../vault';
import { mergeWorkspaces } from '../cloud/merge';
import { observe, workspaceJournal } from '../personalization/workspace';
import { activeObservations } from '../personalization/journal';
import type { Observation } from '../personalization/contracts';
import { lessonTarget, topicTarget, selectedLiveContext, buildLiveBrief, observeLiveSignal, liveSnapshotSchema } from './live-context';
import { putLiveBoard, saveLiveNote } from './live-store';

const now = new Date('2026-10-04T12:00:00Z');
const target = lessonTarget('quadratic-roots', 10);
const state = { version: 1 as const, scene: [{ id: 'visible-equation', author: 'ai' as const, label: 'x² − 5x + 6 = 0', bbox: {x:20,y:20,w:400,h:80}, strokes: [{points:[{x:20,y:30},{x:40,y:30}]}] }], height: 1500,
  conversation: [{speaker:'tutor' as const, text:"Each factor gives us one way for the product to vanish.", at:now.toISOString()}],
  checkpoint: { heard: 'Each factor', cancelled: true }, knownTerms: ['factor'] };
function event(id: string, kind: 'reflection'|'preference', text: string, conceptId = target.id): Observation {
  const base = {version:1 as const,id,conceptId,sessionId:'test-session',occurredAt:now.toISOString(),provenance:{actor:'student' as const,source:'settings'}};
  return kind === 'reflection' ? {...base,kind,text} : {...base,kind,setting:'pace',value:text};
}
describe('main workspace to live tutor', () => {
  it('reuses the existing concept identity when a learner types its reviewed title', () => {
    expect(topicTarget('Mathematics', ' quadratic equations ', 10)).toEqual(target);
    expect(topicTarget('Physics', 'Current', 12).checkedConcept).toBeUndefined();
    expect(topicTarget('Physics', 'Current', 6).id).not.toBe(topicTarget('Physics','Current',12).id);
  });
  it('includes only the current topic, its prerequisites and shared learner preferences', () => {
    let w = createWorkspace();
    w = observe(w,[event('pace','preference','gentle','global'), event('prior','reflection','I divide both sides.','linear-equations'), event('unrelated','reflection','Private unrelated history.','equivalent-fractions')]);
    const context = selectedLiveContext(w,target);
    expect(context.observations.map(o => o.id)).toEqual(['prior','pace']);
    expect(context.prerequisites.map(p=>p.id)).toEqual(['linear-equations']);
    expect(buildLiveBrief(target,context,'Show one idea.','session',now).preferredPace).toBe('gentle');
  });
  it('bridges decimals to the learner’s existing fraction history', () => {
    const decimal = topicTarget('Mathematics','Decimals',6);
    const w = observe(createWorkspace(),[event('fractions','reflection','Three quarters stayed the same amount.','equivalent-fractions')]);
    expect(selectedLiveContext(w,decimal).observations.map(o=>o.id)).toEqual(['fractions']);
  });
  it('adapts to idk without turning a short response into a mastery label', () => {
    const brief = buildLiveBrief(target,selectedLiveContext(createWorkspace(),target),'idk','session',now);
    expect(brief.preferredPace).toBe('gentle'); expect(brief.preferredStepSize).toBe('small');
    expect(brief.dossier.dimensions.procedure.state).toBe('unobserved');
    const numeric = buildLiveBrief(target,selectedLiveContext(createWorkspace(),target),'4','session',now);
    expect(numeric.quietWhenConfused.status).toBe('unknown');
  });
  it('uses explicit quiet-pattern and helpful-analogy reports, including global reports', () => {
    const w = observe(createWorkspace(),[event('quiet','reflection','I go quiet when I am confused.','global'),event('analogy','reflection','The balance example helped me.','global')]);
    const brief = buildLiveBrief(target,selectedLiveContext(w,target),'Continue.','session',now);
    expect(brief.quietWhenConfused.status).toBe('student-reported');
    expect(brief.workingAnalogies[0].evidenceId).toBe('analogy');
  });
  it('does not learn a quiet-pattern or diagnose an error from unconfirmed speech recognition', () => {
    const w = observeLiveSignal(createWorkspace(),target,'session',{id:'misheard',kind:'utterance',text:'I go quiet when confused.',recognition:{source:'browser'}},now);
    const brief = buildLiveBrief(target,selectedLiveContext(w,target),'Continue.','session',now);
    expect(brief.quietWhenConfused.status).toBe('unknown');
    expect(brief.dossier.misconceptions).toEqual([]);
    expect(workspaceJournal(w).observations[0].kind).toBe('reflection');
  });
  it('records explicit confirmed pace requests once and honors retractions', () => {
    const signal = {id:'slow',kind:'utterance',text:'Please go slower.',confirmed:true,recognition:{source:'local'}};
    let w = observeLiveSignal(createWorkspace(),target,'session',signal,now);
    w = observeLiveSignal(w,target,'session',signal,now);
    expect(workspaceJournal(w).observations).toHaveLength(1);
    expect(buildLiveBrief(target,selectedLiveContext(w,target),'Continue.','s',now).preferredPace).toBe('gentle');
    w = observe(w,[{version:1,id:'retract',conceptId:target.id,sessionId:'s',occurredAt:now.toISOString(),provenance:{actor:'student',source:'test'},kind:'retraction',targetId:'slow',reason:'I changed my mind.'}]);
    expect(activeObservations(workspaceJournal(w),now)).toEqual([]);
  });
  it('keeps example preferences local unless the learner explicitly chooses every subject', () => {
    let w = observeLiveSignal(createWorkspace(),target,'session',{id:'local-cricket',kind:'preference',text:'Please use cricket examples.',confirmed:true},now);
    w = observeLiveSignal(w,target,'session',{id:'local-future',kind:'preference',text:'From now on, use football examples.',confirmed:true},now);
    w = observeLiveSignal(w,target,'session',{id:'global-music',kind:'preference',text:'From now on, use music examples in every subject.',confirmed:true},now);
    const observations = workspaceJournal(w).observations;
    expect(observations.find(o=>o.id==='local-cricket')?.conceptId).toBe(target.id);
    expect(observations.find(o=>o.id==='local-future')?.conceptId).toBe(target.id);
    expect(observations.find(o=>o.id==='global-music')?.conceptId).toBe('global');
    const other = topicTarget('History','The Mughal empire',8);
    const otherBrief = buildLiveBrief(other,selectedLiveContext(w,other),'Explain the main idea.','session',now);
    expect(otherBrief.exampleContext.interests.map(item=>item.value)).toEqual(['music']);
    const currentBrief = buildLiveBrief(target,selectedLiveContext(w,target),'Explain the main idea.','session',now);
    expect(currentBrief.exampleContext.interests.map(item=>item.value)).toEqual(['music','cricket','football']);
  });
  it('allows a current pace request to override an older preference for this turn', () => {
    const w = observe(createWorkspace(),[event('brisk','preference','brisk','global')]);
    const brief = buildLiveBrief(target,selectedLiveContext(w,target),'Please slow down.','session',now);
    expect(brief.preferredPace).toBe('gentle'); expect(brief.voiceSpeed).toBe(.86);
  });
  it('adapts Hindi requests and explicit learner reports without turning recognition into ability', () => {
    let w = createWorkspace(); w.profile.language = 'hi'; w.profile.grade = 12;
    w = observeLiveSignal(w,target,'session',{id:'hi-pace',kind:'utterance',text:'थोड़ा धीरे समझाओ।',confirmed:true,recognition:{source:'local'}},now);
    w = observe(w,[event('hi-quiet','reflection','जब मुझे समझ नहीं आता तो मैं चुप हो जाता हूँ।','global'),event('hi-analogy','reflection','रोटी वाले उदाहरण से मुझे समझने में मदद मिली।','global')]);
    const brief = buildLiveBrief(target,selectedLiveContext(w,target),'मुझे नहीं पता।','session',now);
    expect(brief.preferredPace).toBe('gentle'); expect(brief.preferredStepSize).toBe('small');
    expect(brief.quietWhenConfused.status).toBe('student-reported');
    expect(brief.workingAnalogies[0].evidenceId).toBe('hi-analogy');
    expect(brief.learnerGrade).toBe(12); expect(brief.grade).toBe(10);
    expect(brief.dossier.dimensions.procedure.state).toBe('unobserved');
    const uncertain = observeLiveSignal(createWorkspace(),target,'session',{id:'hi-misheard',kind:'utterance',text:'धीरे बोलो।',recognition:{source:'browser'}},now);
    expect(workspaceJournal(uncertain).observations[0].kind).toBe('reflection');
  });
});
describe('board and notebook in the encrypted workspace', () => {
  it('round-trips semantic geometry, heard context and checkpoints through the actual vault', async () => {
    const w = putLiveBoard(createWorkspace(),target,state,0,false,now);
    const {key} = await createVault('synthetic test vault passphrase');
    const encrypted = await encryptRecord(key,w);
    expect(JSON.stringify(encrypted)).not.toContain('Each factor');
    const reopened = parseWorkspace(await decryptRecord(key,encrypted));
    expect(reopened.liveBoards![target.id].state).toEqual(state);
  });
  it('advances saved revisions but allows a current draft without pretending it was saved', () => {
    const w = putLiveBoard(createWorkspace(),target,state,0,false,now);
    const draft = putLiveBoard(w,target,{...state,height:1600},1,true,now);
    expect(draft.liveBoards![target.id].revision).toBe(1);
    expect(()=>putLiveBoard(draft,target,state,0,false,now)).toThrow(/Another saved version/);
  });
  it('rejects malformed and duplicate objects before changing a saved board', () => {
    expect(()=>liveSnapshotSchema.parse({...state,scene:[...state.scene,...state.scene]})).toThrow(/Duplicate/);
    expect(()=>liveSnapshotSchema.parse({...state,height:Infinity})).toThrow();
    expect(()=>liveSnapshotSchema.parse({...state,scene:[{...state.scene[0],bbox:{x:NaN,y:0,w:1,h:1}}]})).toThrow();
  });
  it('keeps simultaneous board versions as a reviewable cloud conflict', () => {
    const base=putLiveBoard(createWorkspace(),target,state,0,false,now);
    const local=putLiveBoard(base,target,{...state,height:1600},1,false,now);
    const remote=putLiveBoard(base,target,{...state,height:1700},1,false,now);
    const result=mergeWorkspaces(base,local,remote);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].path).toBe('liveBoards/'+encodeURIComponent(target.id));
    expect(result.workspace.liveBoards![target.id].state.height).toBe(1600);
  });
  it('saves a circle as a notebook note linked to its board without inflating ability', () => {
    const custom=topicTarget('Physics','Current and resistance',10);
    const result=saveLiveNote(createWorkspace(),custom,'s',{targetId:'ohm-symbol',strokeId:'circle',text:'3 Ω',note:'Meaning of this unit',category:'important'},now);
    expect(result.workspace.notes[0].liveTarget).toEqual(custom);
    expect(result.workspace.notes[0].pinned).toBe(true);
    expect(parseWorkspace(result.workspace)).toEqual(result.workspace);
    expect(workspaceJournal(result.workspace).observations[0].kind).toBe('annotation');
    expect(selectedLiveContext(result.workspace,custom).notes[0].text).toContain('3 Ω');
  });
  it('deduplicates a mark without collisions between long topic and object IDs', () => {
    const custom=topicTarget('Physics','a'.repeat(290),10);
    const mark={targetId:'x'.repeat(160),strokeId:'y'.repeat(160),text:'A mark',category:'review'};
    const one=saveLiveNote(createWorkspace(),custom,'s',mark,now);
    const duplicate=saveLiveNote(one.workspace,custom,'s',mark,now);
    expect(duplicate.workspace.notes).toHaveLength(1);
    const other=saveLiveNote(duplicate.workspace,custom,'s',{...mark,targetId:mark.targetId+'2'},now);
    expect(other.workspace.notes).toHaveLength(2);
    expect(other.workspace.notes[0].id).not.toBe(other.workspace.notes[1].id);
  });
});
