import {newTerms} from '@tutango/core';

/** A narrow self-report about words, never a correctness/ability inference. */
export function statedVocabulary(text:string):{familiar:string[];unfamiliar:string[]} {
 const input=text.normalize('NFC'),familiar=new Set<string>(),unfamiliar=new Set<string>();
 const terms=(speech:string)=>newTerms([{kind:'say',speech}],[]);
 for(const match of input.matchAll(/\b(?:i (?:already )?(?:know|understand)|i(?:['’]m| am) familiar with)\s+([^.!?।;]+)/giu)){
  const phrase=match[1].split(/\b(?:but|except|although)\b/i)[0];
  if(/\b(?:nothing|not|never|neither|barely|hardly|little|don['’]?t|do not|no idea)\b/i.test(phrase))continue;
  for(const term of terms(phrase))familiar.add(term);
 }
 for(const match of input.matchAll(/\b(?:i(?:['’]ve| have) never heard of|i (?:don['’]?t|do not) know what)\s+([^.!?।;]+)/giu)){
  for(const term of terms(match[1].split(/\b(?:but|except|although)\b/i)[0]))unfamiliar.add(term);
 }
 return {familiar:[...familiar].filter(term=>!unfamiliar.has(term)),unfamiliar:[...unfamiliar]};
}

/** Words in the student's current task are context, not new jargon introduced by Kiro or proof of understanding. */
export function requestVocabulary(text:string):string[] {
 const terms=(speech:string)=>newTerms([{kind:'say',speech}],[]),unknown=new Set(statedVocabulary(text).unfamiliar);
 for(const match of text.matchAll(/\b(?:i know (?:nothing|very little) about|i (?:don['’]?t|do not) (?:know|understand)(?: what)?|what (?:is|are))\s+([^.!?।;]+)/giu)){
  const phrase=match[1].split(/\b(?:but|except|although)\b/i)[0];
  for(const term of terms(phrase))unknown.add(term);
 }
 return terms(text).filter(term=>!unknown.has(term));
}
