import {expect,it} from 'vitest';
import {createWorkspace} from '../learning';
import {observe} from '../personalization/workspace';
import {parseWorkspace} from '../validation';
import {topicTarget,selectedLiveContext,buildLiveBrief} from './live-context';
import {putLiveReflection,usableLiveProposal} from './live-reflection';
const target=topicTarget('Mathematics','Fractions',6),now=new Date('2026-10-04T12:00:00Z');
const event={version:1 as const,id:'learner-words',conceptId:target.id,sessionId:'s',occurredAt:now.toISOString(),provenance:{actor:'student' as const,source:'live-whiteboard'},kind:'reflection' as const,text:'Splitting each part made the picture clear.'};
const proposal={version:1 as const,conceptId:target.id,claims:[{id:'picture-helped',kind:'teaching-response' as const,statement:'The learner said the split picture helped.',evidenceIds:[event.id],counterEvidenceIds:[],alternativeExplanations:['The wording may also have helped.'],scope:'This fraction example only.',expiresAt:'2026-10-11T12:00:00Z'}]};
it('stores a tentative interpretation without creating a checked success or misconception',()=>{
  const w=putLiveReflection(observe(createWorkspace(),[event]),target,proposal,'test-model',now);
  expect(parseWorkspace(w)).toEqual(w);
  const brief=buildLiveBrief(target,selectedLiveContext(w,target,now),'Continue.','s',now);
  expect(brief.tentativeTeachingHints[0].status).toBe('unreviewed-model-interpretation');
  expect(brief.dossier.dimensions.procedure.state).toBe('unobserved');expect(brief.dossier.misconceptions).toEqual([]);
});
it('removes an expired or retracted interpretation from the next tutor brief',()=>{
  let w=putLiveReflection(observe(createWorkspace(),[event]),target,proposal,'test-model',now);
  expect(usableLiveProposal(w,target,new Date('2026-11-01T00:00:00Z'))).toBeUndefined();
  const {text:_text,...base}=event;
  w=observe(w,[{...base,id:'correction',kind:'retraction',targetId:event.id,reason:'That example did not help after all.'}]);
  expect(usableLiveProposal(w,target,now)).toBeUndefined();
});
it('rejects invented evidence and disallows interpreting a different concept',()=>{
  const w=observe(createWorkspace(),[event]);
  expect(()=>putLiveReflection(w,target,{...proposal,claims:[{...proposal.claims[0],evidenceIds:['invented']}]},'m',now)).toThrow(/missing/);
  expect(()=>putLiveReflection(w,target,{...proposal,conceptId:'other'},'m',now)).toThrow(/different concept/);
});
