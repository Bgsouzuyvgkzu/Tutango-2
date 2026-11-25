import {z} from 'zod';
import {inspectTeachingPerformance,type TeachingCheckOptions} from './whiteboard-pedagogy.js';
import {circuitCommands} from '@tutango/core';
import {phraseRange,cueIssues} from '@tutango/core';
import {cleanActionSpeech,newTerms,termKey} from '@tutango/core';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const textStyles = new Set(['heading','subheading','body','note','equation','label']);
function visiblyWorkedSentence(action:Record<string,unknown>) {
  if(!['say_write','say_draw'].includes(String(action.kind))||typeof action.speech!=='string'||!object(action.board)||!Array.isArray(action.board.blocks))return false;
  const speech=action.speech;
  if(!/\b(?:because|means|describ\w*|compare\w*|contrast\w*|represents|refers|shows|using)\b/i.test(speech))return false;
  const clean=(text:string)=>text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const notes=clean(action.board.blocks.filter(object).map(block=>typeof block.text==='string'?block.text:'').join(' '));
  const quoted=[...speech.matchAll(/(?:^|[\s:])(['"])([^'"\n]{8,160})\1/g)].map(match=>match[2]);
  quoted.push(...[...speech.matchAll(/[“‘]([^”’\n]{8,160})[”’]/g)].map(match=>match[1]));
  return quoted.some(text=>text.trim().split(/\s+/).length>=3&&notes.includes(clean(text)));
}

const BoardReferenceSchema=z.object({
  targetId:z.string().min(1).max(180).optional(),
  actionId:z.string().min(1).max(120).optional(),
  blockIndex:z.number().int().min(0).max(11).optional().default(0),
}).refine(value=>Boolean(value.targetId)!==Boolean(value.actionId),'Use targetId OR an earlier actionId');
const CueSchema=z.object({startAt:z.string().min(1).max(120),finishBy:z.string().min(1).max(120)});
export const PlanSchema = z.object({
  response: z.string().optional().default(''),
  blocks: z.array(z.object({
    type: z.enum(['text','diagram']),
    style: z.enum(['heading','subheading','body','note','equation','label']).optional().default('body'),
    text: z.string().optional().default(''),
    role:z.enum(['note','worked_step','source_excerpt']).optional().default('note'),
    cue:CueSchema.optional().nullable(),
    appendTo:BoardReferenceSchema.optional().nullable(),
    preferredWidth: z.number().finite().optional().default(520),
    preferredHeight: z.number().finite().optional().default(220),
    title: z.string().optional().default(''),
    anchorTargetId: z.string().optional().nullable(),
    anchorBox: z.object({x:z.number().finite(),y:z.number().finite(),w:z.number().finite().positive(),h:z.number().finite().positive()}).passthrough().optional().nullable(),
    anchorSide: z.enum(['auto','right','below','above','left']).optional().default('auto'),
    commands: z.array(z.record(z.string(),z.unknown())).optional().default([]),
  }).passthrough()).default([]),
}).passthrough();

export const TutorActionSchema = z.object({
  rhetorical:z.boolean().optional(),
  id: z.string().optional().default('action'),
  kind: z.enum(['say','say_write','say_draw','write','draw','ask']),
  speech: z.string().max(1600).optional().default(''),
  board: PlanSchema.nullable().optional(),
  coordination: z.enum(['speech_leads','board_leads','together']).optional().default('together'),
  emphasis: z.enum(['normal','gentle','key','example','recap']).optional().default('normal'),
  terms:z.array(z.object({term:z.string().min(1).max(80),meaning:z.string().min(1).max(180),definedBy:z.string().min(1).max(120)})).max(8).optional().default([]),
  checkIn:z.object({type:z.enum(['predict','next_step','explain_back']),expectedSteps:z.number().int().min(1).max(64).optional(),smallerPrompt:z.string().min(1).max(180)}).optional().nullable(),
  focus:BoardReferenceSchema.safeExtend({at:z.string().min(1).max(120).optional()}).optional().nullable(),
}).passthrough();

/** Correct unambiguous format variations only. Geometry and unknown types must still validate. */
export function normalizeActionFields(candidate: unknown,knownTerms:string[]=[]): unknown {
  if (!object(candidate)) return candidate;
  const action = {...candidate};
  if(typeof action.focus==='string')delete action.focus; // A sentence is not a board reference.
  if(Array.isArray(action.terms)&&typeof action.speech==='string'){
    const speech=action.speech;
    const exact=(phrase:unknown):phrase is string=>typeof phrase==='string'&&Boolean(phrase.trim())&&speech.indexOf(phrase)>=0&&speech.indexOf(phrase)===speech.lastIndexOf(phrase);
    action.terms=action.terms.map(value=>{
      if(!object(value)||typeof value.term!=='string')return value;
      const item={...value};
      if(item.meaning===undefined&&typeof item.plainMeaning==='string')item.meaning=item.plainMeaning;
      if(exact(item.meaning)&&exact(item.definedBy))return item;
      const name=value.term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const direct=new RegExp('(?:^|[.!?।]\\s+)((?:(?:a|an|the)\\s+)?'+name+'\\s+(?:is|means|names|describes|represents|refers to)\\s+)([^.!?।]+)','iu').exec(speech);
      if(direct){
        const meaning=direct[2].trim(),definedBy=direct[1].trim();
        if(meaning.split(/\s+/).length<=18&&exact(meaning)&&exact(definedBy))return {...item,meaning,definedBy};
      }
      const naming=new RegExp('(?:is what we call|we call (?:that|this)|(?:is |which is |we )?called)\\s+(?:(?:a|an|the)\\s+)?'+name+'(?=[.,!?।]|$)','iu').exec(speech)
        ??new RegExp('(?:that|this) is\\s+(?:(?:a|an|the)\\s+)?'+name+'(?=[.,!?।]|$)','iu').exec(speech)
        ??new RegExp('(?:इसे|इसको)\\s*हम\\s*(?:कहते|लिखते)\\s*हैं\\s*'+name+'(?=[.,!?।]|$)','u').exec(speech);
      if(!naming)return item;
      const prefix=speech.slice(0,naming.index).trim();
      const clauses=prefix.split(/[.!?।]+|\s+[—–]\s+/u).map(part=>part.trim()).filter(Boolean);
      const fromMetadata=exact(item.definedBy)&&speech.indexOf(item.definedBy)+item.definedBy.length<=naming.index?item.definedBy:undefined;
      const last=clauses.at(-1);
      const antecedent=last&&/^(?:that|this|it)\b/i.test(last)&&last.split(/\s+/).length<=4?clauses.at(-2):last;
      const meaning=fromMetadata??antecedent;
      if(meaning&&meaning.split(/\s+/).length<=18&&exact(meaning)&&exact(naming[0]))return {...item,meaning,definedBy:naming[0]};
      return item;
    });
  }
  // A declaration for a name absent from both speech and ink is stray metadata, not introduced vocabulary.
  // Keep the teaching content unchanged; names that ARE used still require a grounded definition.
  if(Array.isArray(action.terms)&&typeof action.speech==='string'){
    const board=object(action.board)&&Array.isArray(action.board.blocks)?JSON.stringify(action.board.blocks):'';
    const text=(action.speech+' '+board).normalize('NFC').toLowerCase();
    action.terms=action.terms.filter(item=>!object(item)||typeof item.term!=='string'||new RegExp('(?:^|[^\\p{L}\\p{N}])'+item.term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'s?(?:$|[^\\p{L}\\p{N}])','u').test(text));
  }
  const aliases: Record<string,string> = {talk:'say',speak:'say',narrate:'say',talk_write:'say_write',speak_write:'say_write',talk_draw:'say_draw',speak_draw:'say_draw'};
  if (typeof action.kind === 'string' && aliases[action.kind]) action.kind = aliases[action.kind];
  for (const key of ['id','speech','coordination','emphasis']) if (action[key] === null) delete action[key];
  // Preserve an explicit spoken definition when the provider omitted ONLY its metadata.
  // This does not add a definition, change teaching content or infer learner knowledge.
  if(typeof action.speech==='string'&&(!Array.isArray(action.terms)||!action.terms.length)){
    const match=/\b(?:is what we call|we call (?:that|this)|which we call)\s+(?:(?:a|an|the)\s+)?([\p{L}-]+(?:\s[\p{L}-]+)?)(?=[.,!?])/iu.exec(action.speech);
    if(match){
      const meaning=action.speech.slice(0,match.index).trim().replace(/[.!?]$/,'').split(/[.!?]\s+/).at(-1)?.trim()??'';
      const term=match[1].trim();
      const fresh=newTerms([{...action,terms:[]} as any],knownTerms);
      if(meaning&&meaning.split(/\s+/).length<=18&&fresh.length===1&&fresh[0]===termKey(term))
        action.terms=[{term,meaning,definedBy:match[0]}];
    }
  }
  if (!object(action.board)) return action;
  const board = {...action.board};
  if (board.response === null) delete board.response;
  if (Array.isArray(board.blocks)) board.blocks = board.blocks.map(value=>{
    if (!object(value)) return value;
    const block = {...value};
    // The model occasionally emits type=equation rather than type=text/style=equation.
    // Both represent exactly the same text; this must not end a streamed explanation.
    if (typeof block.type === 'string' && textStyles.has(block.type)) {
      const style=block.type;block.type='text';block.style=style;
    } else if (block.type === 'drawing' || block.type === 'visual') block.type='diagram';
    if(block.type==='diagram'&&block.schematic)block.commands=circuitCommands(block.schematic);
    for (const key of ['style','text','preferredWidth','preferredHeight','title','anchorSide','commands']) if (block[key] === null) delete block[key];
    return block;
  });
  // If a model ends one cue after the next mark's valid start, finish that
  // earlier mark immediately before the next cue. Both phrases stay grounded
  // in unchanged speech; no facts, diagram geometry or learner words are edited.
  if(typeof action.speech==='string'&&Array.isArray(board.blocks)&&board.blocks.length>1){
    const blocks=board.blocks.filter(object),speech=action.speech,words=speech.trim().split(/\s+/);
    const ranges=blocks.map(block=>object(block.cue)&&typeof block.cue.startAt==='string'&&typeof block.cue.finishBy==='string'?{start:phraseRange(speech,block.cue.startAt),end:phraseRange(speech,block.cue.finishBy)}:null);
    if(ranges.every(range=>range?.start&&range.end)){
      for(let index=0;index<blocks.length-1;index++){
        const current=ranges[index]!,next=ranges[index+1]!;
        if(current.end!.end<=next.start!.start||next.start!.start<=current.start!.start)continue;
        let finishBy='';
        for(let length=1;length<=Math.min(10,next.start!.start-current.start!.start);length++){
          const phrase=words.slice(next.start!.start-length,next.start!.start).join(' ');
          if(phrase.length<=120&&phraseRange(speech,phrase)){finishBy=phrase;break;}
        }
        if(finishBy){const cue=blocks[index].cue as Record<string,unknown>;blocks[index].cue={...cue,finishBy};}
      }
      if(!cueIssues(speech,blocks as any).length)board.blocks=blocks;
    }
  }
  action.board = board;
  // A worked original sentence can be present even when the model omits its
  // pacing tag. Match the spoken example to visible work and its explanation;
  // never stop a complete English lesson solely for that missing cosmetic tag.
  if((!action.emphasis||action.emphasis==='normal')&&visiblyWorkedSentence(action))action.emphasis='example';
  return action;
}

export function validateStreamAction(candidate: unknown, options: Omit<TeachingCheckOptions,'followup'> & {sceneIds:string[];draftOnly?:boolean}) {
  const met=[...(options.knownTerms||[]),...newTerms(options.priorActions||[],options.knownTerms||[])];
  let normalized=normalizeActionFields(candidate,met);
  if(options.coherent&&object(normalized)){
    const fields={...normalized};
    // Definitions live in the explanation, not in optional timing tags.
    if(Array.isArray(fields.terms))fields.terms=fields.terms.filter(item=>object(item)&&['term','meaning','definedBy'].every(key=>typeof item[key]==='string'&&(item[key] as string).length>0&&(item[key] as string).length<=(key==='term'?80:key==='meaning'?180:120)));
    // The renderer has a speech-relative fallback schedule. Remove bad timing
    // metadata without changing ink or spoken meaning, rather than regenerating facts.
    if(object(fields.board)&&Array.isArray(fields.board.blocks)&&typeof fields.speech==='string'&&cueIssues(fields.speech,fields.board.blocks as any).length){
      fields.board={...fields.board,blocks:fields.board.blocks.map(block=>{if(!object(block))return block;const {cue,...rest}=block;return rest;})};
    }
    normalized=fields;
  }
  const action = cleanActionSpeech(TutorActionSchema.parse(normalized),options.scriptLanguage);
  // Buffered drafts are never played. Their meaning, geometry and pacing are
  // checked together after review, before any learner-facing action is emitted.
  if(options.draftOnly)return action;
  const check = inspectTeachingPerformance([action], {followup:true,...options});
  if (!check.acceptable) throw new Error(check.issues.join('; '));
  if (['say','say_write','say_draw','ask'].includes(action.kind) && !action.speech.trim()) throw new Error('A spoken thought needs speech');
  if (['write','draw','say_write','say_draw'].includes(action.kind) && !action.board?.blocks.length) throw new Error('A visible thought needs board work');
  if (action.board?.blocks.some(block=>block.type==='text' && !block.text.trim())) throw new Error('A text block needs readable text');
  if (action.board && action.board.blocks.length > 12) throw new Error('Use at most twelve compact blocks in one thought');
  if (action.board?.blocks.some(block=>block.text.length > 900 || block.title.length > 120)) throw new Error('Board notes are too long; keep narration in speech');
  if (action.board?.blocks.some(block=>block.anchorBox && (block.anchorBox.x<0 || block.anchorBox.y<0 || block.anchorBox.x+block.anchorBox.w>1 || block.anchorBox.y+block.anchorBox.h>1))) throw new Error('Anchor boxes must stay within the normalized board');
  return action;
}

/** A candidate is repaired before exposure. Never replay earlier actions or accept an unvalidated repair. */
export async function validateOrRepairAction<T>(candidate: unknown, options: {
  validate:(candidate:unknown)=>T;
  repair:(candidate:unknown,reason:string)=>Promise<unknown>;
  budget:{used:number;limit:number};
  signal:AbortSignal;
}):Promise<T> {
  options.signal.throwIfAborted();
  try {return options.validate(candidate);} catch (error) {
    if (options.budget.used >= options.budget.limit) throw error;
    options.budget.used++;
    const reason = error instanceof z.ZodError ? error.issues.map(item=>`${item.path.join('.')}: ${item.message}`).join('; ') : error instanceof Error ? error.message : 'Invalid action';
    const repaired = await options.repair(candidate,reason);
    options.signal.throwIfAborted();
    return options.validate(repaired);
  }
}
