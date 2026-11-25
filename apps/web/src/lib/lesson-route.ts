import { topicTarget, lessonTarget, liveTargetSchema, type LiveTarget } from '@tutango/core';
export function readLessonRoute(hash: string, fallbackGrade = 10): LiveTarget | null {
  if (!hash.startsWith('#/lesson?')) return null;
  const params = new URLSearchParams(hash.slice('#/lesson?'.length));
  try {
    const grade = Number(params.get('grade') ?? fallbackGrade);
    const id = params.get('concept');
    if (id && ['quadratic-roots','linear-equations','equivalent-fractions'].includes(id)) return liveTargetSchema.parse(lessonTarget(id as Parameters<typeof lessonTarget>[0],grade));
    return liveTargetSchema.parse(topicTarget(params.get('subject') ?? '',params.get('topic') ?? '',grade));
  } catch { return null; }
}
export function lessonHash(target: LiveTarget) {
  return '#/lesson?'+new URLSearchParams({subject:target.subject,topic:target.topic,grade:String(target.grade),...(target.checkedConcept?{concept:target.checkedConcept}:{})});
}
