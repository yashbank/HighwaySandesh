import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

// Needs a real newspaper PDF: PAPER_PDF=/path/to/paper.pdf. The PDF is not kept
// in the repository, because it prints the paper's bank details.
const PDF = process.env.PAPER_PDF, FILES = process.env.VERCEL_BLOB_API_URL ?? "";
const system = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const OWNER = { email: "paper@test.in", password: "owner-password-2" };
const shots = process.env.SHOTS, shot = async (page: Page, name: string, fullPage = false) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage }); };

test.describe.configure({ mode: "serial" });
test.skip(!PDF, "PAPER_PDF is not set");
test.beforeAll(async () => {
  await system.from("staff_invites").upsert({ email: OWNER.email, role: "owner", full_name: "Paper Owner" });
  const { error } = await system.auth.admin.createUser({ ...OWNER, email_confirm: true });
  if (error && error.code !== "email_exists") throw error;
});
// Leave nothing behind for the other tests.
test.afterAll(async () => {
  await system.from("stories").delete().eq("origin", "pdf");
  await system.from("issues").delete().gte("day", "2000-01-01");
  const { data } = await system.from("profiles").select("id").eq("email", OWNER.email).maybeSingle();
  if (data) await system.auth.admin.deleteUser(data.id);
});
test.beforeEach(async ({ context }) => {
  // The test file store has no public address of its own.
  await context.route("https://teststore.public.blob.vercel-storage.com/**", async (route) => { const r = await fetch(`${FILES}/${encodeURIComponent(route.request().url().split("?")[0])}`); await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) }); });
});
/** A page built before the paper was added catches up by itself after its first visit. */
const visit = (page: Page, path: string, name: string) => expect.poll(async () => { await page.goto(path); return page.getByRole("button", { name }).count(); }, { timeout: 90_000, intervals: [3000] }).toBeGreaterThan(0);
const signIn = async (page: Page) => { await page.goto("/admin/login"); await page.getByLabel("ईमेल").fill(OWNER.email); await page.getByLabel("पासवर्ड", { exact: true }).fill(OWNER.password); await page.getByRole("button", { name: "लॉगिन करें" }).click(); await page.waitForURL((u) => !u.pathname.endsWith("/login")); };

test("a PDF becomes an issue, with bank details hidden", async ({ page }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await signIn(page);
  await page.goto("/admin/epaper");
  await page.getByLabel("अखबार की PDF चुनें").setInputFiles(PDF!);
  await expect(page).toHaveURL(/\/admin\/epaper\/\d+$/, { timeout: 150_000 });
  await expect(page.getByLabel("अखबार की तारीख")).toHaveValue("2026-12-20");
  await expect(page.getByLabel("अंक", { exact: true })).toHaveValue("15");
  await page.getByRole("button", { name: "पन्ना 3 खोलें" }).click();
  await expect(page.locator(".sheet img")).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, "paper-edit", true);
  const { data } = await system.from("issue_pages").select("lines").eq("page", 3).single();
  expect(JSON.stringify(data!.lines)).not.toMatch(/PSIB|0607110/);
  expect(problems).toEqual([]);
});

test("a person can hide another part, then publish", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page);
  await page.goto("/admin/epaper");
  await page.locator(".item a.t").first().click();
  await page.getByRole("button", { name: "पन्ना 4 खोलें" }).click();
  const sheet = page.locator(".sheet"), before = await page.locator(".sheet > img").getAttribute("src");
  await sheet.scrollIntoViewIfNeeded();
  const b = (await sheet.boundingBox())!, top = Math.max(b.y, 0) + 60;
  await page.mouse.move(b.x + 60, top); await page.mouse.down(); await page.mouse.move(b.x + 260, top + 90, { steps: 4 }); await page.mouse.up();
  await page.getByRole("button", { name: "चुना हुआ हिस्सा छिपाएं" }).click();
  await expect(page.getByRole("button", { name: "पन्ना 4 खोलें" })).toBeVisible();
  await expect.poll(async () => ((await system.from("issues").select("pages").single()).data!.pages as { src: string }[])[3].src, { timeout: 30_000 }).not.toBe(before);
  await page.reload();
  await page.getByRole("button", { name: "अभी छापें" }).click();
  await expect(page.getByText("वेबसाइट पर है", { exact: true }).or(page.getByText("ई-पेपर वेबसाइट पर आ गया है।")).first()).toBeVisible();
});

test("stories are made from the paper as drafts", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.goto("/admin/epaper");
  await page.getByRole("link", { name: "खबरें बनाएं" }).first().click();
  await expect(page.locator(".pickable").first()).toBeVisible();
  expect(await page.locator(".pickable").count()).toBeGreaterThanOrEqual(4);
  await page.getByRole("button", { name: /गौमाता को राष्ट्रीय सम्मान/ }).click();
  await expect(page.getByLabel("पूरी खबर")).toHaveValue(/^जयपुर \/सीकर। गौमाता को राष्ट्रीय सम्मान/);
  await page.waitForTimeout(500);
  await shot(page, "paper-stories");
  // Marking an area by hand works too.
  await page.getByRole("button", { name: "+ खुद खबर चुनें" }).click();
  if (await page.getByLabel("अनुवाद भी करें").count()) await page.getByLabel("अनुवाद भी करें").uncheck();
  await page.getByRole("button", { name: "ड्राफ्ट में सेव करें" }).click();
  await expect(page.getByText(/1 खबरें ड्राफ्ट में सेव हुईं/)).toBeVisible({ timeout: 60_000 });
  const { data } = await system.from("stories").select("id, status, origin, issue_page, cover_url, publish_at, place_id, body_hi").eq("origin", "pdf").order("id", { ascending: false }).limit(1).single();
  expect(data).toMatchObject({ status: "draft", origin: "pdf", issue_page: 1, place_id: expect.any(String) });
  expect(data!.cover_url).toMatch(/^https:/);
  expect(new Date(data!.publish_at).toISOString()).toBe("2026-12-20T00:30:00.000Z");
  await page.goto(`/admin/stories/${data!.id}`);
  await expect(page.getByLabel("तारीख और समय (भारत)")).toHaveValue("2026-12-20T06:00");
  await shot(page, "paper-story-form", true);
  // Old-font text turns into Hindi when it is pasted.
  const box = page.getByLabel("छोटी जानकारी", { exact: true });
  await box.evaluate((e: HTMLTextAreaElement) => { e.focus(); e.select(); const d = new DataTransfer(); d.setData("text/plain", "ÚUæCþèØ ç¿q"); e.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); });
  await expect(box).toHaveValue("राष्ट्रीय चिह्न");
});

test("readers open, turn, zoom and close the paper", async ({ page }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await visit(page, "/epaper", "पढ़ना शुरू करें");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("20 दिसंबर 2026");
  await page.waitForTimeout(600);
  await shot(page, "paper-shelf");
  await page.getByRole("button", { name: "पढ़ना शुरू करें" }).first().click();
  await page.waitForTimeout(500); await shot(page, "paper-opening");
  const count = page.locator(".tools strong");
  await expect(page.locator(".pgR")).toBeVisible();
  await expect(count).toHaveText("1 / 4");
  await page.getByRole("button", { name: "अगला पन्ना" }).click();
  await page.waitForTimeout(430); await shot(page, "paper-turning");
  await expect(page.locator(".pgL")).toBeVisible();
  await expect(count).toHaveText("2-3 / 4");
  await page.waitForTimeout(700); await shot(page, "paper-spread");
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("4 / 4");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "बड़ा करें" }).click();
  await page.waitForTimeout(500); await shot(page, "paper-zoom");
  await page.goBack();
  await expect(page.locator(".shelf")).toBeVisible();
  await page.goto("/epaper/2026-12-20"); await expect(page.locator(".shelf")).toBeVisible();
  await visit(page, "/en/epaper", "Start reading");
  await expect.poll(async () => { await page.goto("/epaper/all"); return page.locator(".papers a:visible").count(); }, { timeout: 60_000, intervals: [3000] }).toBe(1);
  expect((await page.goto("/epaper/1999-01-01"))!.status()).toBe(404);
  expect(problems.filter((p) => !p.includes("404"))).toEqual([]);
});

test("the paper works on a phone and shows on the front page", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await context.route("https://teststore.public.blob.vercel-storage.com/**", async (route) => { const r = await fetch(`${FILES}/${encodeURIComponent(route.request().url().split("?")[0])}`); await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "" }, body: Buffer.from(await r.arrayBuffer()) }); });
  const page = await context.newPage();
  await page.goto("/epaper"); await page.waitForTimeout(500); await shot(page, "paper-phone-shelf");
  await page.getByRole("button", { name: "पढ़ना शुरू करें" }).first().click();
  await expect(page.locator(".pgR")).toBeVisible();
  await page.getByRole("button", { name: "अगला पन्ना" }).click();
  await expect(page.locator(".tools strong")).toHaveText("2 / 4");
  await page.waitForTimeout(1200); await shot(page, "paper-phone-read");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator(".tools .ic:visible").last()).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => { await page.goto("/"); return page.locator("#epaper:visible").count(); }, { timeout: 60_000, intervals: [3000] }).toBe(1);
  await page.locator("#epaper:visible").scrollIntoViewIfNeeded(); await page.waitForTimeout(700); await shot(page, "paper-phone-front");
  await expect(page.locator("#epaper:visible").getByRole("link", { name: "पढ़ना शुरू करें" }).first()).toBeVisible();
  await context.close();
});
