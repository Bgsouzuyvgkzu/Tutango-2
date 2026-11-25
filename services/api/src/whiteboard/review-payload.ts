import type {ShortAction} from '@tutango/core';

/** Exact schema defaults only. Never summarize facts, learner evidence, sources,
 * geometry, conditions or assessment; the original actions still own playback.
 */
const record=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
/** Sent with compact actions so the independent reviewer sees the same frame and roles. */
export const REVIEW_ACTION_DEFAULTS={action:{coordination:'together',emphasis:'normal',terms:[]},board:{response:'',blocks:[]},
 block:{style:'body',text:'',role:'note',preferredWidth:520,preferredHeight:220,title:'',anchorSide:'auto',commands:[]}};
function withoutDefaults(source:Record<string,unknown>,defaults:Record<string,unknown>){
 return Object.fromEntries(Object.entries(source).filter(([key,value])=>!(Object.hasOwn(defaults,key)&&
  (value===defaults[key]||Array.isArray(value)&&value.length===0&&Array.isArray(defaults[key])&&(defaults[key] as unknown[]).length===0))));
}
export function compactReviewActions(actions:readonly ShortAction[]):unknown[]{
 return actions.map(original=>{
  const action=withoutDefaults(original as unknown as Record<string,unknown>,REVIEW_ACTION_DEFAULTS.action);
  if(record(action.board)&&Array.isArray(action.board.blocks)){
   const board=withoutDefaults(action.board,REVIEW_ACTION_DEFAULTS.board);
   board.blocks=action.board.blocks.map(block=>record(block)?withoutDefaults(block,REVIEW_ACTION_DEFAULTS.block):block);
   if((board.blocks as unknown[]).length===0)delete board.blocks;
   action.board=board;
  }
  return action;
 });
}
