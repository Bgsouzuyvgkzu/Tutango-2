import {test,expect} from '@playwright/test';

test('Continue learning follows unfinished lesson steps through the real host and renderer',async({page})=>{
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
 const frame=page.frames().find(candidate=>candidate.url().includes('/whiteboard-v17/'))!;
 await frame.evaluate(async()=>{
  (document.getElementById('voiceEnabled') as HTMLInputElement).checked=false;
  await (window as any).AIWhiteboard.explain('Explain fractions without a quiz.');
 });
 await expect(board.locator('#nextTopic')).toHaveText('Continue learning →');
 await expect(board.locator('#saveStatus')).toHaveText('Board saved');
 await board.locator('#nextTopic').click();
 await expect.poll(()=>requests.length).toBe(2);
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

