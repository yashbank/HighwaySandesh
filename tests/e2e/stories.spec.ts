import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const system = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const PASSWORD = "strong-password-1", PEOPLE = { owner: "s-owner@test.in", editor: "s-editor@test.in", reporter: "s-reporter@test.in" };
const png = readFileSync("tests/fixtures/logo.png"), shots = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };
const enter = async (page: Page, who: keyof typeof PEOPLE) => {
  await page.route("https://teststore.public.blob.vercel-storage.com/**", (r) => r.fulfill({ contentType: "image/png", body: png }));
  await page.goto("/admin/login");
  await page.getByLabel("ईमेल").fill(PEOPLE[who]);
  await page.getByLabel("पासवर्ड", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "लॉगिन करें" }).click();
  await page.waitForURL(/\/admin$/);
};
const india = (minutes: number) => new Date(Date.now() + (330 + minutes) * 60_000).toISOString().slice(0, 16);
// Pages already left stay hidden in the document, so look only at the visible one.
const bar = (page: Page) => page.locator(".bar:visible [role=status]");
const button = (page: Page, name: string) => page.locator(".bar:visible").getByRole("button", { name });

const idOf = async (page: Page) => { await page.waitForURL(/\/admin\/stories\/\d+/); return new URL(page.url()).pathname.split("/").pop()!; };

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await system.from("stories").delete().eq("origin", "staff");
  await system.from("places").delete().eq("id", "alwar");
  await system.from("front_settings").update({ settings: {}, alert_hi: "", alert_en: "" }).eq("id", true);
  for (const [role, email] of Object.entries(PEOPLE)) {
    await system.from("staff_invites").upsert({ email, role, full_name: `Test ${role}` });
    const { error } = await system.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (error && error.code !== "email_exists") throw error;
  }
});

test("an editor writes a story with photos and it is live at once", async ({ page, request }) => {
  await enter(page, "editor");
  await page.goto("/admin/stories/new");
  await button(page, "अभी छापें").click();
  await expect(bar(page)).toHaveText("हिंदी हेडलाइन लिखें।");
  await page.getByLabel("हेडलाइन (हिंदी)").fill("परीक्षण खबर: नई सड़क खुली");
  await page.getByLabel("छोटी जानकारी", { exact: true }).fill("छोटी जानकारी यहां");
  await page.getByLabel("पूरी खबर", { exact: true }).fill("पहला पैराग्राफ।\n\n## बीच की हेडिंग\n\nदूसरा <b>पैराग्राफ</b>।");
  await page.getByLabel("मुख्य फोटो चुनें").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("मुख्य फोटो")).toBeVisible();
  await page.getByLabel("और फोटो चुनें").setInputFiles([{ name: "b.png", mimeType: "image/png", buffer: png }, { name: "c.png", mimeType: "image/png", buffer: png }]);
  await expect(page.getByAltText("फोटो 2")).toBeVisible();
  await page.getByRole("button", { name: "+ नया शहर" }).click();
  await page.getByLabel("शहर का नाम हिंदी में").fill("अलवर");
  await page.getByLabel("शहर का नाम अंग्रेजी में").fill("Alwar");
  await page.getByRole("button", { name: "शहर जोड़ें" }).click();
  await expect(page.getByLabel("शहर या जगह")).toHaveValue("alwar");
  await shot(page, "admin-story");
  await button(page, "अभी छापें").click();
  await expect(bar(page)).toHaveText(/छप गई/);
  const id = await idOf(page);
  // The chosen buttons keep their mark after the story moves to its own page.
  await expect(page.getByRole("radio", { name: "खबर", exact: true })).toBeChecked(); await expect(page.getByRole("radio", { name: "वही समय रखें" })).toBeChecked(); await expect(page.getByRole("radio", { name: "बीच" })).toBeChecked();
  const link = page.getByRole("link", { name: "वेबसाइट पर देखें" });
  await expect(link).toHaveAttribute("href", `/news/${id}`);
  const html = await (await request.get(`/news/${id}`)).text();
  expect(html).toContain("नई सड़क खुली"); expect(html).not.toContain("<b>पैराग्राफ</b>");
  await page.goto(`/news/${id}`);
  await expect(page.getByRole("heading", { name: "बीच की हेडिंग" })).toBeVisible();
  await expect(page.locator("section[aria-label='और तस्वीरें'] img")).toHaveCount(2);
  await page.goto("/section/rajasthan"); await expect(page.getByText("नई सड़क खुली")).toBeVisible();
  await page.goto("/place/alwar"); await expect(page.getByRole("heading", { level: 1, name: "अलवर" })).toBeVisible();

  // Change it, check the English, and take it down again.
  await page.goto(`/admin/stories/${id}`);
  await page.locator("summary", { hasText: "English" }).click();
  await page.getByLabel("हेडलाइन (अंग्रेजी)").fill("Test story: new road opens");
  await button(page, "बदलाव छापें").click(); await expect(bar(page)).toHaveText(/छप गई/);
  await page.goto(`/en/news/${id}`); await expect(page.getByText("available in Hindi only")).toBeVisible();
  await page.goto(`/admin/stories/${id}`);
  await page.getByLabel(/अंग्रेजी जांच ली है/).check();
  await button(page, "बदलाव छापें").click(); await expect(bar(page)).toHaveText(/छप गई/);
  await page.goto(`/en/news/${id}`); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test story: new road opens");
  await page.goto(`/admin/stories/${id}`);
  await button(page, "वेबसाइट से हटाएं").click(); await expect(bar(page)).toHaveText("ड्राफ्ट सेव हो गया।");
  expect((await request.get(`/news/${id}`)).status()).toBe(404);
  await page.getByRole("button", { name: "खबर हटाएं" }).click();
  await page.getByRole("button", { name: "हां, हमेशा के लिए हटाएं" }).click();
  await page.waitForURL(/\/admin\/stories$/);
  await expect(page.locator(".item:visible").first()).toBeVisible(); await expect(page.locator(".item", { hasText: "नई सड़क खुली" })).toHaveCount(0);
});

test("a video is scheduled, stays hidden, and can go out early", async ({ page, request }) => {
  await enter(page, "editor");
  await page.goto("/admin/stories/new?kind=video");
  await page.getByLabel("हेडलाइन (हिंदी)").fill("परीक्षण वीडियो समय पर");
  await page.getByLabel("YouTube लिंक").fill("https://example.com/x");
  await page.getByRole("radio", { name: "समय चुनें" }).check();
  await button(page, "समय तय करें").click(); await expect(bar(page)).toHaveText("YouTube का सही लिंक डालें।");
  await page.getByLabel("YouTube लिंक").fill("https://youtu.be/z1FoNEh-WDs?si=x");
  await button(page, "समय तय करें").click(); await expect(bar(page)).toHaveText("तारीख और समय चुनें।");
  await page.getByLabel(/तारीख और समय/).fill(india(120));
  await button(page, "समय तय करें").click(); await expect(bar(page)).toHaveText(/समय तय हो गया/);
  const id = await idOf(page);
  expect((await request.get(`/news/${id}`)).status()).toBe(404);
  await page.reload(); await expect(page.getByLabel(/तारीख और समय/)).toHaveValue(/T\d\d:\d\d$/);
  await page.goto("/admin/stories?show=scheduled");
  const row = page.locator(".item", { hasText: "परीक्षण वीडियो समय पर" });
  await row.getByRole("button", { name: "अभी छापें" }).click();
  await expect(row).toHaveCount(0);
  await page.goto(`/news/${id}`);
  await page.getByRole("button", { name: /वीडियो चलाएं/ }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /embed\/z1FoNEh-WDs/);
  await system.from("stories").delete().eq("id", id!);
});

test("a reporter sends a story, an editor publishes it", async ({ page, browser }) => {
  await enter(page, "reporter");
  await expect(page.getByRole("link", { name: "पहला पेज" })).toHaveCount(0);
  for (const path of ["/admin/front", "/admin/storage", "/admin/pages", "/admin/theme"]) { await page.goto(path); await expect(page).toHaveURL(/\/admin$/); }
  await page.goto("/admin/stories/new");
  await expect(button(page, "अभी छापें")).toHaveCount(0);
  await page.getByLabel("हेडलाइन (हिंदी)").fill("रिपोर्टर की खबर");
  await button(page, "संपादक को भेजें").click(); await expect(bar(page)).toHaveText("संपादक को भेज दी गई।");
  const id = await idOf(page);
  await page.goto("/admin/stories/1"); await expect(page.getByText("यह खबर सिर्फ संपादक बदल सकते हैं।")).toBeVisible();

  const boss = await (await browser.newContext()).newPage();
  await enter(boss, "editor");
  await expect(boss.getByRole("heading", { name: /जांच के लिए आई खबरें/ })).toBeVisible();
  // Two people change the same story: the second one is told.
  await boss.goto(`/admin/stories/${id}`); await expect(boss.getByLabel("हेडलाइन (हिंदी)")).toHaveValue("रिपोर्टर की खबर");
  await page.goto(`/admin/stories/${id}`); await page.getByLabel("हेडलाइन (हिंदी)").fill("रिपोर्टर की खबर, नई"); await button(page, "संपादक को भेजें").click(); await expect(bar(page)).toHaveText("संपादक को भेज दी गई।");
  await button(boss, "अभी छापें").click(); await expect(bar(boss)).toHaveText(/किसी और ने यह खबर बदल दी है/);
  await boss.reload(); await button(boss, "अभी छापें").click(); await expect(bar(boss)).toHaveText(/छप गई/);
  await page.goto(`/admin/stories/${id}`); await expect(page.getByText("यह खबर सिर्फ संपादक बदल सकते हैं।")).toBeVisible();
  await system.from("stories").delete().eq("id", id!);
});

test("the front page follows the editor", async ({ page, browser }) => {
  await enter(page, "editor");
  await page.goto("/admin/front");
  const view = page.frameLocator("iframe");
  await expect(view.locator(".htx h2")).toContainText("जेईसीसी");
  const first = page.locator(".lead", { hasText: "जेईसीसी" });
  await first.click(); await expect(view.locator(".htx h2")).toContainText("गौमाता");
  await page.getByRole("button", { name: "बाज़ार: ऊपर करें" }).click();
  await page.getByLabel("बाज़ार: हिंदी नाम").fill("धंधा पानी");
  await page.getByRole("switch", { name: "सम्पादकीय: पेज पर दिखाएं" }).click();
  await expect(view.getByRole("heading", { name: "धंधा पानी" })).toBeAttached();
  await expect(view.locator("#editorial")).toHaveCount(0);
  await page.waitForTimeout(700); await shot(page, "admin-front");
  const reader = await (await browser.newContext()).newPage();
  await reader.goto("/"); await expect(reader.locator("#editorial")).toBeAttached();
  await button(page, "वेबसाइट पर लगाएं").click(); await expect(bar(page)).toHaveText(/सेव हो गया/);
  await reader.goto("/");
  await expect(reader.locator(".htx h2")).toContainText("गौमाता"); await expect(reader.locator("#editorial")).toHaveCount(0);
  expect(await reader.evaluate(() => { const at = (id: string) => document.getElementById(id)!.getBoundingClientRect().top; return at("market") < at("health"); })).toBe(true);
  expect((await system.from("front_settings").select("settings").single()).data!.settings.order.slice(0, 4)).toEqual(["rajasthan", "video", "market", "epaper"]);
  await page.getByLabel("हिंदी", { exact: true }).fill("जयपुर-दिल्ली हाईवे पर कोहरा"); await page.getByRole("button", { name: "लाइन सेव करें" }).click(); await expect(page.getByText("सेव हो गया", { exact: true })).toBeVisible();
  await reader.goto("/"); await expect(reader.getByText("जयपुर-दिल्ली हाईवे पर कोहरा").first()).toBeAttached(); await expect(reader.getByText("ब्रेकिंग", { exact: true })).toBeVisible();
  // Put everything back.
  await system.from("front_settings").update({ settings: {}, alert_hi: "", alert_en: "" }).eq("id", true);
  for (const [i, id] of [1, 2, 3, 4].entries()) await system.from("stories").update({ lead: i + 1 }).eq("id", id);
});

test("the owner edits an information page; reads are counted", async ({ page, browser }) => {
  await enter(page, "owner");
  await page.goto("/admin/pages");
  await page.locator("summary", { hasText: "शिकायत और सुधार" }).click();
  const form = page.locator("details[open]");
  await form.getByLabel("लेख (हिंदी)").fill("शिकायत का नया लेख।");
  await form.getByLabel(/यह अंतिम लेख है/).check();
  await form.getByRole("button", { name: "सेव करें" }).click();
  await expect(page.locator("details", { hasText: "शिकायत और सुधार" }).locator(".chip")).toHaveCount(0);
  const reader = await (await browser.newContext()).newPage();
  await reader.goto("/info/complaints"); await expect(reader.getByText("शिकायत का नया लेख।")).toBeVisible(); await expect(reader.getByText("यह नमूना लेख है")).toHaveCount(0);
  await reader.goto("/en/info/privacy"); await expect(reader.getByText("This is sample text")).toBeVisible();
  await reader.goto("/news/2"); await reader.waitForTimeout(4600);
  await reader.reload(); await reader.waitForTimeout(4600);
  await page.goto("/admin");
  await expect(page.locator(".row", { hasText: "गौमाता" })).toContainText("1");
  await shot(page, "admin-home");
  await page.goto("/admin/stories"); await shot(page, "admin-list");
  await page.goto("/admin/storage"); await shot(page, "admin-storage");
});

test("the admin fits phones and has no errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()} ${m.text()}`); });
  await enter(page, "owner");
  for (const width of [360, 820, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["", "/stories", "/stories/new", "/stories/1", "/front", "/storage", "/pages", "/theme", "/team"]) {
      await page.goto(`/admin${path}`); await expect(page.locator("h1").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll on ${path} at ${width}`).toBe(true);
      if (width === 360 && ["", "/stories/1", "/front"].includes(path)) await shot(page, `admin-phone${path.replace(/\W/g, "-")}`);
    }
  }
  expect(problems).toEqual([]);
});
