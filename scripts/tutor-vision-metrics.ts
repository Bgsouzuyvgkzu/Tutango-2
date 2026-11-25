/** Reproducible prompt-size and lossless-review measurements; no provider request. */
import {writeFile,readFile} from 'node:fs/promises';
import {deepStrictEqual} from 'node:assert';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildLiveSystem} from '../services/api/src/whiteboard/live';
import {TutorActionSchema} from '../services/api/src/whiteboard/whiteboard-action';
import {compactReviewActions} from '../services/api/src/whiteboard/review-payload';
const main=process.argv[2],out=process.argv[3];
if(!main||!out)throw Error('Supply the full application root and output file.');
const load=(path:string)=>import(pathToFileURL(resolve(main,path)).href);
const [{compactWhiteboardSystemPrompt},{KiroExplanationPolicy},{KIRO_COMPACT_ACTION_FORMAT,WHITEBOARD_TURN_FORMAT},{NATURAL_EXPLANATION_POLICY},{WHITEBOARD_VECTOR_GUIDE}]=await Promise.all([
 load('server/services/whiteboard-live-prompt.ts'),load('src/shared/kiro-explanation-policy.ts'),
 load('server/services/whiteboard-turn-format.ts'),load('src/shared/tutor-explanation.ts'),load('src/shared/whiteboard-diagrams.ts'),
]);
const actions=[TutorActionSchema.parse({id:'sealed',kind:'say_write',speech:'Gas still has mass. The lid keeps it inside the bottle.',board:{blocks:[{type:'text',style:'note',text:'Sealed bottle: gas remains inside.\nTotal mass before = total mass after.',cue:{startAt:'Gas still has mass.',finishBy:'inside the bottle.'}}]}}),
 TutorActionSchema.parse({id:'application',kind:'ask',speech:'What changes if gas leaves this bottle?',checkIn:{type:'predict',smallerPrompt:'Track one gas particle.'}})];
const original=JSON.stringify(actions).length,compacted=JSON.stringify(compactReviewActions(actions)).length;
const events=process.argv[4]?JSON.parse(await readFile(process.argv[4],'utf8')):undefined;
const actual=events?.filter((event:any)=>event.event==='action').map((event:any)=>TutorActionSchema.parse(event.data.action));
const wire=actual?compactReviewActions(actual):undefined;
if(actual)deepStrictEqual(wire!.map(value=>TutorActionSchema.parse(value)),actual);
const metrics={compact:compactWhiteboardSystemPrompt('explain').length,persona:KiroExplanationPolicy.length,format:KIRO_COMPACT_ACTION_FORMAT.length,legacyFormat:WHITEBOARD_TURN_FORMAT.length,vector:WHITEBOARD_VECTOR_GUIDE.length,explanation:NATURAL_EXPLANATION_POLICY.length,workspaceSystem:buildLiveSystem({kiro:{prompt:true}}).length,reviewSample:{synthetic:true,original,compacted,reductionPercent:100*(original-compacted)/original},...(actual?{liveReviewPayload:{original:JSON.stringify(actual).length,compacted:JSON.stringify(wire).length,exactSchemaRoundTrip:true}}:{})};
await writeFile(out,JSON.stringify(metrics,null,2));console.info(JSON.stringify(metrics));
