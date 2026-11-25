import {copyFile,readFile,writeFile} from 'node:fs/promises';
import {turnIssues,type ShortAction} from '@tutango/core';
const dir='outputs/live-integration';
const batch=JSON.parse(await readFile(dir+'/teacher-output.json','utf8'));
const selected=JSON.parse(await readFile(dir+'/teacher-output-selected.json','utf8'));
if(selected.results.some((r:{error?:string})=>r.error))throw new Error('The selected provider check failed.');
await copyFile(dir+'/teacher-output.json',dir+'/teacher-output-before-repetition-fix.json');
for(const replacement of selected.results){
  const index=batch.results.findIndex((r:{scenario:string})=>r.scenario===replacement.scenario);
  if(index<0)batch.results.push(replacement);else batch.results[index]=replacement;
}
batch.originalBatchRecordedAt=batch.generatedAt;
batch.generatedAt=new Date().toISOString();
batch.assemblyNote='Six real responses; the numerical example was refreshed separately after its repetitive explanation was corrected. Other five responses are retained from the preceding batch. Raw responses are not edited.';
for(const result of batch.results){
  if(result.error)throw new Error(result.scenario+': '+result.error);
  const issues=turnIssues(result.actions,[],true);
  if(issues.length)throw new Error(result.scenario+': '+issues.join('; '));
  result.issues=issues;
}
await writeFile(dir+'/teacher-output.json',JSON.stringify(batch,null,2));
const lines=['# Actual Tutango teaching examples — 5 October 2026','',
  'These are real OmniRoute/Gemini responses to synthetic learner scenarios. Speech is unchanged. The compact JSON below omits renderer defaults; full actions, vector geometry, speech cues, term definitions and terminal events are in [teacher-output.json](teacher-output.json). The numerical example was refreshed after the final repetition fix; the other five come from the immediately preceding batch.','',
  '| Scenario | Spoken words | Say events including ask | Board blocks | New terms | Student move | First valid action |',
  '| --- | ---: | ---: | ---: | ---: | --- | ---: |'];
for(const result of batch.results){
  const end=result.events.find((event:{event:string})=>event.event==='yield').data;
  const actions=result.actions as ShortAction[];
  lines.push(`| ${result.scenario} | ${end.meta.words} | ${actions.length} | ${actions.reduce((n,a)=>n+(a.board?.blocks.length??0),0)} | ${end.meta.newTerms.length} | ${end.meta.checkInType} | ${(result.firstActionMs/1000).toFixed(2)} s |`);
}
lines.push('','These are generation timings, not seconds of actual speech. Browser waveform measurements and interrupted delivery are in the integration report.','');
for(const result of batch.results){
  lines.push('## '+result.scenario,'','Student instruction/reply: '+result.instruction,'','```json');
  const actions=(result.actions as ShortAction[]).map(action=>({id:action.id,kind:action.kind,speech:action.speech,
    ...(action.board?{board:{blocks:action.board.blocks.map(b=>({type:b.type,...(b.text?{text:b.text}:{}),...(b.title?{title:b.title}:{}),...(b.appendTo?{appendTo:b.appendTo}:{}),...(b.commands?.length?{commands:b.commands}:{}),cue:b.cue}))}}:{}),
    ...(action.terms?.length?{terms:action.terms}:{}),...(action.checkIn?{checkIn:action.checkIn}:{})}));
  const end=result.events.find((event:{event:string})=>event.event==='yield').data;
  lines.push(JSON.stringify({actions,yield:{reason:end.reason,handoff:end.handoff,checkIn:end.checkIn}},null,2),'```','');
}
lines.push('## Honest review','',
  '- The simple concept keeps the same rectangle, fills the colored region and appends the new cut. It asks for one shaded count. It still starts by describing the picture; that is useful orientation, but the second beat must carry the reason rather than become picture narration throughout a lesson.',
  '- The numerical example now gives the setup, shows a partial distribution, explains why leftovers matter and leaves the next move to the learner. The earlier version repeated “use every counter” in two actions. It uses a second drawing of the same case rather than moving existing counters; a future renderer can animate redistribution more directly.',
  '- The circuit example avoids the earlier “slows the flow down” phrasing and declares only resistor. “Amount would keep piling up” and “ten items” are still less natural than a person pointing at the circuit. A terminology dictionary and targeted physics checks cannot certify every paraphrase or every new school topic.',
  '- The correct reply advances one small step. The wrong reply asks only how the learner got five and waits. The idk reply works one tiny part and leaves the following count open; it does not give the share of four.',
  '- All six finish with one ask and a terminal yield; none recites its whole written equation. All pass the current structural, jargon and readback checks. These checks do not prove human naturalness or student comprehension.','');
await writeFile(dir+'/teacher-examples.md',lines.join('\n'));
console.info(JSON.stringify({examples:batch.results.length,issues:0,artifact:dir+'/teacher-examples.md'}));
