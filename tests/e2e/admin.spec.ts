import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const system = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const OWNER = { email: "owner@test.in", password: "owner-password-1" };
const shots = process.env.SHOTS;
const shot = async (page: Page, name: string, fullPage = false) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage }); };
const signIn = async (page: Page, email: string, password: string, works = true) => {
  await page.goto("/admin/login");
  await page.getByLabel("ईमेल").fill(email);
  await page.getByLabel("पासवर्ड", { exact: true }).fill(password);
  await page.getByRole("button", { name: "लॉगिन करें" }).click();
  if (works) await page.waitForURL((u) => !u.pathname.endsWith("/login"));
};
const css = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await system.from("staff_invites").upsert({ email: OWNER.email, role: "owner", full_name: "Test Owner" });
  const { error } = await system.auth.admin.createUser({ ...OWNER, email_confirm: true });
  if (error && error.code !== "email_exists") throw error;
});

test("the admin is closed to visitors", async ({ page, request }) => {
  for (const path of ["/admin", "/admin/theme", "/admin/team", "/admin/password"]) { await page.goto(path); await expect(page).toHaveURL(/\/admin\/login$/); }
  await shot(page, "login");
  await signIn(page, OWNER.email, "wrong-password", false);
  await expect(page.getByText("ईमेल या पासवर्ड सही नहीं है।")).toBeVisible();
  expect((await request.get("/api/cron/daily")).status()).toBe(403);
  expect((await request.get("/api/cron/daily", { headers: { "user-agent": "vercel-cron/1.0" } })).status()).toBe(200);
});

test("an open sign-up gets no rights", async ({ page }) => {
  await system.auth.admin.createUser({ email: "stranger@test.in", password: "stranger-pass-1", email_confirm: true });
  await signIn(page, "stranger@test.in", "stranger-pass-1");
  await expect(page).toHaveURL(/\/admin\/waiting$/);
  await page.goto("/admin/theme");
  await expect(page).toHaveURL(/\/admin\/waiting$/);
});

test("the owner previews, publishes and restores a look", async ({ page, context }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await expect(page.getByRole("heading", { name: /नमस्ते/ })).toBeVisible();
  await shot(page, "home");
  await page.getByRole("link", { name: "वेबसाइट का रूप", exact: true }).click();
  const preview = page.frameLocator("iframe");
  await expect(preview.locator(".hero")).toBeVisible();

  const reader = await context.newPage();
  await reader.goto("/");
  const before = await css(reader, "--red");
  const nextSet = before === "#00693E" ? { name: "गुलाबी नगर", main: "#A3195B" } : { name: "हाईवे साइन", main: "#00693E" };

  await page.getByRole("radio", { name: "मील का पत्थर" }).check();
  await page.getByRole("radio", { name: nextSet.name }).check();
  await expect.poll(() => preview.locator("html").evaluate((e) => getComputedStyle(e).getPropertyValue("--red").trim())).toBe(nextSet.main);
  await expect(preview.locator("header img").first()).toHaveAttribute("src", "/brand/logo-3.svg?v=1");
  await expect(page.getByText("ड्राफ्ट सेव है, अभी प्रकाशित नहीं")).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, "theme");

  await reader.reload();
  expect(await css(reader, "--red")).toBe(before);
  await page.reload();
  await expect(page.getByRole("radio", { name: nextSet.name })).toBeChecked();

  await page.getByRole("button", { name: "प्रकाशित करें" }).click();
  await expect(page.getByText(/प्रकाशित हो गया/)).toBeVisible();
  for (const path of ["/", "/en"]) { await reader.goto(path); expect(await css(reader, "--red")).toBe(nextSet.main); await expect(reader.locator("header img").first()).toHaveAttribute("src", "/brand/logo-3.svg?v=1"); }

  await page.getByRole("radio", { name: "अपने रंग" }).check();
  await page.getByLabel("मुख्य रंग").fill("#1f4e9e");
  await page.getByRole("radio", { name: "दमदार" }).check();
  await page.getByRole("button", { name: "प्रकाशित करें" }).click();
  await expect(page.getByText(/प्रकाशित हो गया/)).toBeVisible();
  await reader.goto("/"); expect(await css(reader, "--red")).toBe("#1F4E9E");

  await page.getByRole("button", { name: "वापस लगाएं" }).first().click();
  await expect(page.getByText("पुराना रूप वापस आ गया")).toBeVisible();
  await reader.goto("/"); expect(await css(reader, "--red")).toBe(nextSet.main);
});

test("the owner uploads a logo, and a disguised file is refused", async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await page.goto("/admin/theme");
  await expect(page.frameLocator("iframe").locator("html[data-sound]")).toBeAttached();
  await page.waitForLoadState("networkidle");
  const png = readFileSync("tests/fixtures/logo.png");
  await page.getByLabel("अपना लोगो चुनें").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByText("यह फोटो नहीं खुली। PNG या JPG चुनें।")).toBeVisible();
  await page.route("https://teststore.public.blob.vercel-storage.com/**", (r) => r.fulfill({ contentType: "image/png", body: png }));
  await page.getByLabel("अपना लोगो चुनें").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByLabel("छोटा आइकन चुनें")).toBeAttached();
  await expect(page.getByText("ड्राफ्ट सेव है, अभी प्रकाशित नहीं")).toBeVisible();
  await expect(page.frameLocator("iframe").locator("header img")).toHaveAttribute("src", /blob\.vercel-storage\.com/);
  await page.getByRole("button", { name: "बदलाव हटाएं" }).click();
  await expect(page.getByText("यही रूप अभी वेबसाइट पर है")).toBeVisible();
});

test("a new editor signs in, sets a password and cannot change the theme", async ({ page, browser }) => {
  const email = `editor${Date.now()}@test.in`;
  await signIn(page, OWNER.email, OWNER.password);
  await expect(page.getByRole("heading", { name: /नमस्ते/ })).toBeVisible();
  await page.goto("/admin/team");
  await page.getByLabel("नाम").fill("Test Editor");
  await page.getByLabel("ईमेल").fill(email);
  await page.locator("#role").selectOption("editor");
  await page.getByRole("button", { name: "जोड़ें" }).click();
  const first = await page.locator("code").innerText();
  await shot(page, "team", true);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, email, first);
  await expect(other).toHaveURL(/\/admin\/password$/);
  await other.goto("/admin");
  await expect(other).toHaveURL(/\/admin\/password$/);
  await other.getByLabel("नया पासवर्ड").fill("my-own-password-2");
  await other.getByLabel("फिर से लिखें").fill("my-own-password-2");
  await other.getByRole("button", { name: "पासवर्ड बदलें" }).click();
  await expect(other.getByRole("heading", { name: /नमस्ते, Test Editor/ })).toBeVisible();
  await other.goto("/admin/theme");
  await expect(other).toHaveURL(/\/admin$/);

  await page.reload();
  const row = page.locator(".row", { hasText: email });
  await row.getByLabel("खाता").selectOption("no");
  await row.getByRole("button", { name: "सेव करें" }).click();
  await expect(row.getByText("सेव हो गया")).toBeVisible();
  await other.goto("/admin");
  await expect(other).toHaveURL(/\/admin\/waiting$/);

  const mine = page.locator(".row", { hasText: OWNER.email });
  await mine.getByLabel("खाता").selectOption("no");
  await mine.getByRole("button", { name: "सेव करें" }).click();
  await expect(mine.getByText("कम से कम एक मालिक रहना जरूरी है।")).toBeVisible();
});

test("the reader site works on every screen size", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  for (const [w, h] of [[360, 740], [820, 1180], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(w === 820 ? "/en" : "/");
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll at ${w}`).toBe(true);
    await shot(page, `site-${w}`);
  }
  await page.getByRole("button", { name: "लाइट या डार्क मोड" }).click();
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.mode)).toBe("dark");
  expect((await page.goto("/no-such-page"))?.status()).toBe(404);
  expect(problems.filter((p) => !p.includes("404"))).toEqual([]);
});
