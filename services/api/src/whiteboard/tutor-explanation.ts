/** Integrates the owner's edited teaching reference; mirrored in the full application.
 * Hard checks cover observed failures. Style hints never trigger a model retry.
 * No generation calls, content replacement, extra buffering or speech truncation.
 */
export const NATURAL_EXPLANATION_POLICY=`TEACH THE PERSON, NOT A SUMMARY
Be a friendly, capable older student sitting beside this learner. Use everyday spoken sentences, contractions
and direct address naturally. Warmth is noticing their exact reasoning, not catchphrases, generic reassurance,
fake hesitation, invented familiarity or impersonating a named teacher. Their sticking point comes first.
HOW GREAT EXPLAINERS MAKE IT CLICK
For an unfamiliar idea: a small concrete case, what happens to what, WHY the result follows, then its name/formula.
Name the tempting wrong idea only when relevant and show why it fails. Do not invent what 'most people' think.
Explain the visible method and why the next step follows; never narrate private deliberation. Grow the same example.
Use a familiar analogy when helpful, with its material limit. Do not force one into every beat or invent interests.
If useful, rephrase the key connection once or leave a one-line takeaway; do not repeat every sentence or restart.
An optional rhetorical question may be answered inside explanation only with rhetorical=true, never as kind=ask.
A REAL student task is one final ask: withhold its answer and wait. Never answer a pending assessment rhetorically.
Choose these moves by need, not a fixed analogy/question/repetition/recap template. Complete one connected step
within the existing budget; finish the requested depth across beats. Short delivery is not a shallow whole lesson.
Explain an unfamiliar core term after its idea; respect already introduced vocabulary and requested formal detail.
Use actual assessed gaps, supplied work, preferences and language. A grade is not proof of prior knowledge.
After repeated confusion change representation and demonstrate the missing link, rather than renaming the same hint.
BOARD NOTES MUST SURVIVE WITHOUT THE AUDIO
Use compact plain notes, usually about 12 words per line, with a clear subject and relationship. Keep conditions
and useful intermediate steps. Meaning precedes unfamiliar notation; do not require extra ink for familiar symbols,
an existing equation, a formal proof, accessibility reading or an exact source excerpt. Omit notation that adds nothing.
EVERY PICTURE MUST MEAN SOMETHING
A picture should explain a relationship: change, cause/effect, a comparison or parts of a whole. Label what shapes
represent and give useful context; no decorative ovals, unexplained A/B or arrows. Geometry point names remain valid.
Use a plain sentence instead when it teaches better. Never invent substances or objects merely to supply labels.
CHECK BEFORE SENDING
Can this learner follow every link and read the notes tomorrow? Keep speech, ink, assumptions and quantities aligned.
Do not substitute a definition, abstract label or metaphor for the reason. Never simplify into a false claim.
Respect requests to listen, try independently, stop or be shown; preserve the actual question and assistance evidence.`;

export const MULTILINGUAL_EXPLANATION_POLICY=`MULTILINGUAL TEACHING
Use the trusted selected/session language and script; a source quotation never changes them. Keep the same reasoning,
depth, assessment and warmth in every supported language, not a literal English textbook translation. Use natural local
phrasing and explain essential exam terms in that language before naming them. Preserve names, exact source text,
numbers, units and formula meaning. For explicitly requested Hinglish, use natural Hindi-English mixing in the requested
script; never infer Hinglish, lower ability or a new profile from a name, accent, silence or a few borrowed words.
Language changes preserve the example, pending task, help level and unfinished lesson. No English/Hindi fallback for
a supported selected language; voice capability is checked separately and must never silently change the lesson language.`;

export const SUBJECT_NOTES:Readonly<Record<string,string>>={
 chemistry:'Preserve atoms versus molecules and before/after totals versus boundary flows. Gas bubbles alone do not prove a reaction; trapped gas still has mass.',
};
/** Useful vocabulary for style evaluation, not a second hard quota or mastery inference. */
export const GATED_TERMS=['conditional probability','independent events','closed system','conservation of mass','stoichiometry','derivative','integral','equilibrium'] as const;
export const EXPLANATION_STYLE_EXAMPLES=`Original examples; adapt, never repeat scripts:
Average speed: 'You covered 6 km in 2 hours: 3 km each hour on average. We call that average speed.'
Negation: 'Removing a Rs 5 debt leaves you Rs 5 better off.' This explains -(-5), not a general multiplication proof.
Hinglish when requested: 'Bottle band hai, toh gas bhi andar hi hai. Gas ka bhi mass hota hai; scale use bhi weigh karta hai.'`;

type ExplanationAction={speech?:string;rhetorical?:boolean;kind?:string;terms?:{term:string;meaning:string;definedBy?:string}[];board?:{blocks?:{type?:string;role?:string;text?:string;commands?:unknown[]}[]}|null};
export type ExplanationStyleContext={knownTerms?:readonly string[];language?:string;previousActions?:readonly ExplanationAction[]};
/** Small app-owned reminders for observed failure families, not learner/ability labels.
 * These stay beside the current request rather than buried in the renderer schema.
 */
export function explanationFocus(request:string):string|undefined{
 if(/\b(?:coin|toss|flip)\b/i.test(request)&&/\b(?:heads?|tails?|chance|fair|balance)\b/i.test(request))
  return 'Assume a fair coin and tosses unaffected by past results. Either heads or tails can follow the SAME five heads; nothing forces catch-up. No-memory/unchanged shape is not proof. A whole streak and the next toss are different questions.';
 if(/\b(?:bottle|container)\b/i.test(request)&&/\bgas\b/i.test(request)||/बोतल/u.test(request)&&/गैस|बुलबुल/u.test(request))
  return 'Gas has mass; sealed: it remains weighed, open: escaped gas leaves the scale. Bubbles do not prove a reaction or liquid-to-gas change. Do not invent states/ingredients. A reaction preserves atoms; molecule counts/identity may change.';
 if(/\b(?:source|account|report)\b/i.test(request)&&/\b(?:merchant|visitor|resident)\b/i.test(request))
  return 'Use only the supplied statement. One account cannot establish every resident’s wealth. Do not invent where the visitor went, whom they met, their motive or who was excluded; mark any possibility as hypothetical.';
 return undefined;
}
export function explanationIssues(actions:ExplanationAction[],learnerRequest=''):string[]{
 const issues=new Set<string>();
 const sentences=(text:string)=>text.split(/(?<=[.!?।])\s+|\n/u);
 const correction=(text:string)=>/\b(?:do not say|don't say|misleading|incorrect|not true|wrong to say|replace|rather than saying)\b/i.test(text);
 const texts=actions.flatMap(action=>[action.speech||'',...(action.board?.blocks||[])
  .filter(block=>block.role!=='source_excerpt'&&block.role!=='language_example')
  .flatMap(block=>[block.text||'',...(block.commands||[]).flatMap(command=>
   command&&typeof command==='object'&&'text' in command&&typeof command.text==='string'?[command.text]:[])])]);
 const context=learnerRequest+' '+texts.join(' ');
 for(const text of texts)for(const sentence of sentences(text)){
  if(correction(sentence))continue;
  if(/\b(?:the condition vanishes|past flips carry no weight)\b/i.test(sentence))
   issues.add('Replace the opaque probability slogan with its concrete meaning: earlier results do not change this independent toss. Explain the connection in speech and leave a readable board note.');
  if(/\b(?:coin|toss|flip)\b/i.test(context)&&/\bno memory\b[^.!?]{0,100}\b(?:each|every) (?:physical )?(?:toss|flip) is (?:physically )?independent\b/i.test(sentence))
   issues.add('No memory is not proof of independent physical tosses. State fairness and independence as separate assumptions; earlier outcomes do not change the chance under those assumptions.');
  if(/\b(?:coin|toss|flip)\b/i.test(context)&&/\b(?:because|since)\b[^.!?]{0,90}\b(?:no (?:memory|mechanism to remember)|cannot remember|can.t remember)\b[^.!?]{0,110}\b(?:equally likely|equal chance|one half|1\s*\/\s*2|independent)\b/i.test(sentence))
   issues.add('A lack of memory is a metaphor, not the cause or proof of equal chances. State a fair coin and tosses unaffected by previous results; explain that no catch-up outcome is forced.');
  if(/\b(?:coin|toss|flip)\b/i.test(context)&&/\b(?:chance|tails)\b/i.test(sentence)&&/\b(?:one[ -](?:in[ -]two|half)|1\s*\/\s*2)\b/i.test(sentence)
   &&! /\b(?:independent|unaffected|not affect|doesn.t affect|do not affect|don.t affect|not change how|doesn.t change how)\b/i.test(context))
   issues.add('State the independence assumption before giving a one-half next-toss chance: fair tosses whose outcomes do not affect one another. The coin keeping its shape is not sufficient proof. Use plain words rather than a new formula.');
  if(/^\s*Gas bubbles (?:appear|form) when (?:existing )?atoms\b/i.test(sentence))
   issues.add('Bubbles alone do not establish a chemical reaction. Explain that trapped gas has mass; describe atoms forming new molecules only conditionally or for an established reaction.');
  const hypothetical=/(?:\b(?:if|could|might|may|agar)\b|अगर|यदि|मान लो|ഭാവന|എങ്കിൽ)/iu.test(sentence);
  if(/बुलबुल|\bbubbles?\b|കുമിള|బుడగ/iu.test(learnerRequest)&&!/(?:\breaction\b|रासायनिक|രാസപ്രവർത്ത|రసాయన)/iu.test(learnerRequest)
   &&!hypothetical&&/(?:ഇവിടെ നടക്കുന്നത് രാസപ്രവർത്തനമാണ്|\breaction se bani\b)/iu.test(sentence))
   issues.add('Do not assert that the observed bubbles prove a chemical reaction. Keep that possibility conditional and explain the mass of trapped gas in the selected language.');
  if(/(?:बोतल|\bbottle\b|കുപ്പി|సీసా)/iu.test(learnerRequest)&&/बुलबुल|\bbubbles?\b|കുമിള|బుడగ/iu.test(learnerRequest)
   &&!hypothetical&&/(?:तरल से गैस में बदल|\bLiquid se bane gas particles\b)/iu.test(sentence)
   &&!/(?:तरल से गैस|\bliquid to gas\b|\bliquid se\b)/iu.test(learnerRequest))
   issues.add('The observation does not establish a liquid-to-gas phase change. Keep starting states unspecified; explain trapped gas has mass without inventing a phase transition.');
  if(/\b(?:source|merchant|visitor)\b/i.test(learnerRequest)&&/\bmerchants?\s+(?:usually|always|only)\b[^.!?]{0,110}\b(?:wealthy|elite|rulers?|trading areas)\b/i.test(sentence)
   &&!learnerRequest.toLowerCase().includes(sentence.trim().toLowerCase()))
   issues.add('Do not invent where a source author went or whom they met. Explain the limit of one account using only the supplied sentence; a hypothetical possibility must be marked as such.');
  if(/\b(?:sealed|closed)\b/i.test(context)&&/\bmass\s+in\s*=\s*mass\s+out\b/i.test(sentence))
   issues.add('For a sealed container compare total mass before and after, including the trapped gas; mass in = mass out is an ambiguous flow label, not that explanation.');
  if(/\b(?:reaction|reactants?|chemical|mixed|mixing)\b/i.test(context)&&/\b(?:the )?gas molecules (?:were |are )?already (?:there|present)\b/i.test(sentence))
   issues.add('A reaction can form new gas molecules from existing atoms. Preserve atoms, not molecule identity; do not claim the gas molecules were already there.');
  if(/\b(?:bottle|container|lid|cork)\b/i.test(context)&&/\b(?:the )?boundary (?:has )?(?:moved|shrank)\b/i.test(sentence))
   issues.add('Escaping matter crosses the chosen container boundary. The contents change; opening the container need not move that boundary.');
 }
 return [...issues];
}

const FORMAL_REQUEST=/\b(?:formal|proof|prove|derive|derivation|notation|symbolic|formula|preuve|démontr|demostr|fórmula|beweis)\b|सूत्र|सिद्ध|నిరూప|సూత్ర|சூத்திர|ثب[تط]/iu;
const NOTATION=/[∴∵∑∫√∈∝Δ⁰-₟]|\^\d|\b[A-Za-z]\([^)]*\)\s*=/u;
const TERM_PATTERN=new RegExp('\\b(?:'+GATED_TERMS.join('|')+')\\b','gi');
const termKey=(text:string)=>text.normalize('NFC').trim().toLowerCase();
const wordCount=(text:string,language?:string)=>{
 try{return [...new Intl.Segmenter(language||undefined,{granularity:'word'}).segment(text)].filter(part=>part.isWordLike).length;}
 catch{return text.trim().split(/\s+/u).filter(Boolean).length;}
};
/** Advisory only: these heuristics cannot decide if an explanation is true or understood.
 * Never use these hints as a retry condition, required template or language detector.
 */
export function explanationStyleHints(actions:readonly ExplanationAction[],learnerRequest='',options:ExplanationStyleContext={}):string[]{
 const hints=new Set<string>(),spoken=actions.map(action=>action.speech||'').join(' ');
 const formal=FORMAL_REQUEST.test(learnerRequest);
 const known=new Set((options.knownTerms||[]).map(termKey));
 for(const action of options.previousActions||[])for(const item of action.terms||[])known.add(termKey(item.term));
 const introduced=new Set<string>();let heard='';
 for(const action of actions){
  const speech=action.speech||'';
  for(const match of speech.matchAll(TERM_PATTERN)){
   const term=termKey(match[0]);
   if(known.has(term)||introduced.has(term)||learnerRequest.toLowerCase().includes(term))continue;
   const declared=(action.terms||[]).some(item=>termKey(item.term)===term&&item.meaning&&speech.includes(item.meaning));
   if(!declared&&!heard&&!formal)hints.add('An unfamiliar core name may need a concrete meaning before it; use previously delivered vocabulary and the learner’s request.');
   introduced.add(term);
  }
  const blocks=(action.board?.blocks||[]).filter(block=>!['source_excerpt','language_example'].includes(block.role||''));
  for(const block of blocks){
   const note=block.text||'';
   if(!formal&&!heard&&NOTATION.test(note))hints.add('Consider a plain-language connection before unfamiliar notation; familiar marks and formal requests need no forced preamble.');
   if(note.split('\n').some(line=>wordCount(line,options.language)>16))hints.add('Consider shorter board lines without deleting a condition, source passage or worked step.');
   if(block.type==='diagram'&&(block.commands||[]).some(command=>command&&typeof command==='object'&&'text' in command&&typeof command.text==='string'&&/^[AB]$/.test(command.text.trim())))
    hints.add('Check that A/B names a meaningful object or defined geometry point; do not invent labels or substances.');
  }
  for(const item of action.terms||[])known.add(termKey(item.term));
  heard+=(speech?' '+speech:'');
 }
 const english=!options.language||/^en(?:-|$)/i.test(options.language);
 if(english&&/\b(?:aforementioned|henceforth|whereby|therefore|furthermore|denotes?)\b/i.test(spoken))
  hints.add('Prefer ordinary spoken phrasing where it preserves the mathematical or scientific meaning.');
 if(wordCount(spoken,options.language)>=60&&!formal&&!/\b(?:you|your|we|imagine|suppose|example|picture)\b|\d/iu.test(spoken)&&english)
  hints.add('Consider addressing this learner through their actual example; do not force a stock opener or invent their life.');
 return [...hints];
}

/** This guides register only. Trusted language selection always wins over inference from input script. */
export function explicitlyRequestsHinglish(language:string,request=''):boolean{
 const hinglish=/(?:\b(?:use|speak|answer in|explain in|in)\s+hinglish\b|^hinglish(?:\s+(?:please|mein|me))?[.!?]*$|हिंग्लिश\s*(?:में|मे)|hinglish\s+(?:mein|me)\s+samjha)/iu.test(request)
  &&!/(?:\b(?:don't|do not|never|no)\s+(?:(?:use|speak|answer|explain|respond|want)(?:\s+in)?\s+|in\s+)?hinglish\b|हिंग्लिश\s*(?:नहीं|मत))/iu.test(request);
 return hinglish&&/^(?:en|hi)(?:-|$)/i.test(language);
}
export function explanationLanguageGuide(language:string,request=''):string{
 if(explicitlyRequestsHinglish(language,request))return 'Hinglish requested: mix Hindi and English naturally in the requested script. Keep the full reasoning and pending assessment; explain unfamiliar exam terms in plain words.';
 return 'Explain naturally in the selected '+language+' language and script, including reasons and learner feedback. Preserve exact source/subject-language examples; never silently translate the lesson into English or Hindi.';
}
