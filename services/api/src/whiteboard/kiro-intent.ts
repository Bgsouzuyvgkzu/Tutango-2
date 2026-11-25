export type TeachingIntent = { mode:'guided'|'explain'|'challenge'|'recap'; questions:'allowed'|'defer' };
export const guidedIntent = ():TeachingIntent => ({mode:'guided',questions:'allowed'});

/** Current-session requests only. These are neither ability labels nor journal evidence. */
export function teachingIntent(text:string,previous:TeachingIntent=guidedIntent()):TeachingIntent {
 const input=text.trim().normalize('NFC');
 let intent=previous.mode==='recap'?guidedIntent():previous;
 // Process requests in conversational order so a correction supersedes an earlier choice.
 // This is narrow request recognition, not a general language-understanding claim.
 for(const clause of input.split(/[.!?।;\n]+|\b(?:but|actually|instead)\b/iu)){
  const choices:{at:number;intent:TeachingIntent}[]=[];
  const add=(pattern:RegExp,next:TeachingIntent,positive=true)=>{
   for(const match of clause.matchAll(pattern)){
    const prefix=clause.slice(0,match.index);
    if(positive&&/\b(?:don['’]?t|do not|not|never|no need to)(?:\s+(?:really|already|want|you|to|just|a|an|the))*\s*$/iu.test(prefix))continue;
    choices.push({at:match.index,intent:next});
   }
  };
  add(/\b(?:i(?:['’]m| am) tired(?!\s+of\b)|stop here|stop for now|enough for today|let['’]s stop)\b|थक\s*(?:गया|गई)|यहीं\s*(?:रुको|रुकते)|आज\s*(?:बस|इतना)/giu,{mode:'recap',questions:'defer'});
  add(/\b(?:no (?:more )?(?:questions|quiz|quizzes)|without (?:a |any )?(?:questions|quiz|quizzes)|(?:don['’]?t|do not) (?:ask|quiz|test)|(?:don['’]?t|do not) want (?:any |a |more )?(?:questions|quiz|quizzes)|stop (?:asking|quizzing))\b|(?:सवाल|प्रश्न)\s*मत\s*पूछो/giu,{mode:'explain',questions:'defer'},false);
  add(/\b(?:quiz me|test me|ask me (?:a |some )?questions?|let me try|try (?:it |one )?(?:by myself|on my own)|give me (?:a |one |another |a similar |a harder |a similar one to try )?(?:problem|question|one to try))\b|खुद\s*(?:एक\s*)?(?:सवाल|प्रश्न)|(?:सवाल|प्रश्न)\s*(?:पूछो|दो)|मुझे\s*(?:करने|कोशिश)\s*दो/giu,guidedIntent());
  add(/\b(?:show me|just (?:tell|show|explain)|worked example|explain (?:it |the |this )?(?:fully|whole|full|complete|again)|full (?:explanation|process)|from (?:the )?(?:very )?(?:beginning|scratch))\b|(?:करके|कर\s*के)\s*दिखाओ|पूरा\s*समझाओ/giu,{mode:'explain',questions:'defer'});
  add(/\b(?:skip (?:the )?basics|already know|i know (?:this|the basics)|harder (?:case|problem)|challenge me)\b/giu,{mode:'challenge',questions:'allowed'});
  choices.sort((a,b)=>a.at-b.at);
  if(choices.length)intent=choices.at(-1)!.intent;
 }
 return intent;
}
