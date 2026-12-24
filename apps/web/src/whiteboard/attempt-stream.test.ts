import {describe,expect,it} from 'vitest';
import {serverAttemptFrames} from './workspace-bridge';

const observation={
 version:1,id:'attempt-1',conceptId:'linear-equations',sessionId:'server-grant',occurredAt:'2026-12-24T10:00:00.000Z',
 provenance:{actor:'application',source:'server-checked-live-task',anchor:'task-1'},kind:'attempt',
 task:{itemId:'item-1',familyId:'family-1',objectives:['procedure'],novelty:'familiar',noveltyBasis:'authored-task-map',rubricId:'rubric-1'},
 support:{hints:'unknown',answerVisible:'unknown',feedbackAlreadyGiven:false,assistance:'unknown'},
 response:{text:'11',steps:[]},interpretation:{outcome:'correct',basis:'deterministic-check',reason:'Exact numeric response checked against the authored answer.'},
} as const;
const bytes=(value:string)=>new TextEncoder().encode(value);

describe('checked attempt stream',()=>{
 it('validates a split server evidence frame and replaces the grant with the local session',()=>{
  const reader=serverAttemptFrames('local-session','linear-equations');
  const frame=`event: evidence\ndata: ${JSON.stringify({observation})}\n\nevent: yield\ndata: {}\n\n`;
  const middle=Math.floor(frame.length/2);
  expect(reader.push(bytes(frame.slice(0,middle)))).toEqual([]);
  expect(reader.push(bytes(frame.slice(middle)))).toEqual([expect.objectContaining({id:'attempt-1',sessionId:'local-session',conceptId:'linear-equations'})]);
  expect(reader.finish()).toEqual([]);
 });
 it('rejects evidence from another concept or provenance',()=>{
  const wrongConcept=serverAttemptFrames('local-session','fractions');
  expect(()=>wrongConcept.push(bytes(`event: evidence\ndata: ${JSON.stringify({observation})}\n\n`))).toThrow(/did not match/);
  const wrongSource=serverAttemptFrames('local-session','linear-equations');
  expect(()=>wrongSource.push(bytes(`event: evidence\ndata: ${JSON.stringify({observation:{...observation,provenance:{...observation.provenance,source:"model"}}})}\n\n`))).toThrow();
 });
});
