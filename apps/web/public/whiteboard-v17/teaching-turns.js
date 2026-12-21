/* One contract for the live server and portable board. Yield is a terminal event. */
(function(root){
  const LIMITS=Object.freeze({teachingActions:3,sayEvents:4,boardBlocks:3,teachingWords:62,words:80,askWords:18,spokenSeconds:45,teachingSeconds:32,silenceMs:9000});
  // These are safety ceilings, not a prescribed explanation length. The tutor
  // receives a lower pacing target and can finish its reasoning without clipping.
  const COHERENT_LIMITS=Object.freeze({...LIMITS,teachingActions:8,sayEvents:9,boardBlocks:8,teachingWords:320,words:360,askWords:40,spokenSeconds:240,teachingSeconds:210});
  const words=text=>String(text||'').trim().split(/\s+/).filter(Boolean);
  function remainingLessonGoals(plan){
    const beats=(plan?.beats||[]).filter(beat=>beat.status==='current'||beat.status==='todo');
    beats.sort((a,b)=>(a.status==='current'?0:1)-(b.status==='current'?0:1));
    return beats.flatMap(beat=>{
      const steps=(beat.steps||[]).filter(step=>step.status==='current'||step.status==='todo');
      steps.sort((a,b)=>(a.status==='current'?0:1)-(b.status==='current'?0:1));
      return steps.length?steps.map(step=>beat.idea+': '+step.idea):[beat.idea];
    });
  }
  const key=text=>String(text||'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const termKey=text=>key(text).replace(/^electric current$/,'current').replace(/^electrical resistance$/,'resistance').replace(/^amperes?$/,'ampere').replace(/^coulombs?$/,'coulomb').replace(/^(?:electric(?:al)? )?charges?$/,'charge').replace(/^resistors?$/,'resistor').replace(/^ohms?$/,'ohm');
  // This list catches common school jargon even when the model omits its declaration.
  // Other subjects also declare their new terms. It is not a universal language classifier.
  const vocabulary=['current','voltage','resistance','resistor','charge','ohm','potential difference','ampere','coulomb','electron','electric field','ohmic','conductance','impedance','capacitor','electrostatic','multiplication','division','numerator','denominator','equivalent','reciprocal','coefficient','variable','exponent','quadratic','hypotenuse','isosceles','congruent','sine','cosine','tangent','logarithm','derivative','integral','probability','photosynthesis','chlorophyll','chloroplast','mitochondria','osmosis','diffusion','isotope','orbital','subshell','mole','stoichiometry','oxidation','reduction','metaphor','simile','personification','alliteration','equilibrium','elasticity','opportunity cost'];
  function uniquePhrase(text,phrase){
    const haystack=' '+key(text)+' ',needle=' '+key(phrase)+' ';
    const at=haystack.indexOf(needle);return key(phrase)&&at>=0&&haystack.indexOf(needle,at+1)<0;
  }
  function mathWords(text){
    const numberNames=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
    const hindiNumbers=['शून्य','एक','दो','तीन','चार','पाँच','छह','सात','आठ','नौ','दस','ग्यारह','बारह','तेरह','चौदह','पंद्रह','सोलह','सत्रह','अठारह','उन्नीस','बीस'];
    const hindiMath={बटा:'over',गुणा:'times',बराबर:'equals',जमा:'plus',पांच:'five'};
    return key(String(text||'').replace(/=/g,' equals ').replace(/÷/g,' divided by ').replace(/×/g,' times ').replace(/\+/g,' plus ').replace(/\//g,' over '))
      .replace(/\b\d+\b/g,value=>numberNames[Number(value)]||value).replace(/\bis equal to\b/g,'equals').replace(/\bmultiplied by\b/g,'times')
      .split(' ').map(word=>hindiMath[word]||numberNames[hindiNumbers.indexOf(word)]||word).join(' ');
  }
  function detectedTerms(text){
    // Ordinary references to the current value/step are not electric current.
    // Explicit declarations still pass through newTerms and require a definition.
    const normalized=' '+key(text).replace(/\bcurrent (?:value|step|lesson|turn|example|line|topic)s?\b/g,'present item')+' ';
    return vocabulary.filter(term=>new RegExp(' '+term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:s)? ').test(normalized));
  }
  function actionTerms(action){return Array.isArray(action.terms)?action.terms:[];}
  function newTerms(actions,knownTerms=[]){
    const known=new Set(knownTerms.map(termKey)),found=new Set();
    for(const action of actions){
      const board=(action.board?.blocks||[]).flatMap(block=>[block.text||'',block.title||'',...(block.commands||[]).map(command=>command.text||'')]).join(' ');
      for(const term of [...detectedTerms(action.speech+' '+board),...actionTerms(action).map(item=>item.term)])if(!known.has(termKey(term)))found.add(termKey(term));
    }
    return [...found];
  }
  function capReason(actions,limits=LIMITS){
    const teaching=actions.filter(action=>action.kind!=='ask');
    if(teaching.length>limits.teachingActions)return 'action-cap';
    if(actions.filter(action=>action.speech).length>limits.sayEvents)return 'say-cap';
    if(actions.reduce((sum,action)=>sum+(action.board?.blocks?.length||0),0)>limits.boardBlocks)return 'board-cap';
    if(words(teaching.map(action=>action.speech).join(' ')).length>limits.teachingWords||words(actions.map(action=>action.speech).join(' ')).length>limits.words)return 'word-cap';
    if(actions.some(action=>action.kind==='ask'&&words(action.speech).length>limits.askWords))return 'check-in-cap';
    return null;
  }
  function turnIssues(actions,knownTerms=[],complete=false,contract={}){
    const issues=[];const reason=capReason(actions,contract.limits||LIMITS);if(reason)issues.push(reason);
    const fresh=newTerms(actions,knownTerms);
    if(fresh.length>1)issues.push('one new technical term per turn; use plain words for the others: '+fresh.join(', '));
    const declared=actions.flatMap(actionTerms),met=new Set(knownTerms.map(termKey)),earlierSentences=new Set();
    for(const term of fresh)if(!declared.some(item=>termKey(item.term)===term))issues.push('define and declare the new term '+term+' after its plain meaning');
    for(const action of actions){
      for(const term of newTerms([action],[...met]))if(!actionTerms(action).some(item=>termKey(item.term)===term))issues.push('define '+term+' in its first action, before later uses');
      if(actionTerms(action).length>1)issues.push('one new term per action and turn');
      for(const item of actionTerms(action)){
        const speech=key(action.speech),meaning=key(item.meaning),term=termKey(item.term);
        if(!meaning||words(meaning).length>18||!uniquePhrase(action.speech,item.meaning)||!uniquePhrase(action.speech,item.definedBy))issues.push('term meaning and definedBy must be exact unique spoken phrases');
        const nameAt=speech.indexOf(key(item.term));
        const requested=key(contract.studentRequest||'');
        const requestedName=new RegExp('(?:^| )'+key(item.term).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'s?(?: |$)').test(requested);
        if(!requestedName&&speech.indexOf(meaning)>(nameAt<0&&contract.scriptLanguage==='hi'?speech.indexOf(key(item.definedBy)):nameAt))issues.push('plain meaning comes before the technical term '+term);
      }
      const sentences=String(action.speech||'').match(/[^.!?।]+[.!?।]+|[^.!?।]+$/g)||[];
      for(const sentence of sentences){
        const normalized=key(sentence);
        if(words(sentence).length>=7&&earlierSentences.has(normalized)&&action.emphasis!=='recap')issues.push('this thought repeats an earlier explanation verbatim; add the missing reason or next connection instead');
        if(words(sentence).length>=7)earlierSentences.add(normalized);
      }
      if(sentences.some(sentence=>words(sentence).length>24))issues.push('use a shorter spoken sentence; at most 24 words, without speeding up');
      if(action.kind!=='ask'&&!action.rhetorical&&/\?/.test(action.speech))issues.push('put the one student question in the final ask; do not ask and answer it');
      if(action.kind==='ask'&&action.rhetorical)issues.push('an actual student task cannot be rhetorical; ask once and wait');
      if(/\b(?:great question|amazing|awesome|let us understand|let.s dive in|it is important to note|in conclusion|as you can see|firstly|secondly|thirdly|first of all)\b/i.test(action.speech))issues.push('remove praise, headings and lecture language');
      for(const block of action.board?.blocks||[]){
        if(block.type==='text'&&block.role!=='source_excerpt'&&block.style!=='equation'){
          const note=key(block.text);
          if(words(block.text).length>6||/[.!?](?:\s|$)/.test(block.text||''))issues.push('board text must be a keyword or compact working mark, not an explanatory sentence');
          if(/\b(?:must|should|because|means|will|would|need to|has to|is|are)\b/i.test(block.text||''))issues.push('keep the reason in voice; replace the board sentence with keywords or symbols');
          if(words(note).length>=3&&key(action.speech).includes(note))issues.push('do not repeat the board wording in speech; explain its meaning');
        }
        if(block.type==='text'&&block.style==='equation'&&/[=÷×+\/]/.test(block.text||'')){
          const equation=mathWords(block.text);
          // Explain a prior symbol if asked; do not recite a newly written
          // calculation or fraction, in either supported narration language.
          const decoding=actionTerms(action).some(item=>words(item.meaning).length>=3&&uniquePhrase(action.speech,item.meaning)&&!mathWords(item.meaning).includes(equation));
          if(equation&&!decoding&&(' '+mathWords(action.speech)+' ').includes(' '+equation+' '))issues.push('do not read the written equation aloud; say why the step works');
          const values=[...new Set((block.text.match(/\b\d+\b/g)||[]).map(mathWords))];
          const said=' '+mathWords(action.speech)+' ';
          if(/=/.test(block.text)&&/[+÷×]/.test(block.text)&&values.length>1&&values.every(value=>said.includes(' '+value+' '))&&/\b(?:adds? up|adding|plus|divided (?:by|into)|times|multiplied by|uses? (?:up|all)|in total|altogether)\b/i.test(action.speech))issues.push('explain the constraint instead of paraphrasing every value in the written calculation');
          if(/=/.test(block.text)&&sentences.some(sentence=>/^\s*(?:(?:so|now|and),?\s+)?(?:the\s+)?(?:rate|current|amount|count)\b[^.!?]{0,100}\b(?:equals|matches|is the same as)\b/i.test(sentence)))issues.push('a spoken equality repeats the equation; explain the reason for it instead');
        }
        if(block.type==='diagram'&&(block.commands||[]).some(command=>words(command.text).length>5))issues.push('keep diagram labels to short keywords');
      }
      if(/\bequal sharing works because\b/i.test(action.speech))issues.push('state the concrete fair-share constraint in everyday words, without a generic equal-sharing preamble');
      if(action.kind==='ask'){
        if(action.board?.blocks?.length||actionTerms(action).length)issues.push('the check-in must not add a board step or new term');
        if(!['predict','next_step','explain_back'].includes(action.checkIn?.type))issues.push('ask needs checkIn.type predict, next_step or explain_back');
        if(/does that make sense|understand\??$|any questions/i.test(action.speech))issues.push('ask for one concrete student move');
        const questionMarks=(action.speech.match(/\?/g)||[]).length;
        if(questionMarks>1||/\?\s*\S/.test(action.speech))issues.push('stop immediately after the student question');
        if(/\b(?:and|then)\s+(?:how|what|which|why|can you|could you)\b/i.test(action.speech))issues.push('ask for one student move, not two linked tasks');
        if(!action.checkIn?.smallerPrompt||words(action.checkIn.smallerPrompt).length>14)issues.push('ask needs one smaller concrete prompt of at most 14 words');
        if((String(action.checkIn?.smallerPrompt||'').match(/\?/g)||[]).length>1||/\b(?:and|then)\s+(?:how|what|which|why|can you|could you)\b/i.test(action.checkIn?.smallerPrompt||''))issues.push('smallerPrompt must ask for one smaller move, not two questions');
        if(/does that make sense|take your time|no rush|idk|the answer is/i.test(action.checkIn?.smallerPrompt||''))issues.push('smallerPrompt needs a smaller task, without its answer');
        if(key(action.checkIn?.smallerPrompt)===key(action.speech))issues.push('smallerPrompt must reduce the task, not repeat the question');
        const smaller=key(action.checkIn?.smallerPrompt);
        // These catch common rephrasings of the whole task. They cannot judge
        // every task's difficulty, so the prompt also requires a real subset.
        if(/\bhow many\b|\bcount\b/i.test(action.speech)&&/\bcount\b|\bhow many\b/.test(smaller)&&!(/\b(?:one|two|first|single|row|column|part)\b|\b[12]\b/.test(smaller)))issues.push('make the counting reminder smaller: point to one item or count a subset, not the same collection');
        if(/कितन[ाेी]|गिन[ोें]/u.test(action.speech)&&/कितन[ाेी]|गिन[ोें]/u.test(smaller)&&!/(?:^|\s)(?:एक|दो|पहल[ाेी]|पंक्ति|कतार|हिस्सा)(?:\s|$)/u.test(smaller))issues.push('make the Hindi counting reminder smaller: point to one item or count a subset, not the same collection');
        if(action.checkIn?.type==='explain_back'&&/\b(?:how did|what (?:step|method)|what makes you think)\b/i.test(action.speech)&&/\b(?:how|step|choose|chose|decide|decided)\b/.test(smaller)&&!(/\b(?:first|started|start|one|point)\b/.test(smaller)))issues.push('make the method reminder smaller: ask for just the first step or point to one helpful part');
        const taught=actions.slice(0,actions.indexOf(action)).map(item=>item.speech||'').join(' ');
        const gaveShare=/\b(?:one|two|three|four|five|[1-5])\s+(?:counter|dot|piece)s?\s+(?:in(?:to)?\s+)?(?:each|every)\b/i.test(taught)||/\bgive (?:each|every) (?:box|group) (?:one|two|three|four|five|[1-5]) (?:counter|dot|piece)s?\b/i.test(taught);
        const asksSameShare=/\bhow many\b[^?]*\b(?:in(?:side)?|within)\s+(?:just\s+)?(?:one|each|every|that(?: first)?|the first)\s+(?:box|group)\b/i.test(action.speech);
        if(gaveShare&&asksSameShare&&!/\b(?:more|another|next|extra|add|take|remove)\b/i.test(action.speech))issues.push('do not ask for the share you just stated; leave one additional tiny step for the learner');
      }
      for(const item of actionTerms(action))met.add(termKey(item.term));
    }
    if(complete&&contract.handoff==='continue'){if(!contract.allowContinue)issues.push('continue is not allowed');if(!actions.length||actions.some(action=>action.kind==='ask'||action.checkIn))issues.push('continue must have teaching only, without ask or checkIn');if(!contract.coherent&&contract.newIdeaCount!==undefined&&contract.newIdeaCount!==1)issues.push('continue requires exactly one declared new idea');}
    if(complete&&contract.handoff!=='continue'&&actions.at(-1)?.kind!=='ask')issues.push('every turn ends with one ask and yield');
    if(actions.filter(action=>action.kind==='ask').length>1||actions.slice(0,-1).some(action=>action.kind==='ask'))issues.push('nothing may follow the student check-in');
    // Natural teaching is reviewed semantically. Cosmetic sentence length,
    // jargon tags and compact-note preferences must not interrupt a sound explanation.
    // Keep the actual learner barrier, one task, hard budgets and continuation rules.
    const retained=contract.coherent?issues.filter(issue=>issue===reason||/^(?:continue |every turn ends|ask needs checkIn|the check-in must not|stop immediately|smallerPrompt must|smallerPrompt needs|an actual student task|put the one student question)/.test(issue)):issues;
    return [...new Set(retained)];
  }
  function fallbackCheckIn(actions,language='en'){
    const mark=actions.flatMap(action=>action.board?.blocks||[]).at(-1);
    if(language==='hi')return {id:'check_in_'+actions.length,kind:'ask',speech:mark?'इस आखिरी निशान का क्या मतलब है?':'अभी हमने जो देखा, उसे अपने शब्दों में कैसे बताओगे?',coordination:'together',emphasis:'gentle',terms:[],checkIn:{type:'explain_back',smallerPrompt:mark?'इसका एक हिस्सा चुनो जिसे तुम पहचानते हो।':'कौन सा हिस्सा हम साथ में देखें?'},board:null};
    const speech=mark?'What does this last mark tell us?':'Explain that last idea in your own words.';
    return {id:'check_in_'+actions.length,kind:'ask',speech,coordination:'together',emphasis:'gentle',terms:[],checkIn:{type:'explain_back',smallerPrompt:mark?'Point to one part you can name.':'Which part should we look at together?'},board:null};
  }
  class TurnGate{
    constructor(knownTerms=[],limits=LIMITS,language='en'){this.knownTerms=knownTerms;this.limits=limits;this.language=language;this.actions=[];this.ended=false;this.reason=null;}
    accept(action){
      if(this.ended)return false;
      const reason=capReason([...this.actions,action],this.limits);
      if(reason){this.reason=reason;return false;}
      this.actions.push(action);if(action.kind==='ask'){this.ended=true;this.reason='question';}return true;
    }
    finishContinue(allowContinue=false){
      if(!allowContinue||!this.actions.length||this.actions.some(action=>action.kind==='ask'||action.checkIn)||capReason(this.actions,this.limits))throw new Error('Invalid continue turn');
      this.ended=true;this.reason='continue';return this.actions.at(-1);
    }
    finish(reason='missing-yield'){
      if(!this.ended){this.actions.push(fallbackCheckIn(this.actions,this.language));this.ended=true;this.reason=this.reason||reason;}
      return this.actions.at(-1);
    }
  }
  // Engineering defaults; a delayed offer is never learner evidence.
  function offerAfterMs(checkIn={}){const fallback=checkIn.type==='explain_back'?2:checkIn.type==='next_step'?3:1;const n=Number.isFinite(checkIn.expectedSteps)?Math.max(1,checkIn.expectedSteps):fallback;return Math.max(9000,Math.min(30000,6000+1500*n));}
  class StudentWait{
    constructor(offer,delay=LIMITS.silenceMs,options={}){this.offer=offer;this.delay=delay;this.defaultDelay=delay;this.options=options;this.timer=null;this.used=false;this.pending=null;this.lastPen=-Infinity;}
    arm(prompt,checkIn={}){this.cancel();this.used=false;this.pending=prompt;this.delay=this.options.adaptive?.()?offerAfterMs(checkIn):this.defaultDelay;this.activity();}
    activity(kind='speech'){clearTimeout(this.timer);this.timer=null;if(kind==='pen')this.lastPen=Date.now();if(!this.pending||this.used)return;const fire=()=>{this.timer=null;if(this.options.adaptive?.()&&(this.options.writing?.()||Date.now()-this.lastPen<3000)){this.timer=setTimeout(fire,Math.max(50,3000-(Date.now()-this.lastPen)));return;}this.used=true;this.offer(this.pending);};this.timer=setTimeout(fire,this.delay);}
    cancel(){clearTimeout(this.timer);this.timer=null;this.pending=null;}
  }
  root.TutangoTeachingTurns={LIMITS,COHERENT_LIMITS,words,remainingLessonGoals,termKey,actionTerms,newTerms,turnIssues,capReason,fallbackCheckIn,TurnGate,StudentWait,offerAfterMs};
})(globalThis);
