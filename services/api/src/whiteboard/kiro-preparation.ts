import {createHash} from 'node:crypto';
import {z} from 'zod';
import {getLesson} from '@tutango/core';
import {provider,responseDeltas,buildLiveSystem,type LiveGateway,type LiveRequest} from './live';
import {KIRO_REVIEW_POLICY,readTeachingReview} from './kiro-review';
const phrases=z.array(z.string().trim().min(1).max(400)).min(1).max(8);
export const privatePlanSchema=z.object({goals:phrases,representations:phrases,misconceptions:phrases,nextTeachingMoves:phrases,assessmentOpportunities:phrases}).strict();
export type PrivateTeachingPlan=z.infer<typeof privatePlanSchema>;
export const preparationBasis=(input:LiveRequest)=>createHash('sha256').update(JSON.stringify({target:input.target,context:input.learnerContext})).digest('hex');
/** Full reasoning and independent checking happen outside foreground delivery.
 * A strategy is not delivered teaching, a learner answer or a coverage update. */
export async function prepareTeachingPlan(config:LiveGateway,input:LiveRequest,signal:AbortSignal):Promise<PrivateTeachingPlan>{
 const sources=input.target.checkedConcept?getLesson(input.target.checkedConcept):undefined;
 const evidence={target:input.target,learnerContext:input.learnerContext,actuallyDelivered:input.lessonContext?.conversation,sources,lessonPlan:input.lessonPlan};
 const system=buildLiveSystem(config)+'\nPRIVATE PLANNING ONLY: no speech, ink, assessment result or coverage is delivered by this call. Keep the complete source, persona, explanation and assessment rules. Return the requested private plan JSON instead of actions.';
 const response=await provider({...config,model:config.planningModel??config.reviewModel??config.model,providerStage:'plan',hedge:undefined},[{role:'system',content:system},{role:'user',content:JSON.stringify({evidence,instruction:'Reason through the lesson once: concrete models, WHY each link follows, useful representations, pitfalls and meaningful assessment opportunities for THIS learner. Do not invent prior knowledge, sources or future answers. Return only {goals:[],representations:[],misconceptions:[],nextTeachingMoves:[],assessmentOpportunities:[]}. These are adaptable strategies, not student evidence.'})}],false,signal,2400);
 let text='';for await(const delta of responseDeltas(response,signal))text+=delta;
 const plan=privatePlanSchema.parse(JSON.parse(text.trim().replace(/^```(?:json)?\s*\n|\n```$/g,'')));
 const checked=await provider({...config,model:config.reviewModel??config.model,providerStage:'review',hedge:undefined},[{role:'system',content:KIRO_REVIEW_POLICY+'\nFor this PRIVATE planning call, review the strategy against the actual evidence. No actions are delivered. Return pass with concrete checks only if factual assumptions, source scope, learner adaptation and assessment strategy are sound; otherwise revise with concrete reasons.'},{role:'user',content:JSON.stringify({evidence,plan})}],false,signal,2400);
 let verdict='';for await(const delta of responseDeltas(checked,signal))verdict+=delta;
 if(readTeachingReview(verdict).status!=='pass')throw Error('The private plan did not pass independent review.');return plan;
}
