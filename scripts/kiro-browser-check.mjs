/** Explicit synthetic transport replay; real host bridge, renderer and local Kokoro. */
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const args=process.argv.slice(2),out=args[args.indexOf('--out')+1];
if(!args.includes('--out')||!out||!/^[-a-z0-9_./]+$/i.test(out)||out.includes('..'))throw new Error('Use a new relative output directory');
await mkdir(out,{recursive:false});
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']}),context=await browser.newContext(),page=await context.newPage();
const results={synthetic:true,transport:'authored SSE replay; not provider-generated',physicalDevices:false,checks:[],requests:[],events:[]};
const save=()=>writeFile(out+'/results.json',JSON.stringify(results,null,2));
results.lifecycle=[];page.on('framenavigated',frame=>{if(frame===page.mainFrame())results.lifecycle.push({event:'main-navigation',at:new Date().toISOString()});});
await save();
const metrics=async()=>JSON.parse(await page.frameLocator('iframe').locator('#tutorTurnMetrics').textContent()||'[]');
const report=async()=>JSON.parse(await page.locator('#report').textContent()||'{}');
const reply=async text=>{await page.locator('#reply').fill(text);await page.locator('#reply-button').click();};
let counter=0;
try{
 await page.route('**/api/tutor/stream',async route=>{counter++;const input=route.request().postDataJSON();results.requests.push({number:counter,instruction:input.instruction,learnerTurnId:input.lessonContext?.learnerTurnId});await save();
  const teaching=counter===1?[{id:'next',kind:'say',speech:'Watch one counter move into each box.',terms:[]}]:[{id:'reason',kind:'say',speech:'Put one counter here, and leave the rest of the pile outside.',terms:[]}];
  const question={id:'try',kind:'ask',speech:'Where would the next counter go?',terms:[],checkIn:{type:'next_step',smallerPrompt:'Point to one box.',expectedSteps:4}};
  const actions=counter===1?teaching:[...teaching,question];const end=counter===1?{reason:'continue',handoff:'continue',contract:{allowContinue:true}}:{reason:'question',handoff:'await_answer',checkIn:question.checkIn};
  const event=(name,data)=>`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const body=actions.map((action,index)=>event('action',{index,action})).join('')+event('yield',end)+event('action',{index:actions.length,action:{id:'forbidden-after-yield',kind:'say',speech:'FORBIDDEN AFTER YIELD'}});
  await route.fulfill({status:200,contentType:'text/event-stream',body});
 });
 await page.goto('http://127.0.0.1:5190/live-check.html');await page.waitForLoadState('networkidle');await page.locator('#topic').selectOption('division');await page.locator('#open').click();const frame=page.frameLocator('iframe');await expect(frame.locator('#board')).toBeVisible();await expect(page.locator('#status')).toContainText('Tap sound');await page.waitForTimeout(700);await frame.locator('#kiroSound').click();
 await expect.poll(async()=>{try{return(await metrics()).some(m=>m.reason==='continue');}catch{return false;}},{timeout:180000}).toBe(true);
 const before=counter;await page.waitForTimeout(2500);expect(counter).toBe(before);expect((await metrics())[0].checkInType).toBeNull();expect(await frame.locator('body').textContent()).not.toContain('FORBIDDEN AFTER YIELD');results.checks.push({check:'continue waits; post-yield event ignored',pass:true,modelBehavior:'not measured'});await save();
 await page.locator('#interrupt-next').click();await reply('Show me another step.');
 await expect.poll(async()=>{try{return(await report()).events.some(e=>e.type==='tutango:voice-progress'&&e.interrupted);}catch{return false;}},{timeout:120000}).toBe(true);results.checks.push({check:'timed interruption during real local waveform',pass:true,input:'synthetic bridge message, not microphone'});await save();
 await expect.poll(async()=>{try{return(await metrics()).some(m=>m.reason==='question');}catch{return false;}},{timeout:120000}).toBe(true);
 for(let i=1;i<=3;i++){const previous=(await metrics()).filter(m=>m.reason==='question').length;await reply(i===2?'मुझे नहीं पता':'idk');await expect.poll(async()=>(await metrics()).filter(m=>m.reason==='question').length,{timeout:120000}).toBeGreaterThan(previous);}
 results.checks.push({check:'three idk replies traverse the host/voice interface',pass:true,escalationQuality:'not measured: replay is authored; server counters have separate tests'});await save();
 const beforeSilence=(await metrics()).filter(m=>m.reason==='silence-offer').length,started=Date.now(),canvas=frame.locator('#board'),box=await canvas.boundingBox();await page.waitForTimeout(7000);await page.mouse.move(box.x+120,box.y+150);await page.mouse.down();await page.mouse.move(box.x+180,box.y+180,{steps:10});await page.waitForTimeout(4500);expect((await metrics()).filter(m=>m.reason==='silence-offer').length).toBe(beforeSilence);await page.mouse.up();
 await expect.poll(async()=>(await metrics()).filter(m=>m.reason==='silence-offer').length,{timeout:45000}).toBe(beforeSilence+1);await page.waitForTimeout(13000);expect((await metrics()).filter(m=>m.reason==='silence-offer').length).toBe(beforeSilence+1);results.checks.push({check:'adaptive silence suppressed during writing and offered once afterwards',pass:true,elapsedMs:Date.now()-started,expectedSteps:4,engineeringDelayMs:12000});
 await page.locator('#refresh').click();const actual=await report();results.events=actual.events;results.state=actual.state;results.journal=actual.journal;results.checks.push({check:'silence offer absent from evidence journal',pass:!(actual.journal?.observations??[]).some(o=>o.kind==='silence')});await save();
}catch(error){results.pageStatus=await page.locator('#status').textContent().catch(()=>null);results.failure=String(error.message).replace(/[a-z]:[\\/]Users[^\r\n]+/gi,'<LOCAL_PATH>');try{results.events=(await report()).events;results.turnMetrics=await metrics();}catch{}await save();process.exitCode=1;}
finally{await browser.close();}
