import './runtime/teaching-turns.js';
import type {TeachingAction} from './whiteboard-types';
export type IntroducedTerm={term:string;meaning:string;definedBy:string};
export type CheckIn={type:'predict'|'next_step'|'explain_back';expectedSteps?:number;smallerPrompt:string};
export type ShortAction=TeachingAction & {terms?:IntroducedTerm[];checkIn?:CheckIn|null};
export type TurnLimits={teachingActions:number;sayEvents:number;boardBlocks:number;teachingWords:number;words:number;askWords:number;spokenSeconds:number;teachingSeconds:number;silenceMs:number};
const api=(globalThis as typeof globalThis & {TutangoTeachingTurns:{
  LIMITS:TurnLimits;COHERENT_LIMITS:TurnLimits;words(text:string):string[];remainingLessonGoals(plan?:import('./kiro-plan').LessonPlan|null):string[];termKey(text:string):string;actionTerms(action:ShortAction):IntroducedTerm[];
  newTerms(actions:ShortAction[],knownTerms?:string[]):string[];turnIssues(actions:ShortAction[],knownTerms?:string[],complete?:boolean,contract?:{handoff?:string;allowContinue?:boolean;newIdeaCount?:number;scriptLanguage?:'en'|'hi';studentRequest?:string;coherent?:boolean;limits?:TurnLimits}):string[];
  capReason(actions:ShortAction[],limits?:TurnLimits):string|null;fallbackCheckIn(actions:ShortAction[],language?:'en'|'hi'):ShortAction;
  TurnGate:new(knownTerms?:string[],limits?:TurnLimits,language?:'en'|'hi')=>{actions:ShortAction[];ended:boolean;reason:string|null;accept(action:ShortAction):boolean;finishContinue(allowContinue?:boolean):ShortAction;finish(reason?:string):ShortAction};
  offerAfterMs(checkIn?:Partial<CheckIn>):number;
  StudentWait:new(offer:(prompt:string)=>void,delay?:number,options?:{adaptive?:()=>boolean;writing?:()=>boolean})=>{arm(prompt:string,checkIn?:CheckIn):void;activity(kind?:string):void;cancel():void};
}}).TutangoTeachingTurns;
export const {LIMITS,COHERENT_LIMITS,words,remainingLessonGoals,termKey,actionTerms,newTerms,turnIssues,capReason,fallbackCheckIn,TurnGate,StudentWait,offerAfterMs}=api;
