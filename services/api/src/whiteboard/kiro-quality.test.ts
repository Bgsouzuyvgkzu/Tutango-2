import {afterEach,describe,expect,it,vi} from 'vitest';
import {createWorkspace,topicTarget,selectedLiveContext,buildLiveBrief,reviseLessonPlan,lessonPlanSchema,remainingLessonGoals,parseWorkspace,putLiveBoard,type LessonPlan} from '@tutango/core';
import {beginKiroTurn,finishKiroTurn,isIdk,newKiroTurnState} from './kiro-state';
import {teachingIntent} from './kiro-intent';
import {streamLiveTurn,type LiveRequest} from './live';

afterEach(()=>vi.unstubAllGlobals());
const target=topicTarget('Biology','Photosynthesis',10);
const request=(instruction:string,id=crypto.randomUUID()):LiveRequest=>({grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(createWorkspace(),target),action:'explain',instruction,board:{objects:[],snapshot:''},lessonContext:{learnerTurnId:id,knownTerms:[],conversation:[]}});
const plan:LessonPlan={topicId:target.id,createdTurn:1,revision:1,beats:[
 {id:1,idea:'Matter and growth',status:'done'},
 {id:2,idea:'Making food',status:'current',steps:[{id:1,idea:'Inputs and energy',status:'done'},{id:2,idea:'How light helps',status:'current'},{id:3,idea:'Where products go',status:'todo'}]},
 {id:3,idea:'Conditions and a changed example',status:'todo'},
]};

describe('learner requests across a trajectory',()=>{
 it('keeps explanation requests through new continuation inputs and allows the learner to choose practice',()=>{
  const state=newKiroTurnState();
  expect(beginKiroTurn(state,request('Explain the full process. No questions for now.'),'optional-next-opportunity',true).allowContinue).toBe(true);
  finishKiroTurn(state,[{kind:'say',speech:'Light supplies energy for making food.'}],true);
  expect(beginKiroTurn(state,request('Continue.'),'optional-next-opportunity',true).allowContinue).toBe(true);
  expect(state.intent).toEqual({mode:'explain',questions:'defer'});
  finishKiroTurn(state,[{kind:'say',speech:'The new material has to come from matter.'}],true);
  expect(beginKiroTurn(state,request('Now let me try by myself.'),'optional-next-opportunity',true).allowContinue).toBe(false);
  expect(state.intent).toEqual({mode:'guided',questions:'allowed'});
 });
 it('does not carry a deferred quiz request to a different topic',()=>{
  const state=newKiroTurnState();beginKiroTurn(state,request("Don't quiz me."),'predict',true);
  beginKiroTurn(state,{...request('Teach me fractions.'),target:topicTarget('Mathematics','Fractions',6)},'predict',true);
  expect(state.intent?.questions).toBe('allowed');
 });
 it.each(['idk',"I'm still stuck",'I still don’t understand.',"I don't know. Just show the step.",'मुझे अभी भी समझ नहीं आया।'])('recognizes an explicit support request: %s',text=>expect(isIdk(text)).toBe(true));
 it.each(['okay','4, I think','I know this','I do not know him',''])('does not turn %s into inability',text=>expect(isIdk(text)).toBe(false));
 it('does not erase repeated difficulty when coverage moves to another beat',()=>{
  const state=newKiroTurnState();beginKiroTurn(state,request('idk'),'predict',true);
  beginKiroTurn(state,{...request("I'm still stuck"),lessonPlan:plan},'predict',true);
  expect(beginKiroTurn(state,request("I still don't understand"),'predict',true).idkCountOnTask).toBe(3);
 });
 it.each([
  ["I'm tired. Stop here.",'recap','defer'],
  ['Skip the basics. Challenge me.','challenge','allowed'],
  ["Don't quiz me yet.",'explain','defer'],
  ['Explain it without a quiz.','explain','defer'],
  ['Do not test me yet.','explain','defer'],
  ["I don't want any questions for now.",'explain','defer'],
  ['एक उदाहरण करके दिखाओ।','explain','defer'],
  ['अब मुझे खुद एक सवाल करने दो।','guided','allowed'],
 ])('honors %s without an ability label',(text,mode,questions)=>expect(teachingIntent(text)).toEqual({mode,questions}));
});

describe('adaptation changes support, not a fixed learner label',()=>{
 const brief=(instruction:string)=>buildLiveBrief(target,selectedLiveContext(createWorkspace(),target),instruction,'synthetic-session');
 it('changes conceptual step size as well as speech speed when asked to slow down',()=>{
  expect(brief('Please slow down.')).toMatchObject({preferredStepSize:'small',preferredPace:'gentle',voiceSpeed:.86});
 });
 it('does not reduce the step size for an acknowledgement or a correctly explained cautious answer',()=>{
  expect(brief('okay').preferredStepSize).toBe('normal');
  expect(brief('I think light supplies energy rather than material, because matter must come from matter.').preferredStepSize).toBe('normal');
  expect(brief('okay').dossier.dimensions.procedure.state).toBe('unobserved');
 });
});

describe('lesson depth and honest coverage',()=>{
 it('continues the unfinished causal step before offering unrelated examples',()=>{
  expect(remainingLessonGoals(plan)).toEqual(['Making food: How light helps','Making food: Where products go','Conditions and a changed example']);
  expect(plan.beats[1].steps?.[0].status).toBe('done');
 });
 it('rejects premature completion and silently dropped content',()=>{
  expect(()=>lessonPlanSchema.parse({...plan,beats:plan.beats.map(beat=>({...beat,status:'done'}))})).toThrow(/unfinished/);
  expect(()=>reviseLessonPlan(plan,{...plan,beats:[plan.beats[0],plan.beats[1],{id:4,idea:'An unrelated example',status:'todo'}]},target.id,2)).toThrow(/dropped an unfinished beat/);
  expect(()=>reviseLessonPlan(plan,{...plan,beats:plan.beats.map(beat=>beat.id===2?{...beat,steps:beat.steps!.slice(0,2)}:beat)},target.id,2)).toThrow(/dropped an unfinished step/);
 });
 it('allows explicit skips and preserves steps through saved workspace parsing without mastery evidence',()=>{
  const updated=reviseLessonPlan(plan,{...plan,beats:plan.beats.map(beat=>beat.id===3?{...beat,status:'skipped'}:beat)},target.id,2);
  expect(remainingLessonGoals(updated)).not.toContain(plan.beats[2].idea);
  const original=createWorkspace();
  const saved=putLiveBoard(original,target,{version:1,height:840,scene:[],lessonPlan:updated},0);
  expect(parseWorkspace(JSON.parse(JSON.stringify(saved))).liveBoards?.[target.id].state.lessonPlan).toEqual(updated);
  expect(saved.learnerJournal).toEqual(original.learnerJournal);
 });
});

describe('actual request/delivery plumbing with a substituted provider',()=>{
 it('omits an unsolicited quiz after an explanation and retains the coverage metadata',async()=>{
  const actions=[{id:'reason',kind:'say',speech:'Light supplies energy, while the new material comes from matter.',terms:[]},{id:'check',kind:'ask',speech:'Where does the material come from?',terms:[],checkIn:{type:'explain_back',smallerPrompt:'Name one input.'}},{id:'late',kind:'say',speech:'This must not be delivered.',terms:[]}];
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({tutorPerformance:{actions},handoff:'await_answer',planUpdate:plan})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}})));
  const events=[];
  for await(const event of streamLiveTurn({qualityReview:false,baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'synthetic',kiro:{prompt:true,allowContinue:true,responseAdaptation:true,lessonPlan:true,contextScope:'current'},turnState:newKiroTurnState()},request("Don't quiz me yet."),new AbortController().signal))events.push(event);
  expect(events.filter(event=>event.event==='action')).toHaveLength(1);
  expect(events.at(-1)?.data).toMatchObject({handoff:'continue',lessonPlan:{beats:plan.beats}});
  expect(JSON.stringify(events)).not.toContain('This must not be delivered.');
 });
 it('passes the learner intent and delivers a stopping recap without a fallback quiz',async()=>{
  const mock=vi.fn(async()=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({tutorPerformance:{actions:[{id:'recap',kind:'say',speech:'Keep this link: light supplies energy, while the new material comes from matter.',terms:[]}]},handoff:'continue',newIdeaCount:1})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}}));
  vi.stubGlobal('fetch',mock);
  const events=[];
  for await(const event of streamLiveTurn({qualityReview:false,baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'synthetic',kiro:{prompt:true,allowContinue:true,responseAdaptation:true,lessonPlan:true,languageGuard:false,contextScope:'current'},turnState:newKiroTurnState()},request("I'm tired. Stop here."),new AbortController().signal))events.push(event);
  expect(events.at(-1)?.data.handoff).toBe('continue');
  expect(events.filter(event=>(event.data.action as any)?.kind==='ask')).toHaveLength(0);
  const body=JSON.parse((mock.mock.calls[0] as unknown as [string,RequestInit])[1].body as string);
  expect(JSON.parse(body.messages[1].content).TEACHING_INTENT).toEqual({mode:'recap',questions:'defer'});
 });
});
