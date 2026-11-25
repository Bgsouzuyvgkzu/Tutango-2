import './runtime/teaching-cues.js';
export type SpokenCue={startAt:string;finishBy:string};
export type CueWindow={start:number;end:number;explicit:boolean};
const api=(globalThis as typeof globalThis & {TutangoTeachingCues:{
  phraseRange(speech:string,phrase:string):{start:number;end:number;total:number}|null;
  cueWindow(speech:string,cue?:SpokenCue|null,coordination?:string,index?:number,count?:number):CueWindow;
  progress(fraction:number,window:CueWindow):number;
  cueIssues(speech:string,blocks:{cue?:SpokenCue|null}[]):string[];
}}).TutangoTeachingCues;
export const {phraseRange,cueWindow,progress:cueProgress,cueIssues}=api;
