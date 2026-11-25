import {turnIssues,type ShortAction} from '@tutango/core';
import {validateStreamAction} from './whiteboard-action';
/** Structural validity is not a semantic certificate of one idea or sound teaching. */
export function validateKiroDocument(document:any,options:{allowContinue:boolean;knownTerms?:string[];sceneIds?:string[];scriptLanguage?:'en'|'hi'}) {
 const candidates=document?.tutorPerformance?.actions??document?.actions;
 if(!Array.isArray(candidates)||!candidates.length)throw new Error('An action document is required');
 const handoff=document?.yield?.handoff??document?.handoff??'await_answer';
 if(!['continue','await_answer'].includes(handoff))throw new Error('Unknown handoff');
 if(handoff==='continue'&&(document?.checkIn||document?.yield?.checkIn))throw new Error('Continue must not contain checkIn');
 const actions:ShortAction[]=[];
 for(const candidate of candidates)actions.push(validateStreamAction(candidate,{questionBudget:1,shortTurn:true,knownTerms:options.knownTerms??[],priorActions:actions,sceneIds:options.sceneIds??[],requireCues:true,scriptLanguage:options.scriptLanguage}));
 const issues=turnIssues(actions,options.knownTerms??[],true,{handoff,allowContinue:options.allowContinue,newIdeaCount:document.newIdeaCount??document.yield?.newIdeaCount,scriptLanguage:options.scriptLanguage});
 if(issues.length)throw new Error(issues.join('; '));
 return{actions,handoff,semanticReview:['one idea','accuracy','answer not given away']};
}
