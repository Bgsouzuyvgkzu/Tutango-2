/** Preserve every word and condition. Only split an independent opening at its
 * existing punctuation; never slice words, formulas, questions or a dependent clause. */
export function firstClauseUnits(text:string,language='en'){
 if(!/^(?:en|hi)(?:-|$)/i.test(language))return[text];
 if(/^\s*(?:if|when|while|unless|until|although|because|since|as|provided|given|to|even if|even though|agar|jab|yadi)\b/iu.test(text)||/^\s*(?:अगर|यदि|जब|क्योंकि|चूँकि|चूंकि|जबकि|भले ही)(?:\s|[,;])/u.test(text))return[text];
 const firstBoundary=text.search(/[.!?।]/u),limit=firstBoundary<0?text.length:firstBoundary;
 for(const match of text.matchAll(/[,;—]\s+/gu)){
  if(match.index!>=limit)break;const at=match.index!+1,lead=text.slice(0,at).trim(),tail=text.slice(at).trim(),words=lead.split(/\s+/u).length;
  if(words>=6&&words<=10&&tail.split(/\s+/u).length>=4&&!/\b(?:is|are|was|were|of|to|by|for|with|means|because|and)\s*[,;—]$/iu.test(lead))return[lead,tail];
 }
 return[text];
}
