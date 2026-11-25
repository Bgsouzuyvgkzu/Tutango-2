import {describe,it,expect,vi,afterEach} from 'vitest';
import {NATURAL_EXPLANATION_POLICY,MULTILINGUAL_EXPLANATION_POLICY,EXPLANATION_STYLE_EXAMPLES,
 explanationIssues,explanationStyleHints,explanationLanguageGuide} from './tutor-explanation';
import {validateStreamAction} from './whiteboard-action';
import {COHERENT_LIMITS,turnIssues,createWorkspace,selectedLiveContext,topicTarget} from '@tutango/core';
import {streamLiveTurn} from './live';
afterEach(()=>vi.unstubAllGlobals());

describe('the owner’s concrete teaching vision without false retry gates',()=>{
 it('integrates concrete reasoning, meaningful diagrams, rephrasing and depth across beats',()=>{
  for(const phrase of ['small concrete case','WHY the result follows','EVERY PICTURE MUST MEAN SOMETHING','not a fixed','requested depth'])expect(NATURAL_EXPLANATION_POLICY).toContain(phrase);
  expect(EXPLANATION_STYLE_EXAMPLES).toContain('average speed');expect(EXPLANATION_STYLE_EXAMPLES).toContain('not a general multiplication proof');
 });
 it('keeps familiar/explicitly requested technical vocabulary and formal notation valid',()=>{
  const speech='The derivative and integral describe different relationships. At equilibrium, the rates match.';
  expect(explanationIssues([{speech}],'Explain the formal notation.')).toEqual([]);
  expect(explanationStyleHints([{speech}],'Give the formal relation.',{knownTerms:['derivative','integral','equilibrium'],language:'en'})).toEqual([]);
  expect(explanationStyleHints([{speech:'The derivative describes local change.'}],'What does derivative mean?',{language:'en'})).toEqual([]);
 });
 it('uses previously introduced vocabulary without pretending that exposure is mastery',()=>{
  const previousActions=[{speech:'A local rate of change is the derivative.',terms:[{term:'derivative',meaning:'A local rate of change',definedBy:'derivative'}]}];
  expect(explanationStyleHints([{speech:'The derivative gives a local rate.'}],'Continue.',{previousActions,language:'en'})).toEqual([]);
 });
 it('keeps style hints advisory and never rewrites an explanation or exact source',()=>{
  const action={speech:'Therefore, we keep the amount unchanged.',board:{blocks:[{type:'text',role:'source_excerpt',text:'A long original passage with therefore and formal notation ∫ f(x) dx.'}]}};
  const before=JSON.stringify(action);expect(explanationStyleHints([action],'Explain.',{language:'en'}).length).toBeGreaterThan(0);
  expect(explanationIssues([action])).toEqual([]);expect(JSON.stringify(action)).toBe(before);
 });
 it('rejects the observed false causal proof without banning a qualified memory metaphor',()=>{
  const speech='Because the coin has no mechanism to remember history, the sixth toss still has two equally likely outcomes.';
  expect(explanationIssues([{speech}],'A coin landed heads five times.')).toContainEqual(expect.stringContaining('not the cause or proof'));
  expect(explanationIssues([{speech:'Assume a fair coin with tosses unaffected by past results. Saying the coin has no memory is a metaphor.'}])).toEqual([]);
 });
 it('rejects the observed multilingual assumptions without forbidding a supplied phase-change example',()=>{
  expect(explanationIssues([{speech:'ഇവിടെ നടക്കുന്നത് രാസപ്രവർത്തനമാണ്.'}],'അടച്ച കുപ്പിയിൽ വാതക കുമിളകൾ വന്നാൽ പിണ്ഡം കുറയുമോ?')).toContainEqual(expect.stringContaining('possibility conditional'));
  expect(explanationIssues([{speech:'पदार्थ का रूप तरल से गैस में बदल जाए।'}],'बंद बोतल में गैस के बुलबुले बने।')).toContainEqual(expect.stringContaining('phase change'));
  expect(explanationIssues([{speech:'Liquid se bane gas particles bottle ke andar rehte hain.'}],'Bottle mein liquid se gas bani.')).toEqual([]);
  expect(explanationIssues([{speech:'अगर पदार्थ तरल से गैस में बदल जाए, तब भी उसका द्रव्यमान रहता है।'}],'बंद बोतल में गैस के बुलबुले बने।')).toEqual([]);
 });
 it('permits a marked rhetorical explanation while retaining the real question barrier',()=>{
  const action={id:'reason',kind:'say',rhetorical:true,speech:'Why does the mass stay the same? The lid keeps the gas inside.',terms:[]};
  expect(validateStreamAction(action,{questionBudget:1,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[],scriptLanguage:'en'}).rhetorical).toBe(true);
  expect(turnIssues([{...action,kind:'ask',checkIn:{type:'predict',smallerPrompt:'Track one particle.'}}],[],false,{coherent:true}).join(' ')).toContain('cannot be rhetorical');
 });
 it.each(['hi','te-IN','ml-IN','ta-IN','bn-IN','ur-IN','ar-SA','es-ES','fr-FR','zh-CN'])('preserves selected %s rather than inferring English/Hindi from source text',language=>{
  expect(explanationLanguageGuide(language,'The source uses the Hindi word पानी.')).toContain('selected '+language);
  expect(explanationLanguageGuide(language,'What does Hinglish mean?')).toContain('selected '+language);
 });
 it('permits an explicit Hinglish request but not a negation or a language inferred from a name',()=>{
  expect(explanationLanguageGuide('hi','Explain in Hinglish.')).toContain('Hinglish requested');
  expect(explanationLanguageGuide('en','Do not use Hinglish.')).toContain('selected en');
  expect(explanationLanguageGuide('hi',"Don't explain in Hinglish.")).toContain('selected hi');
  expect(explanationLanguageGuide('en','No quiz, explain in Hinglish.')).toContain('Hinglish requested');
  expect(explanationLanguageGuide('te','Explain in Hinglish.')).toContain('selected te');
  expect(explanationLanguageGuide('en','My name is Rajput.')).toContain('selected en');
  expect(MULTILINGUAL_EXPLANATION_POLICY).toContain('assessment');
 });
 it('delivers explicitly requested Roman Hinglish through draft AND independent review',async()=>{
  const target=topicTarget('Science','Trapped gas',10),workspace=createWorkspace();workspace.profile.language='hi';
  const action={id:'gas',kind:'say',speech:'Gas ka bhi mass hota hai. Bottle band hai, isliye gas andar hi rehti hai.',terms:[]};
  const respond=(document:unknown)=>new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(document)}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
  const fetch=vi.fn().mockResolvedValueOnce(respond({tutorPerformance:{actions:[action]},handoff:'continue',newIdeaCount:1}))
   .mockResolvedValueOnce(respond({status:'pass',checks:[{claim:'Trapped gas has mass.',check:'The sealed bottle keeps the gas inside the weighed container.'}]}));
  vi.stubGlobal('fetch',fetch);const events=[];
  for await(const event of streamLiveTurn({baseUrl:'http://127.0.0.1:20128/v1',apiKey:'synthetic',model:'authored',kiro:{prompt:true,languageGuard:true,allowContinue:true}},
   {grantId:crypto.randomUUID(),target,learnerContext:selectedLiveContext(workspace,target),action:'explain',instruction:'Explain in Hinglish, Roman script. No quiz.',board:{objects:[],snapshot:''}},new AbortController().signal))events.push(event);
  expect(fetch).toHaveBeenCalledTimes(2);expect(events[0].data.action).toMatchObject(action);
  expect(JSON.parse(fetch.mock.calls[0][1].body).messages[0].content).toContain('Explicit Hinglish');
  expect(events.at(-1)?.data.meta).toMatchObject({qualityReview:'reviewed-model-draft',reviewedClaims:1});
 });
 it('preserves pure Hindi and other-script checks when mixing was not authorized',()=>{
  const action={id:'mixed',kind:'say',speech:'Gas ka bhi mass hota hai.',terms:[]};
  const options={questionBudget:1,shortTurn:true,coherent:true,limits:COHERENT_LIMITS,sceneIds:[],scriptLanguage:'hi' as const};
  expect(()=>validateStreamAction(action,options)).toThrow('Hindi speech');
  expect(validateStreamAction(action,{...options,allowHindiEnglishMix:true}).speech).toBe(action.speech);
  expect(()=>validateStreamAction({...action,speech:'Καλημέρα'},{...options,allowHindiEnglishMix:true})).toThrow('Only English and Hindi');
 });
});
