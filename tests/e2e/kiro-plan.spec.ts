import {test,expect,type Page} from '@playwright/test';
import {topicTarget} from '@tutango/core';
import {writeFile} from 'node:fs/promises';
test.use({trace:'off',video:'off',screenshot:'off'});
const target=topicTarget('Mathematics','Plan persistence verification',10);
const plan={topicId:target.id,roadmapLine:'A picture, then a reason.',createdTurn:1,revision:1,beats:[{id:1,idea:'A picture',status:'current'},{id:2,idea:'A reason',status:'todo'},{id:3,idea:'Try one',status:'todo'}]};
async function bridge(page:Page,method:string,body?:unknown){const frame=page.frames().find(f=>f.url().includes('/whiteboard-v17/'))!;return frame.evaluate(({method,body})=>new Promise<any>((resolve,reject)=>{const id=crypto.randomUUID(),timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(new Error('Host bridge timeout'));},15000);function receive(event:MessageEvent){if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='tutango:host-response'||event.data.id!==id)return;clearTimeout(timer);window.removeEventListener('message',receive);if(event.data.status!==200)reject(new Error(event.data.data?.message||'Host request rejected'));else resolve(event.data.data);}window.addEventListener('message',receive);window.parent.postMessage({type:'tutango:host-request',id,url:'/api/v1/whiteboard/state',method,...(body?{body:JSON.stringify(body)}:{})},location.origin);}),{method,body});}
async function openBoard(page:Page){await page.evaluate(()=>{location.hash='#/lesson?subject=Mathematics&topic=Plan%20persistence%20verification&grade=10';});await expect(page.frameLocator('iframe').locator('#board')).toBeVisible();await expect.poll(async()=>Boolean(await bridge(page,'GET'))).toBe(true);}
async function seedVault(page:Page,raw:string){await page.evaluate(value=>new Promise<void>((resolve,reject)=>{const request=indexedDB.open('tutango-private-workspace',1);request.onupgradeneeded=()=>request.result.createObjectStore('vault');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const database=request.result,tx=database.transaction('vault','readwrite'),store=tx.objectStore('vault');store.clear();store.put(JSON.parse(value),'workspace');tx.oncomplete=()=>{database.close();resolve();};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);};}),raw);}
async function encryptedVault(page:Page){let raw='';await expect.poll(async()=>{try{raw=await page.evaluate(async()=>JSON.stringify(await (await import('/src/lib/storage.ts' as string)).readVault()));return raw.includes('AES-GCM');}catch(error){if(/Execution context was destroyed|Cannot find context/i.test(String(error)))return false;throw error;}},{timeout:15000,message:'encrypted vault is readable after the unlock navigation settles'}).toBe(true);return raw;}
async function chooseRecoveryUnlock(page:Page){
 const unlock=page.getByRole('button',{name:'Unlock my workspace'}),choice=page.getByRole('button',{name:'Use a recovery key instead'}),key=page.getByLabel('Recovery key',{exact:true});
 for(let attempt=0;attempt<2;attempt++){
  try{await expect(unlock).toBeVisible({timeout:15000});await unlock.click({timeout:10000});await expect(choice).toBeVisible({timeout:5000});await choice.click({timeout:10000});await expect(key).toBeVisible({timeout:5000});return key;}
  catch(error){if(attempt===1)throw error;await page.waitForLoadState('domcontentloaded');}
 }
 throw new Error('Recovery unlock did not become ready');
}
test('lesson plan survives encrypted reload and backup restore, and is removed by vault deletion',async({page,browser},testInfo)=>{
 test.setTimeout(120000);
 await page.goto('/');await page.getByRole('button',{name:/Session-only preview/}).click();
 await page.getByLabel('Your passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await page.getByLabel('Confirm passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await page.getByRole('button',{name:'Create encrypted vault'}).click();const recovery=await page.locator('.recovery-key').innerText();await page.getByRole('button',{name:'I’ve saved my recovery key'}).click();
 await openBoard(page);const current=await bridge(page,'GET');await bridge(page,'PUT',{revision:current.revision,state:{...(current.state??{version:1,scene:[],height:840}),lessonPlan:plan}});
 await page.reload();await page.getByRole('button',{name:'Unlock my workspace'}).click();await page.getByLabel('Your passphrase',{exact:true}).fill('synthetic plan persistence passphrase');await page.getByRole('button',{name:'Unlock workspace',exact:true}).click();await expect(page.frameLocator('iframe').locator('#board')).toBeVisible();expect((await bridge(page,'GET')).state.lessonPlan).toEqual(plan);
 // Exit and backup-download interactions are covered in study.spec.ts. This regression serializes the encrypted vault fixture directly.
 const encryptedBackup=await encryptedVault(page);
 expect(encryptedBackup).toContain('AES-GCM');expect(encryptedBackup).not.toContain(plan.roadmapLine);const backup=testInfo.outputPath('synthetic-plan-backup.tutango');await writeFile(backup,encryptedBackup,'utf8');
 const otherContext=await browser.newContext(),seedPage=await otherContext.newPage();
 try {
  // Establish the real app origin in a stable, inert document. The application
  // must not be booting or redirecting while the fresh-device ciphertext is seeded.
  await seedPage.route('**/__vault-seed__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Vault seed</title>'}));
  await seedPage.goto('/__vault-seed__');await seedVault(seedPage,encryptedBackup);await seedPage.close();
  const recovered=await otherContext.newPage();
  await recovered.goto('/');const recoveryKey=await chooseRecoveryUnlock(recovered);await recoveryKey.fill(recovery);await recovered.getByRole('button',{name:'Unlock workspace',exact:true}).click();await openBoard(recovered);expect((await bridge(recovered,'GET')).state.lessonPlan).toEqual(plan);
 } finally {await otherContext.close().catch(()=>{});}
 await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);const vault=await storage.readVault();await storage.deleteVault(vault?.payload.ciphertext??null);});
 expect(await page.evaluate(async()=>{const storage=await import('/src/lib/storage.ts' as string);return storage.readVault();})).toBeNull();await page.reload();await openBoard(page);expect((await bridge(page,'GET')).state?.lessonPlan).toBeUndefined();
});
