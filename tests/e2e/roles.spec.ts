import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const system = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const OWNER = { email: "owner@test.in", password: "owner-password-1" };
const shots = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const signIn = async (page: Page, email: string, password: string) => {
  await page.goto("/admin/login");
  await page.getByLabel("ईमेल").fill(email);
  await page.getByLabel("पासवर्ड", { exact: true }).fill(password);
  await page.getByRole("button", { name: "लॉगिन करें" }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
};
const setOwn = async (page: Page, password: string) => {
  await expect(page).toHaveURL(/\/admin\/password$/);
  await page.getByLabel("नया पासवर्ड").fill(password);
  await page.getByLabel("फिर से लिखें").fill(password);
  await page.getByRole("button", { name: "पासवर्ड बदलें" }).click();
  await expect(page.getByRole("heading", { name: /नमस्ते/ })).toBeVisible();
};
const PAGES = { stories: "/admin/stories", write: "/admin/stories/new", epaper: "/admin/epaper", front: "/admin/front", storage: "/admin/storage", info: "/admin/pages", theme: "/admin/theme", team: "/admin/team" };
const MAY: Record<string, (keyof typeof PAGES)[]> = {
  owner: ["stories", "write", "epaper", "front", "storage", "info", "theme", "team"],
  editor: ["stories", "write", "epaper", "front", "storage"],
  reporter: ["stories", "write"],
};
/** What the menu offers and what an address typed by hand opens must both match the role. */
const check = async (page: Page, role: string) => {
  await page.goto("/admin");
  const menu = await page.locator("nav a.nv").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  for (const [name, path] of Object.entries(PAGES)) {
    const may = MAY[role].includes(name as keyof typeof PAGES);
    expect(menu.includes(path), `${role} menu: ${name}`).toBe(may);
    await page.goto(path);
    await expect(page, `${role} opens ${name}`).toHaveURL(may ? new RegExp(`${path}$`) : /\/admin$/);
    await expect(page.locator("h1:visible").first()).toBeVisible();
  }
};

test.describe.configure({ mode: "serial" });
let videos: number[] = [];
const made: string[] = [];
test.beforeAll(async () => {
  await system.from("staff_invites").upsert({ email: OWNER.email, role: "owner", full_name: "Test Owner" });
  const { error } = await system.auth.admin.createUser({ ...OWNER, email_confirm: true });
  if (error && error.code !== "email_exists") throw error;
  const { data } = await system.from("stories").update({ status: "draft" }).eq("kind", "video").eq("status", "published").select("id");
  videos = (data ?? []).map((v) => v.id);
});
test.afterAll(async () => {
  // Extra owners would change what the "last owner" test sees.
  const { data } = await system.from("profiles").select("id").in("email", made);
  for (const p of data ?? []) await system.auth.admin.deleteUser(p.id);
  if (videos.length) await system.from("stories").update({ status: "published" }).in("id", videos); });

test("owner, editor and reporter each get their own rights", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page, OWNER.email, OWNER.password);
  await expect(page.getByRole("heading", { name: /नमस्ते/ })).toBeVisible();
  const at = Date.now();
  for (const role of ["owner", "editor", "reporter"]) {
    const email = `${role}${at}@test.in`; made.push(email);
    await page.goto("/admin/team");
    await page.getByLabel("नाम").fill(`Second ${role}`);
    await page.getByLabel("ईमेल").fill(email);
    await page.locator("#role").selectOption(role);
    await page.getByRole("button", { name: "जोड़ें" }).click();
    const first = await page.locator("code").innerText();
    const other = await (await browser.newContext()).newPage();
    await signIn(other, email, first);
    await setOwn(other, `${role}-own-password-1`);
    await check(other, role);

    if (role === "reporter") {
      // A role change and a new password work at once.
      await page.reload();
      const row = page.locator(".row", { hasText: email });
      await row.getByLabel("काम").selectOption("editor");
      await row.getByRole("button", { name: "सेव करें" }).click();
      await expect(row.getByText("सेव हो गया")).toBeVisible();
      await check(other, "editor");
      await row.getByRole("button", { name: "नया पासवर्ड दें" }).click();
      const second = await row.locator("code").innerText();
      const again = await (await browser.newContext()).newPage();
      await signIn(again, email, second);
      await setOwn(again, "reporter-own-password-2");
    }
    if (role === "owner") {
      // The second owner can run the team too, and one owner may leave while another stays.
      await other.goto("/admin/team");
      const row = other.locator(".row", { hasText: OWNER.email });
      await row.getByLabel("काम").selectOption("editor");
      await row.getByRole("button", { name: "सेव करें" }).click();
      await expect(row.getByText("सेव हो गया")).toBeVisible();
      await row.getByLabel("काम").selectOption("owner");
      await row.getByRole("button", { name: "सेव करें" }).click();
      await expect(row.getByText("सेव हो गया")).toBeVisible();
      await expect(row.getByLabel("काम")).toHaveValue("owner");
    }
  }
});

test("with no videos, readers get a kind word and the owner a reminder", async ({ page }) => {
  test.setTimeout(300_000);
  for (const [path, head, go] of [["/videos", "वीडियो जल्द आ रहे हैं", "ताजा खबरें पढ़ें"], ["/en/videos", "Videos are coming soon", "Read the latest stories"]]) {
    await expect.poll(async () => { await page.goto(path); return page.getByRole("heading", { name: head }).count(); }, { timeout: 90_000, intervals: [1500] }).toBe(1);
    await shot(page, `novideos${path.replace(/\//g, "-")}`);
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shot(page, `novideos${path.replace(/\//g, "-")}-phone`);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("link", { name: go }).click();
    await expect(page).toHaveURL(path.startsWith("/en") ? /\/en$/ : /\/$/);
    await expect.poll(async () => { await page.reload(); return page.locator("#video").count(); }, { timeout: 90_000, intervals: [1500] }).toBe(0);
    await expect(page.locator('header a[href$="/videos"]')).toHaveCount(0);
  }
  await signIn(page, OWNER.email, OWNER.password);
  await page.getByRole("link", { name: "पहला वीडियो जोड़ें" }).click();
  await expect(page).toHaveURL(/kind=video/);
});
