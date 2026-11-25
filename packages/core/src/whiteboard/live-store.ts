import { z } from 'zod';
import { id } from '../learning';
import type { Workspace } from '../types';
import { observe } from '../personalization/workspace';
import { liveSnapshotSchema, type LiveTarget } from './live-context';

export function putLiveBoard(workspace: Workspace, target: LiveTarget, state: unknown, revision: number, draft = false, now = new Date()): Workspace {
  const current = workspace.liveBoards?.[target.id];
  if ((current?.revision ?? 0) !== revision) throw new Error('Another saved version of this board exists. Keep both copies before continuing.');
  const parsed = liveSnapshotSchema.parse(state);
  if(parsed.lessonPlan&&parsed.lessonPlan.topicId!==target.id)throw new Error('Lesson plan belongs to another topic');
  // Older renderers and flag-off snapshots must not erase existing plan data.
  if(!parsed.lessonPlan&&current?.state.lessonPlan)parsed.lessonPlan=current.state.lessonPlan;
  if(parsed.lessonPlan&&current?.state.lessonPlan&&parsed.lessonPlan.revision<current.state.lessonPlan.revision)throw new Error('An older lesson plan cannot replace the current revision');
  return { ...workspace, liveBoards: { ...workspace.liveBoards, [target.id]: { target, state: parsed, revision: draft ? revision : revision + 1, updatedAt: now.toISOString() } } };
}
const markSchema = z.object({
  targetId: z.string().min(1).max(180), strokeId: z.string().min(1).max(180), text: z.string().min(1).max(2000),
  note: z.string().max(2000).default(''), category: z.enum(['important', 'review']),
});
export function saveLiveNote(workspace: Workspace, target: LiveTarget, sessionId: string, input: unknown, now = new Date()) {
  const mark = markSchema.parse(input);
  // Length-prefix each component so long topic/shape IDs cannot collide through truncation.
  const identity = [target.id, mark.strokeId, mark.targetId].map(s => `${s.length}:${s}`).join('|');
  const existingMark = workspace.notes.find(n => n.liveTarget?.id === target.id && n.annotationKey === identity);
  const noteId = existingMark?.id ?? id();
  const existing = workspace.notes.find(n => n.id === noteId);
  if (existing) return { workspace, annotation: noteAnnotation(existing) };
  const at = now.toISOString(), body = [mark.text, mark.note].filter(Boolean).join('\n\n');
  const note = { id: noteId, title: mark.category === 'important' ? `Remember: ${mark.text.slice(0, 100)}` : `Revisit: ${mark.text.slice(0, 100)}`, body,
    ...(target.checkedConcept ? { conceptId: target.checkedConcept } : {}), liveTarget: target, beatId: mark.targetId,
    createdAt: at, updatedAt: at, pinned: mark.category === 'important', kind: 'important' as const,
    sourceIds: target.checkedConcept ? ['tutango-math-derivations-v1'] : [], annotationKey: identity,
  };
  let next = { ...workspace, notes: [note, ...workspace.notes] };
  next = observe(next, [{ version: 1, id: id(), conceptId: target.id, sessionId, occurredAt: at,
    provenance: { actor: 'student', source: 'live-whiteboard', anchor: mark.targetId }, kind: 'annotation',
    intent: mark.category === 'important' ? 'important' : 'revisit', target: noteId, text: body.slice(0, 2000), confirmedByStudent: true }]);
  return { workspace: next, annotation: noteAnnotation(note) };
}
export function noteAnnotation(note: Workspace['notes'][number]) {
  return { id: note.id, category: note.pinned ? 'important' : 'review', selector: { exact: note.body.split('\n\n')[0] }, note: note.body.split('\n\n').slice(1).join('\n\n'), targetId: note.beatId };
}
