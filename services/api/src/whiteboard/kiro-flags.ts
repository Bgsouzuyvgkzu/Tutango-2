export interface KiroFlags { prompt:boolean; allowContinue:boolean; lessonPlan:boolean; responseAdaptation:boolean; adaptiveSilence:boolean; presentation:boolean; languageGuard:boolean; contextAudit:boolean; contextScope:'current'|'minimal' }
export const KIRO_FLAG_ENV={prompt:'KIRO_PROMPT',allowContinue:'KIRO_ALLOW_CONTINUE',lessonPlan:'KIRO_LESSON_PLAN',responseAdaptation:'KIRO_RESPONSE_ADAPTATION',adaptiveSilence:'KIRO_ADAPTIVE_SILENCE',presentation:'KIRO_PRESENTATION',languageGuard:'KIRO_LANGUAGE_GUARD',contextAudit:'KIRO_CONTEXT_AUDIT'} as const;
export const KIRO_DEFAULTS={prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,adaptiveSilence:true,presentation:true,languageGuard:true,contextAudit:false} as const;
export function kiroFlags(overrides:Partial<KiroFlags>={}):KiroFlags {
 const toggles=Object.fromEntries(Object.entries(KIRO_FLAG_ENV).map(([key,name])=>[key,process.env[name]==='1'||(process.env[name]!=='0'&&KIRO_DEFAULTS[key as keyof typeof KIRO_DEFAULTS])]));
 return {...toggles,contextScope:process.env.KIRO_CONTEXT_SCOPE==='minimal'?'minimal':'current',...overrides} as KiroFlags;
}
