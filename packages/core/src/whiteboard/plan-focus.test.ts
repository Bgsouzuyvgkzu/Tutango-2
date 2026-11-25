import {it,expect} from 'vitest';
import {normalizePlanFocus,reviseLessonPlan} from './kiro-plan';
const candidate={beats:[{id:1,idea:'Meaning of each number',status:'current',steps:[{id:1,idea:'Total equal parts',status:'current'},{id:2,idea:'Parts selected',status:'current'}]},{id:2,idea:'Number line',status:'current',steps:[{id:1,idea:'Place one part',status:'current'}]}]};
it('retains every unfinished idea while removing ambiguous current markers without another model call',()=>{
 const before=structuredClone(candidate),plan=reviseLessonPlan(undefined,normalizePlanFocus(candidate),'fractions',1);expect(candidate).toEqual(before);
 expect(plan.beats[0].steps?.map(step=>step.status)).toEqual(['current','todo']);expect(plan.beats[1]).toMatchObject({id:2,idea:'Number line',status:'todo',steps:[{id:1,idea:'Place one part',status:'todo'}]});
 expect(JSON.stringify(plan)).not.toContain('done');
});
it('still rejects dropped unfinished goals and false completion with unfinished steps',()=>{
 const previous=reviseLessonPlan(undefined,normalizePlanFocus(candidate),'fractions',1);
 expect(()=>reviseLessonPlan(previous,normalizePlanFocus({beats:[candidate.beats[0]]}),'fractions',2)).toThrow('dropped an unfinished beat');
 expect(()=>reviseLessonPlan(undefined,normalizePlanFocus({beats:[{...candidate.beats[0],status:'done'}]}),'fractions',1)).toThrow();
});
