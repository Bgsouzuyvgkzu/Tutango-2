import {describe,it,expect} from 'vitest';
import {TutorActionSchema} from './whiteboard-action';
import {compactReviewActions,REVIEW_ACTION_DEFAULTS} from './review-payload';
describe('lossless review payload compaction',()=>{
 it('restores exactly the same schema values without dropping facts, geometry or assessment',()=>{
  const actions=[
   TutorActionSchema.parse({id:'meaning',kind:'say_write',speech:'The trapped gas still has mass.',focus:null,board:{blocks:[{type:'text',text:'Closed bottle: gas stays inside',cue:{startAt:'The trapped',finishBy:'has mass'},color:'orange'}]}}),
   TutorActionSchema.parse({id:'diagram',kind:'say_draw',speech:'The lid keeps the gas inside.',board:{blocks:[{type:'diagram',preferredWidth:650,commands:[{kind:'rect',x:.1,y:.2,w:.7,h:.6},{kind:'text',text:'Gas stays inside'}],customEvidence:{id:'source-1',condition:'sealed'},appendTo:null}]}}),
   TutorActionSchema.parse({id:'question',kind:'ask',speech:'What changes when the lid opens?',board:null,checkIn:{type:'predict',smallerPrompt:'Track one gas particle.'}}),
   TutorActionSchema.parse({id:'empty-ink',kind:'say',speech:'The bottle remains closed.',board:{blocks:[]}}),
  ];
  const before=JSON.stringify(actions),wire=compactReviewActions(actions);
  expect(wire.map(value=>TutorActionSchema.parse(value))).toEqual(actions);
  expect(JSON.stringify(wire).length).toBeLessThan(before.length);
  expect(JSON.stringify(actions)).toBe(before);
  expect(REVIEW_ACTION_DEFAULTS.block).toMatchObject({preferredWidth:520,preferredHeight:220,role:'note'});
 });
 it('preserves exact source excerpts, unknown extension fields and nondefault dimensions',()=>{
  const action=TutorActionSchema.parse({id:'source',kind:'say_write',speech:'This is one visitor’s account.',pendingEvidence:{help:'guided',notMastery:true},board:{blocks:[{type:'text',style:'note',role:'source_excerpt',text:'The city was rich and peaceful.',preferredHeight:300,anchorTargetId:null}]}});
  expect(TutorActionSchema.parse(compactReviewActions([action])[0])).toEqual(action);
 });
});
