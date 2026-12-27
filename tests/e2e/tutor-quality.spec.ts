import {test,expect} from '@playwright/test';

test('one automatic continuation follows the unfinished lesson plan through the real host and renderer',async({page})=>{
 test.setTimeout(60000);
 const errors:string[]=[],requests:any[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/status',route=>route.fulfill({json:{auth:false,ai:true,whiteboard:true,live:false,localTutorPreview:true,kiro:{prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,adaptiveSilence:true,presentation:true,languageGuard:true,contextScope:'current'}}}));
 await page.route('**/api/tutor/board-grants',route=>route.fulfill({json:{id:'00000000-0000-4000-8000-000000000001',localToken:'synthetic-only',expiresAt:new Date(Date.now()+600000).toISOString()}}));
 await page.route('**/api/tutor/director-state',route=>{const state=route.request().postDataJSON();return route.fulfill({json:{accepted:true,changed:true,revision:state.revision,deliveredPrefixRevision:state.deliveredPrefixRevision}});});
 await page.route('**/api/tutor/reflect',route=>route.fulfill({json:{status:'no-proposal'}}));
 await page.route('**/api/tutor/stream',async route=>{
  const request=route.request().postDataJSON();requests.push(request);
  const plan={topicId:request.target.id,createdTurn:1,revision:requests.length,beats:[
   {id:1,idea:'Meaning',status:'done'},
   {id:2,idea:'Why it works',status:'current',steps:[{id:1,idea:'Keep the whole fixed',status:'done'},{id:2,idea:'Compare the pieces',status:'current'}]},
   {id:3,idea:'A changed example',status:'todo'},
  ]};
  const action={id:'reason-'+requests.length,kind:'say',speech:'We keep the same whole, so the pieces can be compared fairly.',terms:[]};
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  await route.fulfill({contentType:'text/event-stream',body:event('action',{index:0,action})+event('yield',{handoff:'continue',reason:'continue',contract:{allowContinue:true},lessonPlan:plan})});
 });
 await page.goto('/');
 await page.getByRole('button',{name:'Learn with Kiro',exact:true}).first().click();
 const board=page.frameLocator('iframe');
 await expect(board.locator('#board')).toBeVisible();
 await expect(board.locator('#saveStatus')).toHaveText(/Board saved|Ready/);
 const requestsBeforeExplanation=requests.length;
 await expect.poll(async()=>{
  if(requests.length>requestsBeforeExplanation)return true;
  const frame=page.frames().find(candidate=>candidate.url().includes('/whiteboard-v17/'));
  if(!frame)return false;
  try{
   await frame.evaluate(async()=>{
    (document.getElementById('voiceEnabled') as HTMLInputElement).checked=false;
    await (window as any).AIWhiteboard.explain('Explain fractions without a quiz.');
   });
   return true;
  }catch(error){
   if(/Execution context was destroyed|Cannot find context|Frame was detached/i.test(String(error)))return requests.length>requestsBeforeExplanation;
   throw error;
  }
 },{timeout:15000,message:'whiteboard explanation starts after renderer navigation settles'}).toBe(true);
 await expect.poll(()=>requests.length,{timeout:10000}).toBe(2);
 await expect(board.locator('#saveStatus')).toHaveText('Board saved');
 expect(requests[1].instruction).toContain('Why it works: Compare the pieces');
 expect(requests[1].instruction).toContain('Keep the remaining lesson goals');
 expect(requests[1].lessonPlan.beats[1].steps[1].status).toBe('current');
 expect(requests[1].instruction).not.toContain('different concrete example');
 await expect(board.locator('#nextTopic')).toBeEnabled();
 await page.setViewportSize({width:390,height:844});
 await expect(board.locator('#nextTopic')).toBeVisible();
 const buttonBox=await board.locator('#nextTopic').boundingBox();
 expect(buttonBox!.y+buttonBox!.height).toBeLessThanOrEqual(844);
 expect(await board.locator('.conversation-dock').evaluate(element=>element.scrollHeight<=element.clientHeight)).toBe(true);
 await page.screenshot({path:'.local/qa/tutor-quality-mobile.png'});
 expect(errors).toEqual([]);
});



test('an ambiguous authored response stays unknown in the learner workspace and remains correctable',async({page})=>{
 test.setTimeout(90000);
 let evidenceAcknowledgment:unknown;
 await page.route('**/api/status',route=>route.fulfill({json:{auth:false,ai:true,whiteboard:true,live:false,localTutorPreview:true,kiro:{prompt:true,allowContinue:true,lessonPlan:true,responseAdaptation:true,adaptiveSilence:true,presentation:true,languageGuard:true,contextScope:'current'}}}));
 await page.route('**/api/tutor/board-grants',route=>route.fulfill({json:{id:'00000000-0000-4000-8000-000000000024',localToken:'synthetic-only',expiresAt:new Date(Date.now()+600000).toISOString()}}));
 await page.route('**/api/tutor/director-state',route=>{const state=route.request().postDataJSON();return route.fulfill({json:{accepted:true,changed:true,revision:state.revision,deliveredPrefixRevision:state.deliveredPrefixRevision}});});
 await page.route('**/api/tutor/reflect',route=>route.fulfill({json:{status:'no-proposal'}}));
 await page.route('**/api/tutor/evidence-ack',route=>{evidenceAcknowledgment=route.request().postDataJSON();return route.fulfill({json:{accepted:true,cleared:true}});});
 await page.route('**/api/tutor/stream',async route=>{
  const request=route.request().postDataJSON(),conceptId=request.target.id;
  const observation={version:1,id:'uninterpretable-attempt-browser',conceptId,sessionId:'server-grant',occurredAt:new Date().toISOString(),provenance:{actor:'application',source:'server-checked-live-task',anchor:'authored-check'},kind:'attempt',task:{itemId:'authored-item',familyId:'authored-family',objectives:['procedure'],novelty:'familiar',noveltyBasis:'authored-task-map',rubricId:'authored-rubric'},support:{hints:'unknown',answerVisible:'unknown',feedbackAlreadyGiven:false,assistance:'unknown'},response:{text:'I think it is eleven because I multiplied first.',steps:[]},interpretation:{outcome:'uninterpretable',basis:'unverified',reason:'This response was not safely machine-checkable; no correctness judgment was made.'}};
  const action={id:'say-after-check',kind:'say',speech:'Let us look at your reasoning without pretending I have checked it yet.',terms:[]};
  const event=(name:string,data:unknown)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  await route.fulfill({contentType:'text/event-stream',body:event('evidence',{observation})+event('action',{index:0,action})+event('yield',{handoff:'await_answer',segmentComplete:true})});
 });
 await page.goto('/');
 await page.getByRole('button',{name:/Session-only preview/}).click();
 await page.getByLabel('Your passphrase',{exact:true}).fill('synthetic checked evidence passphrase');
 await page.getByLabel('Confirm passphrase',{exact:true}).fill('synthetic checked evidence passphrase');
 await page.getByRole('button',{name:'Create encrypted vault'}).click();
 await page.getByRole('button',{name:'I’ve saved my recovery key'}).click();
 await page.getByRole('button',{name:'Learn with Kiro',exact:true}).first().click();
 const board=page.frameLocator('iframe');await expect(board.locator('#board')).toBeVisible();
 const frame=page.frames().find(candidate=>candidate.url().includes('/whiteboard-v17/'))!;
 await frame.evaluate(async()=>{(document.getElementById('voiceEnabled') as HTMLInputElement).checked=false;await (window as any).AIWhiteboard.explain('Check my authored practice response.');});
 await board.getByRole('button',{name:/Annotation tools/}).click();await board.getByRole('button',{name:'Saved ideas'}).click();await board.getByRole('button',{name:'What Kiro remembers'}).click();
 await expect(board.getByText('Practice response recorded without a correctness judgment. Support or answer exposure may be unknown.')).toBeVisible();
 await board.getByRole('button',{name:'Remove from active use'}).click();
 await expect(board.getByText('Practice response recorded without a correctness judgment. Support or answer exposure may be unknown.')).toHaveCount(0);
 await board.getByRole('button',{name:'Important notes'}).click();await board.getByRole('button',{name:'What Kiro remembers'}).click();
 await expect(board.getByText('Practice response recorded without a correctness judgment. Support or answer exposure may be unknown.')).toHaveCount(0);
 expect(evidenceAcknowledgment).toEqual({grantId:'00000000-0000-4000-8000-000000000024',observationId:'uninterpretable-attempt-browser'});
});
