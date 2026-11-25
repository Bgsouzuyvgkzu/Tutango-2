import type {TurnLimits} from '@tutango/core';
/** Some providers put the explanation and final task into one ask. Preserve every
 * sentence in order, but give its teaching and learner move separate actions.
 * This is format repair, not deletion or rewriting of educational content.
 */
export function expandMixedAsk(candidate:unknown,limits:TurnLimits):unknown[]{
 if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))return[candidate];
 const action=candidate as Record<string,any>,speech=action.speech;
 if(action.kind!=='ask'){const {checkIn,...teaching}=action;return[teaching];}
 if(typeof speech!=='string')return[candidate];
 const hasBoard=Array.isArray(action.board?.blocks)&&action.board.blocks.length>0;
 const learnerMove=/[?？]|(?:^|[.!।]\s*)(?:find|calculate|explain|choose|tell me|point|write|try|compare|show me|what|why|how|which|where|when|who|can you|could you)\b|(?:बताओ|चुनो|लिखो|करो|दिखाओ|कौन|कितन|क्यों|कैसे)/iu.test(speech);
 if(!learnerMove){const {checkIn,focus,...teaching}=action;return[{...teaching,kind:hasBoard?'say_write':'say'}];}
 if(speech.trim().split(/\s+/).length<=limits.askWords){
  if(!hasBoard)return[candidate];
  const {checkIn,focus,...setup}=action;
  return[{...setup,id:(action.id||'task')+'_setup',kind:'write',speech:'',terms:[],board:{...action.board,blocks:action.board.blocks.map((block:any)=>{const {cue,...ink}=block;return ink;})}},
   {...action,board:null,focus:null,terms:[]}];
 }
 const sentences=Array.from(new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(speech),part=>part.segment);
 if(sentences.length<2)return[candidate];
 let boundary=sentences.length-1;
 while(boundary>1&&sentences.slice(boundary-1).join('').trim().split(/\s+/).length<=limits.askWords)boundary--;
 const explanation=sentences.slice(0,boundary).join('').trim(),task=sentences.slice(boundary).join('').trim();
 if(!explanation||!task||/[?？]/u.test(explanation)||task.split(/\s+/).length>limits.askWords)return[candidate];
 const {checkIn,focus,...teaching}=action;
 return[{...teaching,id:action.id||'explanation',kind:hasBoard?'say_write':'say',speech:explanation},
  {...action,id:(action.id||'explanation')+'_question',kind:'ask',speech:task,board:null,focus:null,terms:[]}];
}
