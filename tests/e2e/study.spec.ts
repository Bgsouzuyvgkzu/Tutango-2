import { expect, test, type Page } from "@playwright/test";

async function nav(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).first().click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /A little curiosity/ }),
  ).toBeVisible();
});

test("every local study screen opens without a runtime exception", async ({
  page,
}) => {
  // Nine routed screens plus a full-page capture can exceed the default/global bound under parallel CI contention.
  // Keep every navigation, heading, runtime-error and screenshot assertion at its existing bound;
  // this 90 s cap applies only to the aggregate journey.
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const label of [
    "Explore & learn",
    "Smart revision",
    "My notebook",
    "My learning journey",
    "Study planner",
    "Practice & exams",
    "Study circles",
    "Settings & privacy",
    "My space",
  ]) {
    await nav(page, label);
    await expect(page.locator("main h1")).toBeVisible();
  }
  await page.screenshot({
    animations: "disabled",
    path: ".local/qa/home-light.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("the live whiteboard keeps pen work, resizes, and exits to the host", async ({
  page,
}) => {
  await nav(page, "Learn with Kiro");
  const board = page.frameLocator('iframe[title^="Kiro teaching "]');
  const canvas = board.locator('#board');
  await expect(canvas).toBeVisible();
  await expect(page.getByRole('navigation', {name:'Main navigation'})).toHaveCount(0);
  const blank = await canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect!.x + 130, rect!.y + 220);
  await page.mouse.down();
  await page.mouse.move(rect!.x + 220, rect!.y + 260, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())).not.toBe(blank);
  await board.getByRole('button', {name:'Annotation tools. Drag to move; press to open.',exact:true}).click();
  await board.getByRole('button', {name:'Undo',exact:true}).click();
  await expect.poll(() => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())).toBe(blank);
  await board.getByRole('button', {name:'Annotation tools. Drag to move; press to open.',exact:true}).click();
  await page.mouse.move(rect!.x + 130, rect!.y + 220);
  await page.mouse.down();
  await page.mouse.move(rect!.x + 220, rect!.y + 260, {steps:12});
  await page.mouse.up();
  await board.getByRole('button', {name:'Annotation tools. Drag to move; press to open.',exact:true}).click();
  await board.getByRole('button', {name:'Zoom in',exact:true}).click();
  await expect(board.getByRole('status', {name:'Board zoom',exact:true})).toHaveText('120%');
  await board.getByRole('button', {name:'Fit board',exact:true}).click();
  await board.getByRole('button', {name:'Annotation tools. Drag to move; press to open.',exact:true}).click();
  await page.screenshot({
    animations: "disabled",
    path: ".local/qa/whiteboard.png",
    fullPage: true,
  });
  await board.getByRole('button', {name:'Exit lesson',exact:true}).click();
  await expect(page).toHaveURL(/#\/learn$/);
  await expect(page.getByRole('heading', {name:'Understanding starts with a question.'})).toBeVisible();
  await nav(page, 'Learn with Kiro');
  await expect.poll(() => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())).not.toBe(blank);
});

test("practice preserves ambiguity and lets the student correct the evidence", async ({
  page,
}) => {
  await nav(page, "Practice & exams");
  await page.getByRole("button", { name: "3 questions", exact: true }).click();
  await page.getByRole("button", { name: "Create my practice" }).click();
  await page.getByLabel("Answer to question 1").fill("-999");
  await page.getByLabel("Answer to question 2").fill("not sure");
  await page.getByLabel("Answer to question 3").fill("-999");
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(
    page.getByText("Every attempt tells us something useful."),
  ).toBeVisible();
  await nav(page, "Study planner");
  await page.getByRole("button", { name: /Build my daily plan|Fill available time/ }).click();
  await expect(
    page.getByRole("button", { name: "Complete Revisit a missed question in quadratic equations" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start Revisit a missed question in quadratic equations" })
    .click();
  await expect(
    page.getByRole("button", { name: "Begin a little refresh" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Begin a little refresh" }).click();
  const flashcard = page.getByRole("button", {
    name: "Reveal flashcard answer",
  });
  await expect(flashcard).toContainText("A MOMENT TO REMEMBER");
  await flashcard.click();
  await expect(
    page.getByRole("button", { name: "Answer revealed" }),
  ).toContainText("THE CONNECTION");
  await page.getByRole("button", { name: /Another look/ }).click();
  await expect(page.locator(".revision-stats strong").nth(1)).toHaveText("1");
  await nav(page, "Study planner");
  await expect(
    page.getByRole("button", { name: "Unmark Revisit a missed question in quadratic equations" }),
  ).toBeVisible();
  await nav(page, "My learning journey");

  await expect(
    page.getByText("Worth another look", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("A response needing interpretation", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /A response needing interpretation/ })
    .click();
  await page
    .getByLabel("Does this misrepresent your work?")
    .fill("This entry was accidental.");
  await page
    .getByRole("button", {
      name: "Exclude this observation from my learning picture",
    })
    .click();
  await expect(
    page.getByText("A response needing interpretation", { exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    animations: "disabled",
    path: ".local/qa/journey.png",
    fullPage: true,
  });
  await nav(page, "Study planner");
  await page.getByRole("button", { name: /Build my daily plan|Fill available time/ }).click();
  await page
    .getByRole("button", { name: "Start Practice quadratic equations" })
    .click();
  await expect(page.getByRole("heading", { name: "See what’s clicking." })).toBeVisible();
  await page.getByRole("button", { name: "Create my practice" }).click();
  await page.getByRole("button", { name: "Check my answers" }).click();
  await page.getByRole("button", { name: "Submit attempt", exact: true }).click();
  await nav(page, "Study planner");
  await expect(
    page.getByRole("button", { name: "Unmark Practice quadratic equations" }),
  ).toBeVisible();
});

test("encrypted save survives reload, wrong passwords fail, and recovery works on a fresh device", async ({
  page,
  browser,
}, testInfo) => {
  await nav(page, "My notebook");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Private sentinel note");
  await page
    .getByLabel("Your note", { exact: true })
    .fill(
      "Only my unlocked vault should contain this private learning record.",
    );
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await page.getByRole("button", { name: /Session-only preview/ }).click();
  await page
    .getByLabel("Your passphrase", { exact: true })
    .fill("test private passphrase 2026");
  await page
    .getByLabel("Confirm passphrase", { exact: true })
    .fill("test private passphrase 2026");
  await page.getByRole("button", { name: "Create encrypted vault" }).click();
  const recovery = await page.locator(".recovery-key").innerText();
  await page
    .getByRole("button", { name: "I’ve saved my recovery key" })
    .click();
  const stored = await page.evaluate(async () => {
    return await new Promise<string>((resolve, reject) => {
      const req = indexedDB.open("tutango-private-workspace");
      req.onsuccess = () => {
        const db = req.result;
        const read = db
          .transaction("vault", "readonly")
          .objectStore("vault")
          .get("workspace");
        read.onsuccess = () => {
          resolve(JSON.stringify(read.result));
          db.close();
        };
        read.onerror = () => reject(read.error);
      };
    });
  });
  expect(stored).toContain("AES-GCM");
  expect(stored).not.toContain("Private sentinel note");
  expect(stored).not.toContain("test private passphrase");
  expect(stored).not.toContain(recovery);
  await page.reload();
  await page.getByRole("button", { name: "Unlock my workspace" }).click();
  await page
    .getByLabel("Your passphrase", { exact: true })
    .fill("this is the wrong passphrase");
  await page
    .getByRole("button", { name: "Unlock workspace", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await page
    .getByLabel("Your passphrase", { exact: true })
    .fill("test private passphrase 2026");
  await page
    .getByRole("button", { name: "Unlock workspace", exact: true })
    .click();
  await nav(page, "My notebook");
  await expect(
    page.getByRole("heading", { name: "Private sentinel note" }),
  ).toBeVisible();
  await nav(page, "Settings & privacy");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export encrypted backup" }).click();
  const download = await downloadEvent;
  const backup = testInfo.outputPath("private-backup.tutango");
  await download.saveAs(backup);
  await page
    .getByRole("button", { name: "Lock workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Right where you left off." }),
  ).toBeVisible();
  const device = await browser.newContext();
  const other = await device.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: /Session-only preview/ }).click();
  await other.locator("input[type=file]").setInputFiles(backup);
  await other
    .getByRole("button", { name: "Use a recovery key instead" })
    .click();
  await other.getByLabel("Recovery key", { exact: true }).fill(recovery);
  await other
    .getByRole("button", { name: "Unlock workspace", exact: true })
    .click();
  await nav(other, "My notebook");
  await expect(
    other.getByRole("heading", { name: "Private sentinel note" }),
  ).toBeVisible();
  await device.close();
});

test("a personal planner task also renders safely on the home page", async ({
  page,
}) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add a task", exact: true }).click();
  await page
    .getByLabel("What would you like to do?")
    .fill("Read a chapter with a friend");
  await page.getByRole("button", { name: "Add task" }).click();
  await nav(page, "My space");
  await expect(
    page.getByText("Read a chapter with a friend", { exact: true }),
  ).toBeVisible();
});

test("upcoming exams label connected preparation tasks", async ({ page }) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add an upcoming exam" }).first().click();
  await page.getByLabel("Exam or test name").fill("Term mathematics test");
  await page.locator('input[type="date"]').last().fill("2027-01-01");
  await page.getByLabel("Quadratic equations").check();
  await page.getByRole("button", { name: "Add exam" }).click();
  await expect(
    page.getByText("Prepare Term mathematics test: quadratic equations", { exact: true }),
  ).toBeVisible();
});

test("adding an exam immediately creates preparation tasks", async ({ page }) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add an upcoming exam" }).first().click();
  await page.getByLabel("Exam or test name").fill("January mathematics exam");
  await page.locator('input[type="date"]').last().fill("2027-01-05");
  await page.getByLabel("Quadratic equations").check();
  await page.getByLabel("Keeping equations balanced").check();
  await page.getByRole("button", { name: "Add exam" }).click();
  await expect(
    page.getByText("Exam added. Preparation has been placed in your study plan.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Prepare January mathematics exam: quadratic equations", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Prepare January mathematics exam: keeping equations balanced", { exact: true }),
  ).toBeVisible();
});
test("syllabus text infers authored preparation topics", async ({ page }) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add an upcoming exam" }).first().click();
  await page.getByLabel("Exam or test name").fill("Syllabus-led mathematics exam");
  await page.locator('input[type="date"]').last().fill("2027-01-06");
  await page.getByLabel("Syllabus notes").fill("Quadratic equations and Keeping equations balanced");
  await page.getByRole("button", { name: "Add exam" }).click();
  await expect(
    page.getByText("Prepare Syllabus-led mathematics exam: quadratic equations", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Prepare Syllabus-led mathematics exam: keeping equations balanced", { exact: true }),
  ).toBeVisible();
});
test("text study materials become private notebook sources", async ({ page }) => {
  await nav(page, "My notebook");
  await page.locator('input[aria-label="Import study material"]').setInputFiles({
    name: "biology-notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Cells use membranes to regulate what enters and leaves."),
  });
  await expect(
    page.getByRole("heading", { name: "Study material: biology-notes" }),
  ).toBeVisible();
  await expect(
    page.getByText("Cells use membranes to regulate what enters and leaves.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Plan Study material: biology-notes" })
    .click();
  await page.getByRole("button", { name: "Study planner" }).click();
  await expect(
    page.getByText("Review Study material: biology-notes", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "My notebook" }).click();
  await page.getByRole("button", { name: "Important" }).click();
  await expect(
    page.getByRole("heading", { name: "Study material: biology-notes" }),
  ).toBeVisible();
});

test("imported material can open Kiro with its linked source context", async ({ page }) => {
  await nav(page, "My notebook");
  await page.locator('input[aria-label="Import study material"]').setInputFiles({
    name: "biology-notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Cells use membranes to regulate what enters and leaves."),
  });
  const material = page.getByRole("heading", { name: "Study material: biology-notes" });
  await expect(material).toBeVisible();
  await page
    .getByRole("button", { name: "Learn Study material: biology-notes with Kiro" })
    .click();
  await expect(page.frameLocator('iframe[title^="Kiro teaching "]').locator("#board")).toBeVisible();
});
test("deleting imported material removes its linked planner task", async ({ page }) => {
  await nav(page, "My notebook");
  await page.locator('input[aria-label="Import study material"]').setInputFiles({
    name: "biology-notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Cells use membranes to regulate what enters and leaves."),
  });
  await expect(
    page.getByRole("heading", { name: "Study material: biology-notes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Plan Study material: biology-notes" }).click();
  await page.getByRole("button", { name: "Delete note" }).first().click();
  await page.getByRole("button", { name: "Delete note", exact: true }).last().click();
  await nav(page, "Study planner");
  await expect(
    page.getByText("Review Study material: biology-notes", { exact: true }),
  ).toHaveCount(0);
});
test("concurrent tabs cannot silently overwrite the saved vault", async ({
  page,
  context,
}) => {
  await page.getByRole("button", { name: /Session-only preview/ }).click();
  await page
    .getByLabel("Your passphrase", { exact: true })
    .fill("concurrent tab testing phrase");
  await page
    .getByLabel("Confirm passphrase", { exact: true })
    .fill("concurrent tab testing phrase");
  await page.getByRole("button", { name: "Create encrypted vault" }).click();
  await page
    .getByRole("button", { name: "I’ve saved my recovery key" })
    .click();
  const second = await context.newPage();
  await second.goto("/");
  await second.getByRole("button", { name: "Unlock my workspace" }).click();
  await second
    .getByLabel("Your passphrase", { exact: true })
    .fill("concurrent tab testing phrase");
  await second
    .getByRole("button", { name: "Unlock workspace", exact: true })
    .click();
  await nav(page, "Settings & privacy");
  await page.getByLabel("What should Kiro call you?").fill("First tab name");
  // Lock waits for encrypted persistence to finish before the stale tab tries a write.
  await page
    .getByRole("button", { name: "Lock workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Right where you left off." }),
  ).toBeVisible();
  await nav(second, "Settings & privacy");
  await second.getByLabel("What should Kiro call you?").fill("Second tab name");
  await expect(second.getByRole("alert")).toContainText(
    "Another tab changed this vault",
  );
  await second
    .getByRole("button", { name: "Lock workspace", exact: true })
    .click();
  await expect(second.getByText(/Lock paused/)).toBeVisible();
  await page.getByRole("button", { name: "Unlock my workspace" }).click();
  await page
    .getByLabel("Your passphrase", { exact: true })
    .fill("concurrent tab testing phrase");
  await page
    .getByRole("button", { name: "Unlock workspace", exact: true })
    .click();
  await expect(page.getByLabel("What should Kiro call you?")).toHaveValue(
    "First tab name",
  );
  await second.close();
});

test("mobile navigation, dark appearance, and reduced motion remain usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Toggle dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('main h1')).toHaveCSS('color','rgb(226, 235, 226)');
  await page.getByRole("button", { name: "Open navigation" }).click();
  await nav(page, "My learning journey");
  await expect(
    page.getByRole("heading", { name: "Understanding you. Over time." }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    animations: "disabled",
    path: ".local/qa/mobile-dark.png",
    fullPage: true,
  });
});

test("deleting an exam removes only its generated preparation tasks", async ({ page }) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add an upcoming exam" }).first().click();
  await page.getByRole("textbox", { name: "Exam or test name" }).fill("Delete me mathematics exam");
  await page.locator('input[type="date"]').last().fill("2027-01-07");
  await page.getByLabel("Quadratic equations").check();
  await page.getByRole("button", { name: "Add exam" }).click();
  await expect(
    page.getByText("Prepare Delete me mathematics exam: quadratic equations", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove exam Delete me mathematics exam" }).click();
  await expect(page.getByRole("heading", { name: "Remove this exam?" })).toBeVisible();
  await page.getByRole("button", { name: "Delete exam", exact: true }).click();
  await expect(
    page.getByText("Prepare Delete me mathematics exam: quadratic equations", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Delete me mathematics exam", { exact: true }),
  ).toHaveCount(0);
});

test("planner task deletion asks for confirmation", async ({ page }) => {
  await nav(page, "Study planner");
  await page.getByRole("button", { name: "Add a task", exact: true }).click();
  await page.getByLabel("What would you like to do?").fill("Keep this study intention");
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await page.getByRole("button", { name: "Remove Keep this study intention" }).click();
  await expect(page.getByRole("heading", { name: "Remove this study task?" })).toBeVisible();
  await page.getByRole("button", { name: "Keep task", exact: true }).click();
  await expect(page.getByText("Keep this study intention", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove Keep this study intention" }).click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(page.getByText("Keep this study intention", { exact: true })).toHaveCount(0);
});
