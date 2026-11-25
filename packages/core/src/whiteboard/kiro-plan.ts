import {z} from 'zod';
const coverageStatus=z.enum(['done','current','todo','skipped']);
const lessonStepSchema=z.object({id:z.number().int().min(1),idea:z.string().trim().min(1).max(180),status:coverageStatus}).strict();
export const lessonBeatSchema=lessonStepSchema.extend({steps:z.array(lessonStepSchema).min(1).max(8).optional()}).superRefine((beat,ctx)=>{
 if(!beat.steps)return;
 if(new Set(beat.steps.map(step=>step.id)).size!==beat.steps.length)ctx.addIssue({code:'custom',message:'Duplicate step IDs'});
 if(beat.steps.filter(step=>step.status==='current').length>1)ctx.addIssue({code:'custom',message:'Only one current step per beat is allowed'});
 if(beat.status==='done'&&beat.steps.some(step=>step.status==='todo'||step.status==='current'))ctx.addIssue({code:'custom',message:'A done beat cannot contain unfinished steps'});
 if(beat.status!=='current'&&beat.steps.some(step=>step.status==='current'))ctx.addIssue({code:'custom',message:'A current step requires a current beat'});
});
export const lessonPlanSchema=z.object({topicId:z.string().min(1).max(160),roadmapLine:z.string().max(220).optional(),beats:z.array(lessonBeatSchema).min(1).max(7),createdTurn:z.number().int().min(1),revision:z.number().int().min(1)}).strict().superRefine((plan,ctx)=>{
 if((plan.roadmapLine?.trim().split(/\s+/).filter(Boolean).length??0)>15)ctx.addIssue({code:'custom',message:'roadmapLine exceeds 15 words'});
 if(new Set(plan.beats.map(b=>b.id)).size!==plan.beats.length)ctx.addIssue({code:'custom',message:'Duplicate beat IDs'});
 if(plan.beats.filter(b=>b.status==='current').length>1)ctx.addIssue({code:'custom',message:'Only one current beat is allowed'});
});
export type LessonPlan=z.infer<typeof lessonPlanSchema>;
/** Resolve duplicate display cursors conservatively. Later 'current' markers
 * become 'todo'; no goal becomes done/skipped and no content or id is changed. */
export function normalizePlanFocus(candidate:unknown):unknown{
 if(!candidate||typeof candidate!=='object'||!Array.isArray((candidate as any).beats))return candidate;
 let current=false;return{...candidate,beats:(candidate as any).beats.map((value:any)=>{
  if(!value||typeof value!=='object')return value;const beat={...value};
  if(beat.status==='current'){if(current)beat.status='todo';else current=true;}
  let stepCurrent=false;
  if(Array.isArray(beat.steps))beat.steps=beat.steps.map((value:any)=>{if(!value||typeof value!=='object')return value;const step={...value};
   if(step.status==='current'&&beat.status!=='done'){if(beat.status!=='current'||stepCurrent)step.status='todo';else stepCurrent=true;}return step;});
  return beat;
 })};
}
export function reviseLessonPlan(previous:LessonPlan|undefined,candidate:unknown,topicId:string,turn:number):LessonPlan {
 const raw=candidate as Record<string,unknown>;
 if(!raw||typeof raw!=='object')throw new Error('Invalid plan update');
 const parsed=lessonPlanSchema.parse({...raw,topicId:raw.topicId??topicId,createdTurn:previous?.createdTurn??turn,revision:(previous?.revision??0)+1});
 if(parsed.topicId!==topicId)throw new Error('Plan update belongs to another topic');
 for(const beat of previous?.beats??[]){
  const next=parsed.beats.find(candidate=>candidate.id===beat.id);
  if((beat.status==='todo'||beat.status==='current')&&!next)throw new Error('Plan update dropped an unfinished beat; mark it skipped explicitly');
  for(const step of beat.steps??[])if((step.status==='todo'||step.status==='current')&&!next?.steps?.some(candidate=>candidate.id===step.id))throw new Error('Plan update dropped an unfinished step; mark it skipped explicitly');
 }
 return parsed;
}
