import { z } from 'zod';
import { proposalSchema, type PersonalizationProposal } from '../personalization/contracts';
import { admitProposal } from '../personalization/proposals';
import { workspaceJournal } from '../personalization/workspace';
import type { Workspace } from '../types';
import type { LiveTarget } from './live-context';

export const liveReflectionSchema = z.object({
  version:z.literal(1), conceptId:z.string().max(160), updatedAt:z.string().datetime(),
  model:z.string().max(180), proposal:proposalSchema,
}).strict();
export type LiveReflection = z.infer<typeof liveReflectionSchema>;
/** A model interpretation guides an example; it never creates a checked attempt or an ability score. */
export function usableLiveProposal(workspace: Workspace, target: LiveTarget, now = new Date()): PersonalizationProposal | undefined {
  const saved=workspace.liveReflections?.[target.id];
  if(!saved)return;
  const claims=saved.proposal.claims.filter(claim=>{
    try{admitProposal({...saved.proposal,claims:[claim]},workspaceJournal(workspace),target.id,now);return true;}catch{return false;}
  });
  return claims.length ? {...saved.proposal,claims} : undefined;
}
export function putLiveReflection(workspace: Workspace, target: LiveTarget, raw: unknown, model: string, now = new Date()): Workspace {
  const proposal=proposalSchema.parse(raw);
  admitProposal(proposal,workspaceJournal(workspace),target.id,now);
  const record=liveReflectionSchema.parse({version:1,conceptId:target.id,updatedAt:now.toISOString(),model,proposal});
  return {...workspace,liveReflections:{...workspace.liveReflections,[target.id]:record}};
}
