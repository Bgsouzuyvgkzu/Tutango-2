import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {COHERENT_LIMITS,createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {explanationFocus,explanationIssues,NATURAL_EXPLANATION_POLICY} from './tutor-explanation';
import {validateStreamAction} from './whiteboard-action';
import {buildLiveSystem,streamLiveTurn,type LiveRequest} from './live';
import {KIRO_REVIEW_POLICY} from './kiro-review';
import {newKiroTurnState} from './kiro-state';

afterEach(()=>vi.unstubAllGlobals());
const valid={id:'meaning',kind:'say_write',speech:'The lid keeps the gas inside. So weighing the closed bottle includes the liquid and the gas together.',
 board:{blocks:[{type:'text',style:'note',text:'Weigh the closed bottle, including the trapped gas'}]}};
const broken={...valid,board:{blocks:[{type:'text',style:'note',text:'Sealed bottle: mass in = mass out'}]}};
const respond=(value:unknown)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}]}),{headers:{'content-type':'application/json'}});
const target=topicTarget('Chemistry','Mass and system boundaries',9);
const recordings=JSON.parse(readFileSync('tests/fixtures/kiro/screenshot-explanation-regressions.json','utf8'));
const input:LiveRequest={grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction:'I mixed two things in a sealed bottle and saw gas bubbles. Explain each link, no quiz.',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[]}};

describe('readable reasoning rather than compressed slogans',()=>{
 it('reproduces the exact probability screenshot regression from immutable saved output',()=>{
  expect(explanationIssues(recordings.probability).join(' ')).toContain('opaque probability slogan');
 });
 it('reproduces all three chemistry failures from the saved response',()=>{
  const issues=explanationIssues(recordings.chemistry).join(' ');
  expect(issues).toContain('before and after');expect(issues).toContain('new gas molecules');expect(issues).toContain('need not move');
 });
 it('checks diagram labels as well as speech and board notes',()=>{
  expect(explanationIssues([{speech:'The bottle is sealed.',board:{blocks:[{type:'diagram',commands:[{kind:'text',text:'mass in = mass out'}]}]}}])).toHaveLength(1);
 });
 it('rejects the new observed assumption errors without rejecting scoped explanations',()=>{
  expect(explanationIssues([{speech:'Coin has no memory: each toss is physically independent.'}]).join(' ')).toContain('separate assumptions');
  expect(explanationIssues([{speech:'Gas bubbles appear when existing atoms regroup into new molecules.'}]).join(' ')).toContain('Bubbles alone');
  expect(explanationIssues([{speech:'If the tosses are fair and independent, tails still has a one-half chance.'},{speech:'In this reaction, existing atoms regroup into new gas molecules.'}])).toEqual([]);
  expect(explanationIssues([{speech:'The coin has identical faces, so the chance of tails is one half.'}],'A fair coin landed heads five times.')).toHaveLength(1);
  expect(explanationIssues([{speech:'For fair tosses unaffected by earlier outcomes, tails still has a one-half chance.'}])).toEqual([]);
  expect(explanationIssues([{speech:'Merchants usually move through wealthy trading areas and elite circles.'}],'My source is one visiting merchant.')).toHaveLength(1);
 });
 it('preserves exact source quotations and explicit corrections',()=>{
  expect(explanationIssues([{speech:'Replace the condition vanishes with a concrete explanation.',board:{blocks:[{type:'text',role:'source_excerpt',text:'The condition vanishes.'}]}}])).toEqual([]);
 });
 it('accepts plain explanations, formal notation and other subjects without rewriting them',()=>{
  expect(explanationIssues([valid])).toEqual([]);
  for(const speech of ['Given independence, P(B | A) = P(B) when P(A) > 0.',
   'The merchant describes what he saw. That alone cannot establish how everyone in the city lived.',
   'The window was broken keeps attention on the window when the person responsible is unknown.',
   'ढक्कन बंद है, इसलिए बनी हुई गैस भी बोतल के अंदर रहती है।'])expect(explanationIssues([{speech}])).toEqual([]);
 });
 it('rejects the regression through the actual final action validator',()=>{
  const options={questionBudget:0,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[]};
  expect(()=>validateStreamAction(broken,options)).toThrow('before and after');
  expect(validateStreamAction(valid,options).speech).toBe(valid.speech);
 });
 it('uses the existing two calls for valid teaching, preserving a readable board note',async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(respond({tutorPerformance:{actions:[valid]},handoff:'continue',newIdeaCount:1}))
   .mockResolvedValueOnce(respond({status:'pass',checks:[{claim:'The trapped gas is included.',check:'The closed bottle keeps the gas within the weighed system.'}]}));
  vi.stubGlobal('fetch',fetch);const events=[];
  for await(const event of streamLiveTurn({baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'synthetic-natural',turnState:newKiroTurnState()},input,new AbortController().signal))events.push(event);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect((events[0].data.action as any).board.blocks[0].text).toBe(valid.board.blocks[0].text);
  expect(events.at(-1)?.data).toMatchObject({handoff:'continue',meta:{repairedActions:0}});
 });
 it('withholds a bad note even if a model reviewer incorrectly approves it',async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(respond({tutorPerformance:{actions:[broken]},handoff:'continue',newIdeaCount:1}))
   .mockResolvedValueOnce(respond({status:'pass',checks:[{claim:'Authored bad approval',check:'Deliberately tests local protection.'}]}))
   .mockResolvedValueOnce(respond({status:'revise',edits:[{id:valid.id,board:valid.board}],handoff:'continue',checks:[{claim:'Mass comparison',check:'Replace the ambiguous flow label with the weighed contents.'}]}));
  vi.stubGlobal('fetch',fetch);const events=[];
  for await(const event of streamLiveTurn({baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'synthetic-natural',turnState:newKiroTurnState()},input,new AbortController().signal))events.push(event);
  expect(JSON.stringify(events)).not.toContain('mass in = mass out');
  expect(events.at(-1)?.data.meta).toMatchObject({qualityReview:'revised-model-draft'});
 });
 it('retains the full teaching policy and bounds prompt growth including the connected-beat protocol',()=>{
  expect(buildLiveSystem()).toContain(NATURAL_EXPLANATION_POLICY);
   expect(buildLiveSystem().length).toBeLessThanOrEqual(11000);
  expect(KIRO_REVIEW_POLICY.length).toBeLessThanOrEqual(3441);
  for(const request of ['A fair coin landed heads five times.','Gas bubbles in a sealed bottle.','A source from a merchant describes residents.']){
   const focus=explanationFocus(request)!;expect(focus.length).toBeLessThanOrEqual(240);
    expect(buildLiveSystem().length+focus.length+30).toBeLessThanOrEqual(11000);
  }
  expect(explanationFocus('Explain an unfamiliar algebra step.')).toBeUndefined();
 });
});
