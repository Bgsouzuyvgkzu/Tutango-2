import {createHash} from 'node:crypto';
import {getLesson,type LiveTarget,type LessonPlan} from '@tutango/core';
import {z} from 'zod';
import {teachingIntent,type TeachingIntent} from './kiro-intent';
export interface KiroTurnState {turn:number;asks:boolean[];lastInput?:string;lastContinueInput?:string;idkCountOnTask:number;task?:string;lastQuestion?:string;intent?:TeachingIntent;familiarTerms?:string[]}
export const newKiroTurnState=():KiroTurnState=>({turn:0,asks:[],idkCountOnTask:0});
const taskUpdateSchema=z.object({boundary:z.enum(['same','new']),answer:z.enum(['correct','not_checked'])}).strict();
/** Transient task interpretation only: never an observation or a mastery claim. */
export function applyTaskUpdate(state:KiroTurnState,update:unknown,instruction:string){
 const parsed=taskUpdateSchema.safeParse(update);if(!parsed.success)return false;
 const reply=instruction.trim();
 if(parsed.data.boundary==='new')state.idkCountOnTask=0;
 if(parsed.data.answer==='correct'&&state.lastQuestion&&reply&&!isIdk(reply)&&!/^(?:ok(?:ay)?|continue|next|हाँ|ठीक\s*है)[.!।?]*$/iu.test(reply))state.idkCountOnTask=0;
 return true;
}
export const isIdk=(text:string)=>/^(?:idk|i (?:still )?don[’']?t (?:know|understand)|don[’']?t know|no idea|i(?:['’]m| am) (?:still )?stuck|मुझे\s*(?:अभी\s*भी\s*)?नहीं\s*पता|नहीं\s*पता|पता\s*नहीं|(?:मुझे\s*)?(?:अभी\s*भी\s*)?समझ\s*नहीं\s*आया)(?:[.!।?,]+(?:\s.*)?)?$/iu.test(text.trim().normalize('NFC'));
export function visibleWorking(board:{objects:Record<string,unknown>[];snapshot?:string}) {
 return board.objects.some(o=>o.author==='user'&&((typeof (o.semantic as any)?.text==='string'&&(o.semantic as any).text.trim())||(typeof o.content==='string'&&o.content.trim())||(typeof o.label==='string'&&o.label.trim())||(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(board.snapshot??'')&&(o.semantic as any)?.rawInk===true)));
}
export function beginKiroTurn(state:KiroTurnState,input:{instruction:string;target:LiveTarget;lessonPlan?:LessonPlan;lessonContext?:{conversation?:unknown[];[key:string]:unknown}},checkIn:string,enabled:boolean) {
 const last=(input.lessonContext?.conversation??[]).filter((v:any)=>v?.speaker==='student').at(-1) as {at?:string}|undefined;
 const token=createHash('sha256').update(JSON.stringify([input.lessonContext?.learnerTurnId??last?.at??'',input.instruction])).digest('hex');
 // Coverage progression is not a new learner task: changing a picture or plan beat must not erase difficulty.
 const task=input.target.id+':topic';
 if(state.task!==task){state.intent=undefined;state.familiarTerms=undefined;state.task=task;state.idkCountOnTask=0;}
 if(/\b(?:new task|another task|different task)\b|नया\s*(?:सवाल|प्रश्न)/iu.test(input.instruction))state.idkCountOnTask=0;
 // Reset only on an independently checked original question; arbitrary chat is not graded.
 if(input.target.checkedConcept&&state.lastQuestion){const question=getLesson(input.target.checkedConcept).beats.find(b=>b.question?.prompt===state.lastQuestion)?.question;if(question&&input.instruction.trim()===question.answer)state.idkCountOnTask=0;}
 if(token!==state.lastInput&&isIdk(input.instruction))state.idkCountOnTask++;
 const consecutiveAsks=state.asks.slice(-2).length===2&&state.asks.slice(-2).every(Boolean);
 state.intent=teachingIntent(input.instruction,state.intent);
 const requested=/\b(?:show me|be shown|just tell me|already know|i know this)\b|दिखा(?:ओ|इए)|पहले\s*से\s*पता/iu.test(input.instruction);
 const allowContinue=enabled&&(checkIn==='none'||requested||consecutiveAsks||state.intent.questions==='defer')&&state.lastContinueInput!==token;
 state.lastInput=token;state.turn++;
 return {allowContinue,idkCountOnTask:state.idkCountOnTask,asksInLastFive:state.asks.filter(Boolean).length};
}
export function finishKiroTurn(state:KiroTurnState,actions:{kind:string;speech:string}[],continued:boolean){state.asks=[...state.asks,actions.some(a=>a.kind==='ask')].slice(-5);if(continued)state.lastContinueInput=state.lastInput;state.lastQuestion=actions.find(a=>a.kind==='ask')?.speech;}
