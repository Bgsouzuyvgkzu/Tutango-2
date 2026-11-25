import {afterEach,describe,expect,it,vi} from 'vitest';
import {createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {statedVocabulary} from './kiro-vocabulary';
import {teachingIntent} from './kiro-intent';
import {newKiroTurnState,type KiroTurnState} from './kiro-state';
import {streamLiveTurn,type LiveRequest} from './live';
import {validateStreamAction} from './whiteboard-action';

afterEach(()=>vi.unstubAllGlobals());
const physics=topicTarget('Physics','Current in a steady loop',12);
const reason={id:'reason',kind:'say',speech:'In this steady loop, charge does not keep collecting inside the resistor. The current stays equal on both sides.',terms:[]};
const input=(instruction:string,target=physics):LiveRequest=>({grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),instruction,action:'explain',board:{objects:[],snapshot:''},lessonContext:{knownTerms:[],conversation:[],learnerTurnId:crypto.randomUUID()}});
function mock(actions:unknown[]){
 const fetch=vi.fn(async(_url:unknown,init?:RequestInit)=>{
  const repair=JSON.parse(String(init?.body)).messages[0].content.startsWith('Repair one action.');
  const content=JSON.stringify(repair?actions[0]:{tutorPerformance:{actions},handoff:'continue',newIdeaCount:1});
  return new Response('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
 });
 vi.stubGlobal('fetch',fetch);return fetch;
}
async function replay(request:LiveRequest,state:KiroTurnState=newKiroTurnState(),contextScope:'current'|'minimal'='current'){
 const events=[];
 for await(const event of streamLiveTurn({qualityReview:false,baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic-only',model:'authored-explanation',turnState:state,kiro:{prompt:true,responseAdaptation:true,allowContinue:true,lessonPlan:true,contextScope}},request,new AbortController().signal))events.push(event);
 return events;
}

describe('responding to what the student actually requests',()=>{
 it.each([
  ["I'm tired of these questions. Just explain it.",'explain','defer'],
  ['No questions. Actually, quiz me now.','guided','allowed'],
  ["I don't already know this.",'guided','allowed'],
  ['Give me a harder problem.','challenge','allowed'],
  ["Don't show me. Let me try.",'guided','allowed'],
 ])('interprets %s without overriding its meaning',(text,mode,questions)=>expect(teachingIntent(text)).toEqual({mode,questions}));
 it('does not turn a request to keep going into a stopping recap',()=>{
  expect(teachingIntent("Don't stop here. Keep going.",{mode:'explain',questions:'defer'})).toEqual({mode:'explain',questions:'defer'});
 });
});

describe('familiar words are different from verified understanding',()=>{
 it('uses an explicit vocabulary declaration without broad ability inference',async()=>{
  const provider=mock([reason]),state=newKiroTurnState();
  const events=await replay(input('I know charge, current and resistor. Just explain the physical reason.'),state);
  expect(events.filter(event=>event.event==='action')).toHaveLength(1);
  expect(provider).toHaveBeenCalledOnce();
  const context=JSON.parse(JSON.parse(provider.mock.calls[0][1]!.body as string).messages[1].content);
  expect(context.knownTerms).toEqual(expect.arrayContaining(['charge','current','resistor']));
  expect(context.vocabularyContext.source).toBe('student-stated-familiarity');
  expect(context.teachingBrief.dossier.dimensions.procedure.state).toBe('unobserved');
  expect(state).not.toHaveProperty('mastery');
 });
 it('retains vocabulary on continuation and clears it on another topic',async()=>{
  const provider=mock([reason]),state=newKiroTurnState();
  await replay(input('I know charge, current and resistor. Just explain.'),state);
  await replay(input('Continue.'),state);
  expect(provider).toHaveBeenCalledTimes(2);
  mock([{id:'new',kind:'say',speech:'A whole can be split into equal parts.',terms:[]}]);
  await replay(input('Just explain fractions.',topicTarget('Mathematics','Fractions',6)),state);
  expect(state.familiarTerms).toEqual([]);
 });
 it('keeps explicitly unfamiliar vocabulary unknown for the separate meaning review',async()=>{
  const provider=mock([reason]);
  const state=newKiroTurnState();
  await replay(input('I know nothing about current or charge. Just explain from scratch.'),state);
  const payload=JSON.parse(JSON.parse(String(provider.mock.calls[0][1]?.body)).messages[1].content);
  expect(payload.knownTerms).not.toEqual(expect.arrayContaining(['current','charge']));
  expect(state.familiarTerms).toEqual([]);
 });
 it('accepts a correction to a vocabulary self-report',()=>{
  expect(statedVocabulary('I know charge, but I do not know what current means.')).toEqual({familiar:['charge'],unfamiliar:['current']});
  expect(statedVocabulary('I know nothing about photosynthesis.')).toEqual({familiar:[],unfamiliar:[]});
  expect(statedVocabulary('I understand neither current nor charge.')).toEqual({familiar:[],unfamiliar:[]});
 });
 it('keeps session vocabulary out of minimal context',async()=>{
  const state=newKiroTurnState();state.familiarTerms=['current'];
  const provider=mock([{id:'minimal',kind:'say',speech:'We can keep the same example in view.',terms:[]}]);
  const request=input('Explain it.');
  // Minimal context keeps the existing ask contract; use a final question in this authored document.
  provider.mockImplementationOnce(async()=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({actions:[{id:'ask',kind:'ask',speech:'Which part should we look at?',terms:[],checkIn:{type:'next_step',smallerPrompt:'Point to one part.'}}],handoff:'await_answer'})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}}));
  await replay(request,state,'minimal');
  const context=JSON.parse(JSON.parse(provider.mock.calls[0][1]!.body as string).messages[1].content);
  expect(Object.keys(context).sort()).toEqual(['board','message']);
 });
});

describe('explanations add a connection instead of repeating a sentence',()=>{
 const first={id:'first',kind:'say',speech:'We can cut each piece without changing the shaded amount.',terms:[]};
 const options={questionBudget:1,sceneIds:[],shortTurn:true,knownTerms:[],priorActions:[first]};
 it('rejects an unchanged explanation as the next teaching action',()=>{
  expect(()=>validateStreamAction({...first,id:'repeat'},options)).toThrow(/repeats an earlier explanation/);
 });
 it('allows a meaningful causal extension and an intentional recap',()=>{
  expect(()=>validateStreamAction({id:'connection',kind:'say',speech:'The number of pieces changes, while the same area stays colored.',terms:[]},options)).not.toThrow();
  expect(()=>validateStreamAction({...first,id:'recap',emphasis:'recap'},options)).not.toThrow();
 });
});

describe('reading lessons can use the actual supplied passage',()=>{
 const passage='The door was open, but Maya knocked.';
 const action=(text=passage)=>({id:'passage',kind:'say_write',speech:'The contrast is between an open entrance and a choice to knock.',terms:[],board:{blocks:[{type:'text',role:'source_excerpt',text,cue:{startAt:'The contrast',finishBy:'choice to knock'}}]}});
 const request=input(`My sentence is: ${passage} Just explain what it implies.`,topicTarget('English','Reading an inference',9));
 it('delivers an exact student-supplied excerpt as the worked text',async()=>{
  const provider=mock([action()]);const events=await replay(request);
  expect(events[0].data.action).toMatchObject({board:{blocks:[{role:'source_excerpt',text:passage}]}});
  expect(provider).toHaveBeenCalledOnce();
 });
 it('still rejects an invented passage',async()=>{
  mock([action('The open door frightened Maya.')]);
  await expect(replay(request)).rejects.toThrow(/exact excerpt/);
 });
});
