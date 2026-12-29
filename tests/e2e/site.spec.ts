import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const system = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const shots = process.env.SHOTS;
const shot = async (page: Page, name: string, fullPage = false) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage }); };
const JJS = "/news/1-a-grand-world-of-gems-and-jewellery-takes-shape-at-jecc";
const SIZES = [[360, 740], [820, 1180], [1440, 900], [1920, 1080]];
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
let made: Record<string, number> = {};

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const base = { section_id: "rajasthan", place_id: "sikar", status: "published" };
  const old = Array.from({ length: 20 }, (_, i) => ({ ...base, section_id: "market", place_id: null, title_hi: `पुरानी खबर ${i + 1}`, publish_at: "2026-01-05T00:00:00Z" }));
  const { data, error } = await system.from("stories").insert([
    { ...base, title_hi: "अनुवाद बाकी है", title_en: "Unchecked words", publish_at: ago(5) },
    { ...base, title_hi: "कल की खबर", publish_at: ago(-60 * 24) },
    { ...base, title_hi: "ड्राफ्ट खबर", publish_at: ago(5), status: "draft" },
    { ...base, title_hi: "वीडियो एक", kind: "video", youtube_id: "aqz-KE-bpKQ", cover_url: "/sample/crowd.jpg", publish_at: ago(9) },
    { ...base, title_hi: "वीडियो दो", kind: "video", youtube_id: "aqz-KE-bpKQ", cover_url: "/sample/jjs.jpg", publish_at: ago(10) },
    { ...base, title_hi: "वीडियो तीन", kind: "video", youtube_id: "aqz-KE-bpKQ", cover_url: "/sample/expo.jpg", publish_at: ago(11) },
    ...old,
  ], { defaultToNull: false }).select("id, title_hi");
  if (error) throw error;
  made = Object.fromEntries(data.map((r) => [r.title_hi, r.id]));
});
test.afterAll(async () => { await system.from("stories").delete().in("id", Object.values(made)); });

/** Lists are read again after a minute, so ask until the new text is there. */
const fresh = async (page: Page, path: string, text: string) => expect.poll(async () => { await page.goto(path); return page.getByText(text).count(); }, { timeout: 90_000, intervals: [1500] }).toBeGreaterThan(0);

test("new stories open by themselves; drafts and later ones stay hidden", async ({ page, request }) => {
  test.setTimeout(150_000);
  await fresh(page, "/section/rajasthan", "अनुवाद बाकी है");
  await expect(page.getByText("कल की खबर")).toHaveCount(0);
  await expect(page.getByText("ड्राफ्ट खबर")).toHaveCount(0);
  for (const title of ["कल की खबर", "ड्राफ्ट खबर"]) expect((await request.get(`/news/${made[title]}`)).status()).toBe(404);
  await fresh(page, "/en/section/rajasthan", "अनुवाद बाकी है");
  await expect(page.getByText("Unchecked words")).toHaveCount(0);
  await page.goto(`/en/news/${made["अनुवाद बाकी है"]}`);
  await expect(page.getByText("available in Hindi only")).toBeVisible();
  await fresh(page, "/", "वीडियो एक");
  await fresh(page, "/en", "वीडियो एक");
});

test("a story opens from the front page and has the full share details", async ({ page }) => {
  await page.goto("/");
  await page.locator(".htx h2").click();
  await expect(page).toHaveURL(new RegExp(JJS));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/जेईसीसी/);
  await expect(page.getByText("विशेष बी2बी पिंक क्लब")).toBeVisible();
  await page.reload();
  expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toMatch(/^https:\/\/.*jjs\.jpg$/);
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toMatch(/जेईसीसी/);
  const size = () => page.locator(".text").evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const before = await size();
  await page.getByRole("button", { name: "अक्षर बड़े करें" }).click();
  expect(await size()).toBe(before + 2);
  expect(await page.getByRole("link", { name: "WhatsApp पर भेजें" }).getAttribute("href")).toContain(encodeURIComponent(JJS));
  await page.getByRole("button", { name: "सहेजें" }).click();
  await page.goto("/saved");
  await expect(page.getByRole("heading", { name: /जेईसीसी/ })).toBeVisible();
});

test("the language button keeps the reader on the same page", async ({ page }) => {
  await page.goto(JJS);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(new RegExp(`/en${JJS}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/gems and jewellery/);
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await page.goto("/search?q=jaipur");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/search\?q=jaipur$/);
});

test("search finds words, places and both spellings", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("searchbox").fill("सीकर गौमाता");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByText("1 खबर मिली")).toBeVisible();
  await page.goto(`/search?q=${encodeURIComponent("बाजार")}`);
  await expect(page.getByRole("heading", { name: /फोनपे/ })).toBeVisible();
  await page.goto(`/search?q=${encodeURIComponent("<script>alert(1)</script>")}`);
  await expect(page.getByText("इस नाम से कोई खबर नहीं मिली")).toBeVisible();
});

test("sections filter by place and load older stories", async ({ page }) => {
  await page.goto("/section/rajasthan");
  await page.getByRole("navigation", { name: "राजस्थान" }).getByRole("link", { name: "भीलवाड़ा" }).click();
  await expect(page).toHaveURL(/\/place\/bhilwara$/);
  await expect(page.locator("main .card:visible")).toHaveCount(1);
  await fresh(page, "/section/market", "पुरानी खबर");
  await expect(page.locator("main .card:visible")).toHaveCount(18);
  await page.getByRole("button", { name: "और खबरें" }).click();
  await expect(page.locator("main .card:visible")).toHaveCount(23);
  expect(new Set(await page.locator("main .card:visible h2").allTextContents()).size).toBe(23);
  await page.goto("/");
  await page.getByRole("button", { name: "सीकर", exact: true }).click();
  await expect(page.locator("#raj h3").first()).toBeVisible();
  await expect(page.locator("#raj").getByText("भीलवाड़ा", { exact: true })).toHaveCount(1);
});

test("videos turn, and YouTube loads only after play", async ({ page }) => {
  const youtube: string[] = [];
  page.on("request", (r) => { if (r.url().includes("youtube")) youtube.push(r.url()); });
  await page.goto("/");
  const row = page.locator("#video");
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await shot(page, "videos");
  await row.getByRole("button", { name: "अगला" }).click();
  await expect(row.getByRole("button", { name: "वीडियो चलाएं: वीडियो दो" })).toBeVisible();
  expect(youtube).toEqual([]);
  await row.getByRole("button", { name: "वीडियो चलाएं: वीडियो दो" }).click();
  await expect(row.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/aqz-KE-bpKQ/);
});

test("every page fits every screen without errors", async ({ page }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()} ${m.text()}`); });
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    for (const [name, path] of [["home", "/"], ["home-en", "/en"], ["story", JJS], ["story-en", `/en${JJS}`], ["section", "/section/rajasthan"], ["search", "/search?q=jaipur"], ["saved", "/saved"], ["videos", "/videos"]]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll on ${path} at ${w}`).toBe(true);
      if (name !== "home-en" && name !== "saved") {
        await page.evaluate(() => document.querySelectorAll(".rv").forEach((e) => e.classList.add("in")));
        await page.waitForTimeout(1000);
        await shot(page, `${name}-${w}`, true);
      }
    }
    // Photos lower down load as the reader reaches them.
    await page.goto("/");
    for (const img of await page.locator("main img").all()) await img.scrollIntoViewIfNeeded().catch(() => {});
    await expect.poll(() => page.locator("main img").evaluateAll((all) => all.filter((e) => !(e as HTMLImageElement).naturalWidth).map((e) => (e as HTMLImageElement).src))).toEqual([]);
    const small = await page.locator(".hs a:visible, .hs button:visible").evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 24; }).map((e) => e.textContent));
    expect(small, `small buttons at ${w}`).toEqual([]);
  }
  expect((await page.goto("/news/99999"))?.status()).toBe(404);
  expect(problems.filter((p) => !p.includes("404"))).toEqual([]);
});
