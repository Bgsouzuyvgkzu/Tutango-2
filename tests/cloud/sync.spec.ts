import { expect, test, type BrowserContext, type Page } from "@playwright/test";
const pass="a private cloud test passphrase";
async function signIn(context: BrowserContext, owner=0){
  const session=await (await context.request.get(`http://127.0.0.1:54329/__test/session?owner=${owner}`)).json();
  await context.addInitScript(value=>localStorage.setItem("sb-127-auth-token",JSON.stringify(value)),session);
}
async function settings(page: Page){
  await page.getByRole("button",{name:"Settings & privacy",exact:true}).click();
}
async function sync(page: Page){
  await page.getByRole("button",{name:"Sync now",exact:true}).click();
  await expect(page.getByText("Your encrypted workspace is up to date.",{exact:true})).toBeVisible();
}
test("two browsers restore, merge offline edits, resolve a conflict, and revoke access",async({browser})=>{
  const first=await browser.newContext(),second=await browser.newContext();
  try {
    await signIn(first); await signIn(second);
    const a=await first.newPage(),b=await second.newPage();
    await a.goto("/");await settings(a);
    await a.getByLabel("What should Kiro call you?").fill("Cloud learner");
    await a.getByRole("button",{name:"Create my encrypted vault",exact:true}).click();
    await a.getByLabel("Your passphrase",{exact:true}).fill(pass);
    await a.getByLabel("Confirm passphrase",{exact:true}).fill(pass);
    await a.getByRole("button",{name:"Create encrypted vault",exact:true}).click();
    await a.getByRole("button",{name:"I’ve saved my recovery key",exact:true}).click();
    await a.getByLabel("Name this device").fill("Test laptop");
    await a.getByRole("button",{name:"Connect encrypted vault",exact:true}).click();
    await expect(a.getByText("Your encrypted workspace is up to date.",{exact:true})).toBeVisible();
    await b.goto("/");await settings(b);
    await b.getByLabel("Name this device").fill("Test tablet");
    await b.getByRole("button",{name:"Restore my cloud workspace",exact:true}).click();
    await b.getByLabel("Vault passphrase",{exact:true}).fill("wrong passphrase");
    await b.getByRole("button",{name:"Decrypt & restore",exact:true}).click();
    await expect(b.getByRole("alert")).toContainText("incorrect");
    await b.getByLabel("Vault passphrase",{exact:true}).fill(pass);
    await b.getByRole("button",{name:"Decrypt & restore",exact:true}).click();
    await expect(b.getByLabel("What should Kiro call you?")).toHaveValue("Cloud learner");
    await first.setOffline(true);await second.setOffline(true);
    await a.getByLabel("What should Kiro call you?").fill("Name from laptop");
    await b.evaluate(()=>{const control=[...document.querySelectorAll<HTMLLabelElement>("label")].find(label=>label.textContent?.includes("Teaching language"))?.querySelector<HTMLSelectElement>("select");if(!control)throw new Error("Teaching language control is missing.");control.value="hi";control.dispatchEvent(new Event("change",{bubbles:true}));});
    await first.setOffline(false);await sync(a);
    await second.setOffline(false);await sync(b);await sync(a);
    await expect(a.getByLabel("Teaching language",{exact:true})).toHaveValue("hi");
    await expect(b.getByLabel("What should Kiro call you?")).toHaveValue("Name from laptop");
    await first.setOffline(true);await second.setOffline(true);
    await a.getByLabel("What should Kiro call you?").fill("Laptop version");
    await b.getByLabel("What should Kiro call you?").fill("Tablet version");
    await first.setOffline(false);await sync(a);
    await second.setOffline(false);
    await b.getByRole("button",{name:"Sync now",exact:true}).click();
    await expect(b.getByRole("heading",{name:"Keep the version you want"})).toBeVisible();
    await b.getByRole("radio",{name:/Other device/}).check();
    await b.getByRole("button",{name:"Save chosen versions",exact:true}).click();
    await expect(b.getByLabel("What should Kiro call you?")).toHaveValue("Laptop version");
    const stored=await (await first.request.get("http://127.0.0.1:54329/__test/ciphertext")).text();
    expect(stored).not.toContain("Laptop version");expect(stored).not.toContain("Cloud learner");
    await a.getByRole("button",{name:"Connected devices",exact:true}).click();
    await a.locator(".cloud-device").filter({hasText:"Test tablet"}).getByRole("button",{name:"Revoke access"}).click();
    await a.getByRole("button",{name:"Revoke this session",exact:true}).click();
    await b.getByRole("button",{name:"Sync now",exact:true}).click();
    await expect(b.getByRole("alert")).toContainText("not connected");
    await expect(b.getByLabel("What should Kiro call you?")).toHaveValue("Laptop version");
    await a.screenshot({path:".local/qa/cloud-connected.png",fullPage:true});
  } finally {await first.close().catch(()=>{});await second.close().catch(()=>{});}
});
test("a second account cannot restore the first account's vault",async({browser})=>{
  const context=await browser.newContext();
  try {
    await signIn(context,1);const page=await context.newPage();await page.goto("/");await settings(page);
    await page.getByRole("button",{name:"Restore my cloud workspace",exact:true}).click();
    await page.getByLabel("Vault passphrase",{exact:true}).fill(pass);
    await page.getByRole("button",{name:"Decrypt & restore",exact:true}).click();
    await expect(page.getByRole("alert")).toContainText("no saved cloud workspace");
  } finally {await context.close().catch(()=>{});}
});
