import {test,expect,type Page} from '@playwright/test';
import {topicTarget} from '@tutango/core';
import {writeFile} from 'node:fs/promises';
test.use({trace:'off',video:'off',screenshot:'off'});
const target=topicTarget('Mathematics','Plan persistence verification',10);
const plan={topicId:target.id,roadmapLine:'A picture, then a reason.',createdTurn:1,revision:1,beats:[{id:1,idea:'A picture',status:'current'},{id:2,idea:'A reason',status:'todo'},{id:3,idea:'Try one',status:'todo'}]};
async function bridge(page:Page,method:string,body?:unknown){const frame=page.frames().find(f=>f.url().includes('/whiteboard-v17/'))!;return frame.evaluate(({method,body})=>new Promise<any>((resolve,reject)=>{const id=crypto.randomUUID(),timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(new Error('Host bridge timeout'));},15000);function receive(event:MessageEvent){if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='tutango:host-response'||event.data.id!==id)return;clearTimeout(timer);window.removeEventListener('message',receive);if(event.data.status!==200)reject(new Error(event.data.data?.message||'Host request rejected'));else resolve(event.data.data);}window.addEventListener('message',receive);window.parent.postMessage({type:'tutango:host-request',id,url:'/api/v1/whiteboard/state',method,...(body?{body:JSON.stringify(body)}:{})},location.origin);}),{method,body});}
function navigationIsSettling(error:unknown){return /Execution context was destroyed|Cannot find context|Frame was detached/i.test(String(error));}
async function installRouteDiagnostics(page:Page){await page.addInitScript(()=>{if(window!==window.top)return;const key='tutango-test-document-loads',loads=Number(sessionStorage.getItem(key)??0)+1;sessionStorage.setItem(key,String(loads));const transitions:Array<{at:number;state:string}>=[];Reflect.set(window,'__tutangoVaultTransitions',transitions);const start=()=>{let last='';const record=()=>{const state=[document.querySelector('.locked-state')?'locked':'not-locked',document.querySelector('[role=status]')?'status':'no-status',document.querySelector('[role=dialog]')?'dialog':'no-dialog'].join(':');if(state!==last){last=state;transitions.push({at:Math.round(performance.now()),state});}};record();new MutationObserver(record).observe(document.body,{childList:true,subtree:true});};if(document.readyState==='loading')addEventListener('DOMContentLoaded',start,{once:true});else start();});}
async function routeDiagnostics(page:Page){try{return await page.evaluate(()=>({documentLoads:Number(sessionStorage.getItem('tutango-test-document-loads')??0),hash:location.hash,locked:!!document.querySelector('.locked-state'),dialog:!!document.querySelector('[role=dialog]'),status:!!document.querySelector('[role=status]'),transitions:Reflect.get(window,'__tutangoVaultTransitions')??[]}));}catch(error){return {unavailable:String(error)};}}
async function settledBridge(page:Page){let value:any;await expect.poll(async()=>{if(!page.frames().some(frame=>frame.url().includes('/whiteboard-v17/')))return false;try{value=await bridge(page,'GET');return true;}catch(error){if(navigationIsSettling(error))return false;throw error;}},{timeout:15000,message:'whiteboard host bridge is ready after navigation settles'}).toBe(true);return value;}
async function resetFreshDevice(page:Page){
 await page.goto('/');
 try{await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);const vault=await storage.readVault();if(vault)await storage.deleteVault(vault.payload.ciphertext);});}
 catch(error){if(!/Execution context was destroyed|Cannot find context/i.test(String(error)))throw error;}
 await expect.poll(async()=>{try{return await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);return (await storage.readVault())===null;});}catch(error){if(/Execution context was destroyed|Cannot find context/i.test(String(error)))return false;throw error;}},{timeout:15000,message:'fresh-device vault is empty after the deletion navigation settles'}).toBe(true);
}
async function enterSessionPreview(page:Page){await page.goto('/');const preview=page.getByRole('button',{name:/Session-only preview/});await expect(preview).toBeVisible({timeout:15000});await preview.click();}
async function submitUnlock(page:Page){const unlock=page.getByRole('button',{name:'Unlock workspace',exact:true}),dialog=page.getByRole('heading',{name:'Welcome back to your space',exact:true}),locked=page.locator('.locked-state'),unlocked=page.locator('.app-shell[data-vault-status="unlocked"]');await unlock.click({timeout:15000});await Promise.all([expect(unlocked).toHaveCount(1,{timeout:15000}),expect(dialog).toHaveCount(0,{timeout:15000}),expect(locked).toHaveCount(0,{timeout:15000})]);}
async function openBoard(page:Page){const lesson='#/lesson?subject=Mathematics&topic=Plan%20persistence%20verification&grade=10',board=page.frameLocator('iframe').locator('#board');try{if(!page.url().endsWith(lesson))await page.evaluate(route=>{history.replaceState(null,'',route);window.dispatchEvent(new PopStateEvent('popstate'));},lesson);await expect(board).toBeVisible({timeout:15000});}catch(error){throw new Error(`Lesson route did not settle. Diagnostics: ${JSON.stringify(await routeDiagnostics(page))}`,{cause:error});}return settledBridge(page);}
async function encryptedVault(page:Page){let raw='';await expect.poll(async()=>{try{raw=await page.evaluate(async()=>JSON.stringify(await (await import('/src/lib/storage.ts' as string)).readVault()));return raw.includes('AES-GCM');}catch(error){if(/Execution context was destroyed|Cannot find context/i.test(String(error)))return false;throw error;}},{timeout:15000,message:'encrypted vault is readable after the unlock navigation settles'}).toBe(true);return raw;}
test('@serial-vault lesson plan survives encrypted reload and backup restore, and is removed by vault deletion',async({page,browser},testInfo)=>{
 // This journey intentionally performs three bounded encrypted-vault/device transitions.
 // Keep each operation's 15 s assertion bound; allow runner contention between them.
 test.setTimeout(300000);
 await installRouteDiagnostics(page);
 await enterSessionPreview(page);
 await page.getByLabel('Your passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await page.getByLabel('Confirm passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await page.getByRole('button',{name:'Create encrypted vault'}).click();const recovery=await page.locator('.recovery-key').innerText();await page.getByRole('button',{name:'I’ve saved my recovery key'}).click();
 const current=await openBoard(page);await bridge(page,'PUT',{revision:current.revision,state:{...(current.state??{version:1,scene:[],height:840}),lessonPlan:plan}});
 await page.goto('/');await page.getByRole('button',{name:'Unlock my workspace'}).click();await page.getByLabel('Your passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await submitUnlock(page);const restored=await openBoard(page);expect(restored.state.lessonPlan).toEqual(plan);
 // Exit and backup-download interactions are covered in study.spec.ts. This regression serializes the encrypted vault fixture directly.
 const encryptedBackup=await encryptedVault(page);
 expect(encryptedBackup).toContain('AES-GCM');expect(encryptedBackup).not.toContain(plan.roadmapLine);const backup=testInfo.outputPath('synthetic-plan-backup.tutango');await writeFile(backup,encryptedBackup,'utf8');
 const otherContext=await browser.newContext(),recovered=await otherContext.newPage();
 await installRouteDiagnostics(recovered);
 try {
  // Make the fresh-device precondition explicit even if the browser harness retains an origin partition.
  await resetFreshDevice(recovered);
  // Restore through the same learner-facing backup journey a fresh device uses.
  await enterSessionPreview(recovered);await recovered.locator('input[type=file]').setInputFiles(backup);await recovered.getByRole('button',{name:'Use a recovery key instead'}).click();await recovered.getByLabel('Recovery key',{exact:true}).fill(recovery);await submitUnlock(recovered);const recoveredState=await openBoard(recovered);expect(recoveredState.state.lessonPlan).toEqual(plan);
 } finally {await otherContext.close().catch(()=>{});}
 await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);const vault=await storage.readVault();await storage.deleteVault(vault?.payload.ciphertext??null);});
 expect(await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);return storage.readVault();})).toBeNull();await page.goto('/');const resetState=await openBoard(page);expect(resetState.state?.lessonPlan).toBeUndefined();
});
