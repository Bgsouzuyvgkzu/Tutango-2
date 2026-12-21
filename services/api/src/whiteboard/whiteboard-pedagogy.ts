import {SHORT_TEACHING_POLICY} from './whiteboard-short-policy.js';
import {explanationIssues} from './tutor-explanation';
import {turnIssues} from '@tutango/core';
import { diagramIssues } from '@tutango/core';
import {cueIssues,phraseRange,type SpokenCue} from '@tutango/core';
/** Research-to-behavior mapping and provenance: docs/WHITEBOARD-TEACHING-DESIGN.md. */
export const WHITEBOARD_TEACHING_POLICY = SHORT_TEACHING_POLICY + `
In circuits, distinguish conventional current from electron drift; Ohm's law assumes an ohmic component under fixed physical conditions.
Current is charge crossing a point per second, not the speed of individual charges. In a single-loop STEADY DC example, charge does not continue accumulating at a component, so the entering and leaving currents match. Do not say charge can never accumulate; switching transients and capacitors are different cases. Explain these assumptions before using them.
A resistor limits the steady amount passing each second around the WHOLE loop. Do not say it "slows the flow down" at the component; that encourages the very before/after depletion mistake we are fixing.
If entering and leaving currents briefly differ, charge redistribution changes the electric field and adjusts the currents toward a steady balance. Do not claim that any accumulated charge instantly stops all incoming current; the steady current can be nonzero.
Electrical signals and changes of field propagate at a finite speed. A small circuit responds very quickly, but a field does not extend instantly through the entire wire, nor does one electron cause an instantaneous response at a distant end. In a steady example the field has already been established. Name conventional current when drawing its arrows; electrons drift in the opposite direction in a metal.
An energy-delivery analogy is limited: electrons drift slowly, and energy transfer is mediated by the circuit's electromagnetic field. If you use trucks or packages, explain that limit in the SAME spoken thought, before continuing. Prefer the actual field doing work on charges and energy becoming heat. Do not describe each coulomb or electron returning empty, carrying literal parcels of energy, or needing to finish a loop before a lamp lights. A resistor transfers electrical energy into thermal energy; energy is conserved, not destroyed.
`;
export type BoardReference={targetId?:string;actionId?:string;blockIndex?:number};
export type TeachingAction = { id?:string; kind: string; speech: string; board?: { blocks: { type: string; style?:string; role?:string; text?: string; commands?: unknown[]; anchorTargetId?: string | null;cue?:SpokenCue|null;appendTo?:BoardReference|null }[] } | null; emphasis?: string;terms?:{term:string;meaning:string;definedBy:string}[];checkIn?:{type:'predict'|'next_step'|'explain_back';expectedSteps?:number;smallerPrompt:string}|null;focus?:(BoardReference & {at?:string})|null };
export type TeachingCheckOptions={followup:boolean;questionBudget:number;sceneIds?:string[];priorActions?:TeachingAction[];sourceTexts?:string[];requireCues?:boolean;shortTurn?:boolean;knownTerms?:string[];completeTurn?:boolean;scriptLanguage?:'en'|'hi';allowHindiEnglishMix?:boolean;studentRequest?:string;coherent?:boolean;limits?:import('@tutango/core').TurnLimits};
const wordsIn=(text:string)=>text.trim().split(/\s+/).filter(Boolean);
const normalized=(text:string)=>text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const verbatim=(text:string)=>text.normalize('NFC').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/\s+/g,' ').trim();
export function inspectTeachingPerformance(actions: TeachingAction[], options: TeachingCheckOptions) {
  const issues: string[] = [];
  if(options.coherent)issues.push(...explanationIssues([...(options.priorActions||[]),...actions],options.studentRequest));
  issues.push(...diagramIssues(actions.flatMap(action=>action.board?.blocks||[])));
  if (options.sceneIds && actions.some(action=>action.board?.blocks.some(block=>block.anchorTargetId && !options.sceneIds!.includes(block.anchorTargetId)))) issues.push('an anchor refers to an invented scene ID; use a self-contained diagram instead of an overlay');
  const earlier=[...(options.priorActions||[])];
  const resolve=(reference:BoardReference)=>{
    if(reference.targetId)return options.sceneIds?.includes(reference.targetId)?true:null;
    const candidates=earlier.filter(action=>action.id===reference.actionId);
    return candidates.length===1?candidates[0].board?.blocks[reference.blockIndex||0]||null:null;
  };
  for(const action of actions){
    if(options.scriptLanguage){for(const text of [action.speech,action.checkIn?.smallerPrompt??'']){if(options.scriptLanguage==='hi'&&!options.allowHindiEnglishMix&&/[a-z]/i.test(text))issues.push('Hindi speech must not contain Latin-script words');if(/\p{L}/u.test(text.replace(/[\p{Script=Latin}\p{Script=Devanagari}]/gu,'')))issues.push('Only English and Hindi speech are supported');}}
    const sentences=Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(action.speech),part=>part.segment);
    if(/\b(?:denominator|bottom(?: number)?)\b[^.!?]{0,24}\b(?:counts? (?:the )?cuts?|is (?:the )?number of cuts?)\b/i.test(action.speech)&&!/\b(?:does not|doesn't) count\b/i.test(action.speech))issues.push('a denominator counts equal parts of one whole, not the number of cutting operations; correct that claim');
    if(sentences.some(sentence=>/\bboil(?:ing)?\b[^.!?]{0,120}\ball molecules\b[^.!?]{0,55}\bfast(?: enough)?\b/i.test(sentence)&&!/\b(?:not all|does not|doesn't|incorrect|wrong)\b/i.test(sentence)))issues.push('boiling does not make all molecules fast enough; explain vapor bubbles forming throughout the liquid when vapor pressure matches external pressure');
    if(sentences.some(sentence=>/\bmolecules (?:at (?:the )?top|at (?:the )?surface) (?:have|are given) more (?:kinetic )?energy than (?:the )?(?:rest|others)\b/i.test(sentence)&&!/\b(?:not all|do not|don't|incorrect|wrong)\b/i.test(sentence)))issues.push('surface molecules are not all more energetic than the rest; some molecules near the surface have enough energy to escape');
    if(/\b(?:electric )?current (?:measures|is|means) (?:the )?(?:speed of (?:the )?(?:charges|electrons)|how fast (?:the )?(?:charges|electrons) (?:move|travel))/i.test(action.speech))issues.push('current counts charge per second; it is not individual charge speed');
    if(/\b(?:part|component|resistor|resistance)\b[^.!?]{0,65}\bslows? (?:the )?flow(?: down)?\b/i.test(action.speech)&&!/(?:doesn.t|does not|mistak|wrong|mix this up)/i.test(action.speech))issues.push('a resistor limits the steady amount passing each second throughout the loop; do not imply flow slows only at the component');
    const circuitContext=earlier.map(item=>item.speech).join(' ')+' '+action.speech;
    if(/\b(?:charges|electrons)\b[^.!?]{0,65}\b(?:cannot|can\x27t)\b[^.!?]{0,65}\b(?:pile up|accumulate|build up)\b/i.test(action.speech)&&!/(?:steady|settled|transient|capacitor|not indefinitely)/i.test(circuitContext))issues.push('qualify charge accumulation with the steady-circuit assumption');
    const aboutCircuit=/\b(?:circuit|resistor|electron|coulomb|voltage)\b/i.test(circuitContext);
    if(aboutCircuit&&/\b(?:accumulat(?:e|ed|ing)|builds? up|piles? up)\b[^.!?]{0,160}\b(?:instantly|immediately) stop\b/i.test(action.speech)&&!/(?:not|never|won't|wouldn't) (?:instantly|immediately) stop/i.test(action.speech))issues.push('charge redistribution adjusts the field and currents; it does not instantly stop every incoming current');
    const instantaneousField=/\b(?:electric(?:al)?|electromagnetic) (?:field|signal)\b[^.!?]{0,50}\b(?:extends?|spreads?|propagates?|travels?|reaches?)\b[^.!?]{0,90}\b(?:instantly|instantaneously)\b/i;
    const instantaneousDistantCharge=/\b(?:electron|charge)\b[^.!?]{0,180}\b(?:instantly|instantaneously)\b[^.!?]{0,90}\b(?:other|opposite|far) end\b/i;
    if(aboutCircuit&&sentences.some(sentence=>(instantaneousField.test(sentence)||instantaneousDistantCharge.test(sentence))&&!/\b(?:does not|doesn't|never|cannot|can't|not instantly)\b/i.test(sentence)))issues.push('field changes and electrical signals propagate at a finite speed; do not teach instantaneous action across a circuit');
    if(aboutCircuit&&/\b(?:trucks?|packages?|parcels?)\b/i.test(action.speech)&&!/\b(?:electric|electromagnetic|electrical) field\b/i.test(action.speech))issues.push('limit the energy-delivery analogy in this same thought: slow electron drift and the field doing work');
    if(aboutCircuit&&/\b(?:each|every) (?:coulomb|electron|charge carrier)\b[^.!?]{0,260}\breturns? empty\b/i.test(action.speech))issues.push('do not teach charge carriers as returning empty energy containers; explain potential difference and field work');
    const blocks=action.board?.blocks||[];
    if(/\bshaded\b/i.test(action.speech)&&blocks.some(block=>block.type==='diagram'&&!('appendTo' in block&&block.appendTo)&&block.commands?.some(command=>!!command&&typeof command==='object'&&'kind' in command&&command.kind==='rect'))&&
      !blocks.some(block=>block.commands?.some(command=>!!command&&typeof command==='object'&&'fill' in command&&typeof command.fill==='string'&&!['none','transparent',''].includes(command.fill))))issues.push('shaded rectangles need a visible fill, not only colored outlines');
    issues.push(...cueIssues(action.speech,blocks));
    if(options.requireCues&&['say_write','say_draw'].includes(action.kind)&&blocks.some(block=>!block.cue))issues.push('every spoken board block needs a startAt/finishBy cue from this speech');
    if(options.requireCues&&action.id&&earlier.some(prior=>prior.id===action.id))issues.push('each teaching action needs a unique id');
    if(blocks.some(block=>block.cue)&&!['say_write','say_draw'].includes(action.kind))issues.push('spoken cues need an action with both speech and board work');
    if(action.focus){
      if(!resolve(action.focus))issues.push('focus must refer to one real earlier block or visible scene object');
      if(action.focus.at&&!phraseRange(action.speech,action.focus.at))issues.push('focus at must be a unique phrase actually spoken in this thought');
    }
    if(!options.coherent&&sentences.some(sentence=>wordsIn(sentence).length>60))issues.push('a run-on sentence needs rewriting at natural sentence boundaries; do not cut it into word-count fragments');
    if(/\\(?:frac|text|begin|sqrt)\b|\*\*|^\s*(?:[-*]\s|#{1,3}\s)/m.test(action.speech))issues.push('speech must be spoken language, not markup or a list read aloud');
    for(const block of blocks){
      if(block.appendTo){
        const target=resolve(block.appendTo);
        if(block.type!=='diagram'||!target||(target!==true&&target.type!=='diagram'))issues.push('appendTo must refer to one real earlier diagram');
      }
      const note=block.text?.trim()||'',count=wordsIn(note).length;
      if(block.role==='source_excerpt'){
        if(count>100||!note||!options.sourceTexts?.some(source=>verbatim(source).includes(verbatim(note))))issues.push('source_excerpt must be a short exact excerpt of a supplied source');
      }else if(block.type==='text'){
        if(!options.coherent&&count>28)issues.push('board prose is too dense; keep a compact mark and explain its reasoning in speech');
        if(!options.coherent&&count>=14&&normalized(action.speech).includes(normalized(note))&&count>wordsIn(action.speech).length*.7)issues.push('speech repeats the board; explain why the mark matters instead of reading it');
      }
      if(!options.coherent&&block.type==='diagram'&&block.commands?.some(command=>!!command&&typeof command==='object'&&'text' in command&&typeof command.text==='string'&&wordsIn(command.text).length>12))issues.push('diagram labels must name parts briefly; keep the explanation in speech');
    }
    earlier.push(action);
  }
  const speech = actions.map(item => item.speech || '').join(' ');
  const words = speech.trim().split(/\s+/).filter(Boolean).length;
  if (!options.coherent&&/\b(?:draw (?:a |the )?connections?|recall this|understand this|use the sentence that mentions|you already (?:know|understand)|as you (?:already )?understood)\b/i.test(speech)) issues.push('generic or presumptuous teaching');
  if (options.shortTurn) issues.push(...turnIssues([...(options.priorActions||[]),...actions],options.knownTerms||[],Boolean(options.completeTurn),{scriptLanguage:options.scriptLanguage,studentRequest:options.studentRequest,coherent:options.coherent,limits:options.limits}));
  if (!options.shortTurn && !options.followup && (words < 220 || actions.length < 8)) issues.push('a substantial explanation is missing');
  const asks = actions.filter(item => item.kind === 'ask');
  if (asks.length > options.questionBudget || asks.length > 1 || (asks.length && actions.at(-1)?.kind !== 'ask')) issues.push('question budget or response barrier violated');
  if (!options.shortTurn && !options.followup && !actions.some(item => item.emphasis === 'example')) issues.push('missing worked example');
  if (!options.shortTurn && !options.followup && !actions.some(item => item.board?.blocks.some(block => block.type === 'text' || block.commands?.length))) issues.push('missing visible teaching');
  return { issues, words, acceptable: !issues.length };
}

export function whiteboardTimeoutMs(value: unknown = process.env.AI_WHITEBOARD_TIMEOUT_MS) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 30_000 ? Math.min(180_000, number) : 90_000;
}
