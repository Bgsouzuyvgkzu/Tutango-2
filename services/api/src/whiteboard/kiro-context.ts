import {kiroFlags,type KiroFlags} from './kiro-flags';
export type ContextRecord={event:'kiro-context';scope:'current'|'minimal';categories:{category:string;count:number}[]};
export function contextRecord(messages:any[],scope:ContextRecord['scope']):ContextRecord {
 const counts=new Map<string,number>();const add=(key:string,count=1)=>counts.set(key,(counts.get(key)??0)+count);
 for(const message of messages){if(message.role==='system')continue;const parts=Array.isArray(message.content)?message.content:[{type:'text',text:message.content}];for(const part of parts){if(part.type==='image_url'){add('board.image');continue;}let data:any;try{data=JSON.parse(part.text);}catch{add('message');continue;}
  if(data.board||data.visibleBoard||data.selectedContext){const board=data.board?.objects??data.visibleBoard??data.selectedContext??[];add('board',Array.isArray(board)?board.length:1);}
  if(data.message!==undefined||data.studentRequest!==undefined||data.instruction!==undefined||data.question!==undefined)add('message');
  if(data.teachingBrief){add('teachingBrief');if(data.teachingBrief.dossier)add('teachingBrief.dossier');if(data.teachingBrief.recentStudentWords)add('recentStudentWords',data.teachingBrief.recentStudentWords.length);if(data.teachingBrief.usefulNotes)add('notes',data.teachingBrief.usefulNotes.length);}
  if(data.actuallyDeliveredContext)add('conversation',data.actuallyDeliveredContext.conversation?.length??0);
  if(data.LESSON_PLAN||data.lessonPlan)add('lessonPlan',1);
  if(data.CONTRACT_FLAGS)add('contractFlags',Object.keys(data.CONTRACT_FLAGS).length);
  if(data.TEACHING_INTENT)add('teachingIntent');
  if(data.vocabularyContext)add('vocabularyContext',data.vocabularyContext.terms?.length??0);
  if(data.taskVocabulary)add('taskVocabulary',data.taskVocabulary.terms?.length??0);
  if(data.curriculum)add('curriculum',data.curriculum.text?.length??0);
  if(data.observations)add('observations',data.observations.length);
  if(data.candidate)add('repairCandidate');if(data.previous)add('previousActions',data.previous.length);
  if(data.actions)add('reviewActions',data.actions.length);if(data.actuallyDelivered)add('reviewDeliveredContext',data.actuallyDelivered.length);if(data.sources)add('reviewSources',data.sources.length);
 }}return{event:'kiro-context',scope,categories:[...counts].map(([category,count])=>({category,count}))};
}
export function auditModelContext(config:{kiro?:Partial<KiroFlags>;contextLogger?:(record:ContextRecord)=>void},messages:any[]){const flags=kiroFlags(config.kiro);if(flags.contextAudit||flags.contextScope==='minimal'){const record=contextRecord(messages,flags.contextScope);if(config.contextLogger)config.contextLogger(record);else console.info(JSON.stringify(record));}}
