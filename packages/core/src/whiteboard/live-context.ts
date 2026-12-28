import {lessonPlanSchema} from './kiro-plan';
import { z } from 'zod';
import { getLesson, lessons } from '../content';
import { conceptIdSchema, type ConceptId, type Workspace } from '../types';
import { activeObservations } from '../personalization/journal';
import { buildDossier } from '../personalization/dossier';
import { chooseTeaching } from '../personalization/policy';
import { observationSchema, proposalSchema, type Journal, type Observation } from '../personalization/contracts';
import { workspaceJournal, observe } from '../personalization/workspace';
import { usableLiveProposal } from './live-reflection';
import { admitProposal } from '../personalization/proposals';

export const liveTargetSchema = z.object({
  id: z.string().trim().min(1).max(160), subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(1).max(300), grade: z.number().int().min(6).max(12),
  checkedConcept: conceptIdSchema.optional(),
}).strict();
export type LiveTarget = z.infer<typeof liveTargetSchema>;
export function lessonTarget(id: ConceptId, grade: number): LiveTarget {
  const lesson = getLesson(id);
  return { id, subject: lesson.subject, topic: lesson.title, grade, checkedConcept: id };
}
export function topicTarget(subject: string, topic: string, grade: number): LiveTarget {
  const normalized = (s: string) => s.trim().toLowerCase().normalize('NFKC');
  const reviewed = lessons.find(l => normalized(l.title) === normalized(topic) && normalized(l.subject) === normalized(subject));
  if (reviewed) return lessonTarget(reviewed.id, grade);
  const text = `${grade}|${subject.trim().toLowerCase()}|${topic.trim().toLowerCase()}`.normalize('NFKC');
  let hash = 2166136261;
  for (const c of text) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return liveTargetSchema.parse({ id: `topic-${(hash >>> 0).toString(16)}-${text.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 110)}`, subject, topic, grade });
}
// Snapshots contain the renderer's semantic objects and strokes, not HTML or an image.
export const liveSnapshotSchema = z.object({
  version: z.literal(1), lessonPlan:lessonPlanSchema.optional(), scene: z.array(z.object({
    id: z.string().max(180), author: z.enum(['ai', 'user']),
    bbox: z.object({ x: z.number().finite(), y: z.number().finite(), w: z.number().finite(), h: z.number().finite() }).passthrough(),
    strokes: z.array(z.object({ points: z.array(z.object({ x: z.number().finite(), y: z.number().finite() }).passthrough()).max(40000) }).passthrough()).max(6000),
  }).passthrough()).max(600), height: z.number().finite().min(1).max(16000),
  conversation: z.array(z.object({ speaker: z.enum(['student', 'tutor']), text: z.string().max(6000), at: z.string().datetime() }).passthrough()).max(180).optional(),
}).passthrough().superRefine((state, ctx) => {
  if (JSON.stringify(state).length > 2_500_000) ctx.addIssue({ code: 'custom', message: 'This board is too large to save in one snapshot.' });
  if (new Set(state.scene.map(o => o.id)).size !== state.scene.length) ctx.addIssue({ code: 'custom', message: 'Duplicate board object IDs.' });
});
export type LiveSnapshot = z.infer<typeof liveSnapshotSchema>;
export const liveBoardRecordSchema = z.object({
  target: liveTargetSchema, revision: z.number().int().nonnegative(), state: liveSnapshotSchema,
  updatedAt: z.string().datetime(),
}).strict().superRefine((record,ctx)=>{if(record.state.lessonPlan&&record.state.lessonPlan.topicId!==record.target.id)ctx.addIssue({code:'custom',message:'Lesson plan belongs to another topic'});});
export type LiveBoardRecord = z.infer<typeof liveBoardRecordSchema>;
export const liveContextSchema = z.object({
  profile: z.object({ grade: z.number().int().min(6).max(12), language: z.enum(['en', 'hi']), presentation:z.enum(['calm','playful']).optional() }).strict(),
  observations: z.array(observationSchema).max(150),
  notes: z.array(z.object({ id: z.string().max(180), text: z.string().max(1200) }).strict()).max(6),
  prerequisites: z.array(z.object({ id: z.string().max(160), label: z.string().max(160) }).strict()).max(3),
  tentativeProposal: proposalSchema.optional(),
}).strict();
export type LiveContext = z.infer<typeof liveContextSchema>;
const priorConcepts: Partial<Record<ConceptId, ConceptId[]>> = { 'quadratic-roots': ['linear-equations'], 'linear-equations': [], 'equivalent-fractions': [] };
function prerequisiteTargets(target: LiveTarget) {
  if (target.checkedConcept) return (priorConcepts[target.checkedConcept] ?? []).map(id => ({ id, label: getLesson(id).title }));
  if (/decimal|percent|ratio/i.test(target.topic) && /math/i.test(target.subject)) return [{ id: 'equivalent-fractions', label: 'Equal-sized parts and equivalent fractions' }];
  return [];
}
/** Only relevant plaintext leaves an unlocked vault. No full workspace or hidden answer key. */
export function selectedLiveContext(workspace: Workspace, target: LiveTarget, now = new Date()): LiveContext {
  const prerequisites = prerequisiteTargets(target);
  const relevant = new Set([target.id, ...prerequisites.map(p => p.id)]);
  const active = activeObservations(workspaceJournal(workspace), now);
  const preferences = active.filter(o => o.kind === 'preference' && (o.conceptId === 'global' || relevant.has(o.conceptId))).slice(-12);
  const observations = [...active.filter(o => (relevant.has(o.conceptId) || (o.conceptId === 'global' && o.kind === 'reflection')) && o.kind !== 'preference').slice(-130), ...preferences];
  return liveContextSchema.parse({
    profile: { grade: workspace.profile.grade, language: workspace.profile.language }, observations, prerequisites, tentativeProposal:usableLiveProposal(workspace,target,now),
    notes: workspace.notes.filter(n => n.liveTarget?.id === target.id || (target.checkedConcept && n.conceptId === target.checkedConcept)).slice(0, 6).map(n => ({ id: n.id, text: n.body.slice(0, 1200) })),
  });
}
function paceRequest(text: string): 'gentle' | 'brisk' | null {
  text = text.normalize('NFC');
  if (/(?:थोड़ा\s+)?धीरे\s*(?:बोलो|बोलिए|समझाओ|समझाइए|चलो)|(?:रफ़्तार|रफ्तार|गति)\s*कम\s*(?:करो|कीजिए)/u.test(text)) return 'gentle';
  if (/(?:थोड़ा\s+)?तेज़\s*(?:बोलो|बोलिए|समझाओ|समझाइए|चलो)|(?:थोड़ा\s+)?तेज\s*(?:बोलो|बोलिए|समझाओ|समझाइए|चलो)/u.test(text)) return 'brisk';
  if (/^(?:please )?(?:slower|slow down)(?: please)?[.!]?$/i.test(text.trim()) || /\b(?:speak|go|explain|talk) (?:a little |more )?slow(?:er|ly)\b/i.test(text)) return 'gentle';
  if (/^(?:please )?faster(?: please)?[.!]?$/i.test(text.trim()) || /\b(?:speak|go|explain|talk) (?:a little |more )?(?:faster|quickly)\b/i.test(text)) return 'brisk';
  return null;
}
function smallerSteps(text: string) {
  return /\b(?:smaller steps|one step at a time|break (?:it|this) down)\b/i.test(text) || /(?:छोटे[- ]छोटे\s*(?:कदम|हिस्से)|एक\s*कदम\s*(?:एक\s*बार|में)|एक[- ]एक\s*(?:कदम|चरण))/u.test(text.normalize('NFC'));
}
function explicitExamplePreference(text: string): { setting: 'interest' | 'avoidance'; value: string; scope: 'topic' | 'global' } | null {
  let clean = text.normalize('NFC').trim();
  let scope: 'topic' | 'global' = 'topic';
  const englishGlobal = clean.match(/^(?:from now on,?\s+)?(.+?)\s+(?:in|for)\s+(?:every|all)\s+(?:subject|topic)s?[.!]?$/i);
  const hindiGlobal = clean.match(/^(?:अब\s+से\s+)?हर\s+(?:विषय|टॉपिक)\s+में\s+(.+?)[।.!]?$/u);
  if (englishGlobal?.[1] || hindiGlobal?.[1]) {
    clean = (englishGlobal?.[1] ?? hindiGlobal?.[1])!.trim();
    scope = 'global';
  } else {
    // A future-facing request without an explicit cross-subject scope stays local.
    clean = clean.match(/^from now on,?\s+(.+)$/i)?.[1]?.trim()
      ?? clean.match(/^अब\s+से\s+(.+)$/u)?.[1]?.trim()
      ?? clean;
  }
  const patterns: { setting: 'interest' | 'avoidance'; expression: RegExp }[] = [
    { setting: 'avoidance', expression: /^(?:please\s+)?(?:don't|do not)\s+use\s+(?:examples?|analogies?)\s+(?:about|from|with)\s+(.{1,120}?)[.!]?$/i },
    { setting: 'avoidance', expression: /^(?:please\s+)?(?:don't|do not|avoid)\s+(?:using\s+)?(.{1,120}?)\s+(?:examples?|analogies?)[.!]?$/i },
    { setting: 'interest', expression: /^(?:please\s+)?use\s+(?:examples?|analogies?)\s+(?:about|from|with)\s+(.{1,120}?)[.!]?$/i },
    { setting: 'interest', expression: /^(?:please\s+)?use\s+(.{1,120}?)\s+(?:examples?|analogies?)[.!]?$/i },
    { setting: 'avoidance', expression: /^(.{1,120}?)\s+(?:के|वाले)\s+(?:उदाहरण|मिसालें?)\s+(?:इस्तेमाल|उपयोग)\s+मत\s+(?:करो|कीजिए)[।.!]?$/u },
    { setting: 'interest', expression: /^(.{1,120}?)\s+(?:के|वाले)\s+(?:उदाहरण|मिसालें?)\s+(?:इस्तेमाल|उपयोग)\s+(?:करो|कीजिए)[।.!]?$/u },
  ];
  for (const { setting, expression } of patterns) {
    const value = clean.match(expression)?.[1]?.trim().replace(/[।.!]+$/u, '');
    if (value) return { setting, value, scope };
  }
  return null;
}
/** Rebuilt each turn. The client cannot submit a ready-made ability label or brief. */
export function buildLiveBrief(target: LiveTarget, context: LiveContext, instruction: string, sessionId: string, now = new Date()) {
  const journal: Journal = { version: 1, observations: context.observations };
  const hints=context.tentativeProposal?.claims.filter(c=>{try{admitProposal({...context.tentativeProposal,claims:[c]},journal,target.id,now);return true;}catch{return false;}})??[];
  const dossier = buildDossier(journal, target.id, now);
  const global = activeObservations(journal, now).filter((o): o is Extract<Observation, {kind:'preference'}> => o.kind === 'preference' && o.conceptId === 'global' && o.provenance.actor === 'student');
  const pace = dossier.preferences.find(p => p.setting === 'pace')?.value ?? global.filter(o => o.kind === 'preference' && o.setting === 'pace').at(-1)?.value;
  const detail = dossier.preferences.find(p => p.setting === 'detail')?.value ?? global.filter(o => o.kind === 'preference' && o.setting === 'detail').at(-1)?.value;
  const verifiedReports = activeObservations(journal, now).filter(o => o.provenance.source !== 'unconfirmed-speech-recognition');
  const quiet = verifiedReports.filter(o => o.kind === 'reflection' && o.provenance.actor === 'student' && (
    /\b(?:i go quiet|i stop talking|i stay silent)\b.*\b(?:confused|stuck|don.t understand)\b/i.test(o.text) ||
    /(?:समझ\s*नहीं\s*(?:आता|आती|आए)|उलझ(?:ता|ती)|अटक)/u.test(o.text) && /मैं\s*चुप\s*(?:हो\s*जाता|हो\s*जाती|रहता|रहती)/u.test(o.text)
  )).at(-1);
  const analogies = verifiedReports.filter(o => o.kind === 'reflection' && o.provenance.actor === 'student' && (
    /\b(?:analogy|example|picture|diagram)\b.*\b(?:helped|helps|made it clear|clicked)\b/i.test(o.text) ||
    /(?:उदाहरण|तस्वीर|चित्र)/u.test(o.text) && /(?:मदद\s*(?:मिली|की)|समझ\s*आया|समझने\s*में\s*मदद)/u.test(o.text)
  )).slice(-3).map(o => ({ evidenceId: o.id, studentWords: o.kind === 'reflection' ? o.text : '' }));
  const examplePreferences = new Map<string, { kind: 'interest' | 'avoidance'; value: string; evidenceId: string; scope: 'global' | 'topic' }>();
  const exampleRecords = activeObservations(journal, now).filter((o): o is Extract<Observation, {kind:'preference'}> => o.kind === 'preference' && o.provenance.actor === 'student' && ['interest', 'avoidance'].includes(o.setting) && (o.conceptId === 'global' || o.conceptId === target.id));
  const scopedExamples = [...exampleRecords.filter(o => o.conceptId === 'global'), ...exampleRecords.filter(o => o.conceptId === target.id)];
  // An interest can personalize an explanation, but it cannot silently cancel an active avoidance.
  // The student can change that boundary through the existing explicit retraction path.
  for (const o of scopedExamples.filter(o => o.setting === 'interest'))
    examplePreferences.set(o.value.trim().normalize('NFKC').toLocaleLowerCase(), { kind: 'interest', value: o.value, evidenceId: o.id, scope: o.conceptId === 'global' ? 'global' : 'topic' });
  for (const o of scopedExamples.filter(o => o.setting === 'avoidance'))
    examplePreferences.set(o.value.trim().normalize('NFKC').toLocaleLowerCase(), { kind: 'avoidance', value: o.value, evidenceId: o.id, scope: o.conceptId === 'global' ? 'global' : 'topic' });
  const selectedExamples = [...examplePreferences.values()];
  const shortReply = /^(?:idk|i (?:still )?don.t (?:know|understand)|don.t know|i(?:['’]m| am) (?:still )?stuck|not sure|no idea)[.!]?$/i.test(instruction.trim()) || /^(?:मुझे\s*नहीं\s*पता|नहीं\s*पता|पता\s*नहीं|(?:मुझे\s*)?(?:अभी\s*भी\s*)?समझ\s*नहीं\s*आया)[।.!]?$/u.test(instruction.trim().normalize('NFC'));
  const currentPace = paceRequest(instruction);
  const currentSmall = smallerSteps(instruction);
  const currentChallenge = /\b(?:skip (?:the )?basics|challenge me|harder (?:case|problem))\b/i.test(instruction);
  const declinedChecks = /\b(?:no (?:more )?(?:questions|quizzes)|don['’]?t (?:ask|quiz|test)|stop (?:asking|quizzing))\b/i.test(instruction) || /(?:सवाल|प्रश्न)\s*मत\s*पूछो/u.test(instruction);
  const teaching = chooseTeaching(dossier, journal, { sessionId, now, mode: 'learn', requestedClarification: shortReply || /\b(?:confused|don.t understand|explain again)\b/i.test(instruction), currentRepresentation: 'visual', studentDeclinedChecks: declinedChecks });
  const preferredPace = currentPace ?? (shortReply ? 'gentle' : pace === 'gentle' || pace === 'brisk' ? pace : teaching.pace);
  return {
    ...(context.profile.presentation?{presentation:context.profile.presentation}:{}),
    grade: target.grade, learnerGrade: context.profile.grade, language: context.profile.language,
    preferredPace, voiceSpeed: preferredPace === 'gentle' ? .86 : preferredPace === 'brisk' ? 1 : .90,
    preferredStepSize: currentSmall || shortReply || currentPace === 'gentle' || (!currentChallenge && (detail === 'small' || teaching.action === 'worked-example')) ? 'small' : 'normal',
    quietWhenConfused: quiet ? { status: 'student-reported', evidenceId: quiet.id } : { status: 'unknown' },
    workingAnalogies: analogies,
    exampleContext: { interests: selectedExamples.filter(item => item.kind === 'interest').slice(-8), avoidances: selectedExamples.filter(item => item.kind === 'avoidance').slice(-8), policy: 'Optional context, not a fixed learning style. Never use an avoided context. Use an interest only when its mapping stays accurate and reduces effort; return to a neutral case to test transfer.' },
    teaching, dossier,
    prerequisites: context.prerequisites.map(p => ({ ...p, dossier: buildDossier(journal, p.id, now) })),
    usefulNotes: context.notes,
    tentativeTeachingHints: hints.map(c => ({...c,status:'unreviewed-model-interpretation'})),
    provenance: 'Selected records from the authenticated learner’s unlocked vault. Interpretations are not server-verified diagnoses.',
    policy: 'Adapt silently. Preserve counterevidence and unknowns. Exposure, silence, speed, voice transcription and model judgments do not prove understanding. Use the learner’s actual words; never announce this brief.',
  };
}
export function observeLiveSignal(workspace: Workspace, target: LiveTarget, sessionId: string, signal: { id: string; kind: string; text: string; confirmed?: boolean; recognition?: unknown }, now = new Date()) {
  if (workspaceJournal(workspace).observations.some(o => o.id === signal.id)) return workspace;
  const event = { version: 1 as const, id: signal.id, conceptId: target.id, sessionId, occurredAt: now.toISOString(), provenance: { actor: 'student' as const, source: signal.recognition && !signal.confirmed ? 'unconfirmed-speech-recognition' : 'live-whiteboard', anchor: signal.id } };
  let observation: Observation = { ...event, kind: 'reflection', text: signal.text.trim().slice(0, 2000) || 'Student writing added to the board.' };
  const pace = paceRequest(signal.text), example = explicitExamplePreference(signal.text);
  if (example && (!signal.recognition || signal.confirmed)) observation = { ...event, conceptId: example.scope === 'global' ? 'global' : target.id, kind: 'preference', setting: example.setting, value: example.value };
  else if (pace && (!signal.recognition || signal.confirmed)) observation = { ...event, kind: 'preference', setting: 'pace', value: pace };
  else if ((!signal.recognition || signal.confirmed) && smallerSteps(signal.text)) observation = { ...event, kind: 'preference', setting: 'detail', value: 'small' };
  // Store a recognized utterance as an observation, never grade or diagnose it.
  return observe(workspace, [observation]);
}
