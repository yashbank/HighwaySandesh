// Checks the database rules with a real database. Needs TEST_DATABASE_URL,
// a throw-away Supabase database with the migrations applied.
import { Client } from "pg";
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const ID = { owner: "00000000-0000-4000-8000-000000000001", editor: "00000000-0000-4000-8000-000000000002", reporter: "00000000-0000-4000-8000-000000000003", stranger: "00000000-0000-4000-8000-000000000004", off: "00000000-0000-4000-8000-000000000005" };

describe.skipIf(!url)("database rules", () => {
  const db = new Client({ connectionString: url });
  const as = async (who: keyof typeof ID | "anon") => {
    await db.query("reset role");
    await db.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)", [who === "anon" ? "{}" : JSON.stringify({ sub: ID[who], role: "authenticated" }), who === "anon" ? "" : ID[who]]);
    await db.query(`set local role ${who === "anon" ? "anon" : "authenticated"}`);
  };
  /** True when the statement worked and touched at least one row. */
  const can = async (sql: string, values: unknown[] = []) => {
    await db.query("savepoint s");
    try { const r = await db.query(sql, values); await db.query("release s"); return (r.rowCount ?? 0) > 0; } catch { await db.query("rollback to s"); return false; }
  };
  const person = async (id: string, email: string, confirmed: boolean) => db.query("insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values ($1, $2, $3, '{}')", [id, email, confirmed ? new Date() : null]);

  beforeAll(() => db.connect());
  afterAll(() => db.end());
  beforeEach(async () => {
    await db.query("begin");
    await db.query("insert into staff_invites (email, role) values ('o@t.in','owner'),('e@t.in','editor'),('r@t.in','reporter'),('off@t.in','editor')");
    await person(ID.owner, "O@t.in", true); await person(ID.editor, "e@t.in", true); await person(ID.reporter, "r@t.in", true); await person(ID.stranger, "s@t.in", true); await person(ID.off, "off@t.in", true);
    await db.query("update profiles set active = false where id = $1", [ID.off]);
    await db.query("insert into theme_versions (settings) values ('{}')");
    await db.query("insert into theme_draft (settings) values ('{}') on conflict (id) do nothing");
  });
  afterEach(() => db.query("rollback"));

  it("gives rights only to invited people with a confirmed email", async () => {
    await db.query("insert into staff_invites (email, role) values ('new@t.in','owner')");
    const id = "00000000-0000-4000-8000-000000000009";
    await person(id, "new@t.in", false);
    expect((await db.query("select active from profiles where id=$1", [id])).rows[0].active).toBe(false);
    await db.query("update auth.users set email_confirmed_at = now() where id=$1", [id]);
    expect((await db.query("select active, role from profiles where id=$1", [id])).rows[0]).toEqual({ active: true, role: "owner" });
    expect((await db.query("select active from profiles where id=$1", [ID.stranger])).rows[0].active).toBe(false);
  });

  it("lets readers see the live look and nothing else", async () => {
    await as("anon");
    expect(await can("select id from theme_versions")).toBe(true);
    for (const t of ["profiles", "staff_invites", "theme_draft", "media", "activity"]) expect(await can(`select * from ${t}`), t).toBe(false);
    expect(await can("insert into theme_versions (settings) values ('{}')")).toBe(false);
  });

  it("lets only the owner change the look", async () => {
    for (const who of ["owner", "editor", "reporter", "stranger", "off"] as const) {
      await as(who);
      expect(await can("insert into theme_versions (settings, published_by) values ('{}', $1)", [ID[who]]), who).toBe(who === "owner");
      expect(await can("update theme_draft set settings='{\"a\":1}', updated_by=$1", [ID[who]]), who).toBe(who === "owner");
    }
    await as("owner");
    expect(await can("insert into theme_versions (settings, published_by) values ('{}', $1)", [ID.editor])).toBe(false);
    expect(await can("delete from theme_versions")).toBe(false);
    expect(await can("update theme_versions set settings='{}'")).toBe(false);
  });

  it("stops people from raising their own rights", async () => {
    for (const who of ["editor", "reporter", "stranger", "off"] as const) {
      await as(who);
      expect(await can("update profiles set role='owner', active=true where id=$1", [ID[who]]), who).toBe(false);
    }
    await as("owner");
    expect(await can("update profiles set role='editor' where id=$1", [ID.reporter])).toBe(true);
    expect(await can("update profiles set email='x@x.in' where id=$1", [ID.reporter])).toBe(false);
  });

  it("shows the staff list only to owners and editors", async () => {
    const count = async () => Number((await db.query("select count(*) from profiles")).rows[0].count);
    await as("editor"); expect(await count()).toBeGreaterThanOrEqual(5);
    await as("reporter"); expect(await count()).toBe(1);
    await as("off"); expect(await count()).toBe(1);
  });

  it("never leaves the site without an owner", async () => {
    await db.query("update profiles set active=false where role='owner' and id <> $1 and active", [ID.owner]).catch(() => {});
    await as("owner");
    expect(await can("update profiles set active=false where id=$1", [ID.owner])).toBe(false);
    expect(await can("update profiles set role='owner' where id=$1", [ID.editor])).toBe(true);
    expect(await can("update profiles set role='editor' where id=$1", [ID.owner])).toBe(true);
  });

  it("keeps logo files for the owner and hides files from strangers", async () => {
    const add = "insert into media (url, kind, content_type, bytes, created_by) values ($1, $2, 'image/png', 10, $3)";
    await as("reporter"); expect(await can(add, ["u1", "logo", ID.reporter])).toBe(false); expect(await can(add, ["u2", "photo", ID.reporter])).toBe(true); expect(await can(add, ["u3", "photo", ID.owner])).toBe(false);
    await as("stranger"); expect(await can("select * from media")).toBe(false); expect(await can(add, ["u4", "photo", ID.stranger])).toBe(false);
    await as("owner"); expect(await can(add, ["u5", "logo", ID.owner])).toBe(true);
  });

  it("writes a record of each change that nobody can edit", async () => {
    await as("owner");
    await db.query("insert into theme_versions (settings, published_by) values ('{}', $1)", [ID.owner]);
    expect((await db.query("select action, actor from activity order by id desc limit 1")).rows[0]).toEqual({ action: "theme.published", actor: ID.owner });
    expect(await can("delete from activity")).toBe(false);
    await as("reporter"); expect(await can("select * from activity")).toBe(false);
  });

  it("shows readers only published stories whose time has come", async () => {
    const add = "insert into stories (section_id, title_hi, status, publish_at) values ('rajasthan', $1, $2, $3)";
    await db.query(add, ["live-x", "published", new Date(Date.now() - 1000)]);
    await db.query(add, ["later-x", "published", new Date(Date.now() + 3_600_000)]);
    await db.query(add, ["draft-x", "draft", new Date(Date.now() - 1000)]);
    expect(await can(add, ["no-time", "published", null])).toBe(false);
    await as("anon");
    expect((await db.query("select title_hi from stories where title_hi like '%-x'")).rows).toEqual([{ title_hi: "live-x" }]);
    expect((await db.query("select * from search_stories('-x')")).rowCount).toBe(1);
    expect(await can("select created_by from stories")).toBe(false);
    expect(await can("select status from stories")).toBe(false);
    expect(await can(add, ["mine", "draft", null])).toBe(false);
    expect(await can("update stories set title_hi = 'x'")).toBe(false);
    expect(await can("delete from stories")).toBe(false);
    expect(await can("insert into places (id, name_hi, name_en) values ('xx', 'x', 'x')")).toBe(false);
  });

  it("refuses unsafe links in stories", async () => {
    const add = (column: string, value: string) => can(`insert into stories (section_id, title_hi, ${column}) values ('rajasthan', 'x', $1)`, [value]);
    expect(await add("cover_url", "javascript:alert(1)")).toBe(false);
    expect(await add("cover_url", "//evil.example/x.jpg")).toBe(false);
    expect(await add("cover_url", "https://a.in/x.jpg")).toBe(true);
    expect(await add("youtube_id", "short")).toBe(false);
    expect(await add("cover_pos", "0;background:url(x)")).toBe(false);
  });

  it("lets reporters write and send, and only editors publish", async () => {
    const add = "insert into stories (section_id, title_hi, status, publish_at, breaking, created_by) values ('rajasthan', 'खबर', $1, $2, $3, $4)";
    const now = new Date();
    for (const who of ["owner", "editor", "reporter", "stranger", "off"] as const) {
      const boss = who === "owner" || who === "editor", staff = boss || who === "reporter";
      await as(who);
      expect(await can(add, ["draft", null, false, ID[who]]), who).toBe(staff);
      expect(await can(add, ["review", null, false, ID[who]]), who).toBe(staff);
      expect(await can(add, ["published", now, false, ID[who]]), who).toBe(boss);
      expect(await can(add, ["draft", null, true, ID[who]]), who).toBe(boss);
      expect(await can(add, ["draft", null, false, "00000000-0000-4000-8000-0000000000ff"]), who).toBe(false);
      expect(await can("select id from stories"), who).toBe(staff);
      expect(await can("insert into places (id, name_hi, name_en) values ($1, 'अलवर', 'Alwar')", [`alwar-${who}`]), who).toBe(boss);
    }
  });

  it("keeps reporters to their own unpublished stories", async () => {
    const make = async (by: string, status: string) => (await db.query("insert into stories (section_id, title_hi, status, publish_at, created_by) values ('rajasthan', 'x', $1, now(), $2) returning id", [status, by])).rows[0].id;
    const mine = await make(ID.reporter, "draft"), live = await make(ID.reporter, "published"), other = await make(ID.editor, "draft");
    await as("reporter");
    const change = "update stories set title_hi = 'y' where id = $1";
    expect(await can(change, [mine])).toBe(true);
    for (const id of [live, other]) { expect(await can(change, [id])).toBe(false); expect(await can("delete from stories where id = $1", [id])).toBe(false); }
    for (const part of ["status = 'published', publish_at = now()", "english_checked = true, title_en = 'x'", "breaking = true", "lead = 1", "created_by = null"]) expect(await can(`update stories set ${part} where id = $1`, [mine]), part).toBe(false);
    expect(await can("delete from stories where id = $1", [mine])).toBe(true);
    await as("editor");
    expect(await can(change, [live])).toBe(true);
    expect((await db.query("select updated_by from stories where id = $1", [live])).rows[0].updated_by).toBe(ID.editor);
  });

  it("guards the front page, the pages and the read counts", async () => {
    const story = (await db.query("insert into stories (section_id, title_hi, status, publish_at) values ('rajasthan', 'x', 'published', now()) returning id")).rows[0].id;
    await db.query("insert into media (url, kind, content_type, bytes) values ('https://b/use.webp', 'photo', 'image/webp', 10)");
    for (const who of ["owner", "editor", "reporter", "stranger", "off", "anon"] as const) {
      const boss = who === "owner" || who === "editor";
      await as(who);
      expect(await can("select save_front('{}', $1)", [[story]]), who).toBe(boss);
      expect(await can("update front_settings set alert_hi = 'x'"), who).toBe(boss);
      expect(await can("update pages set body_hi = 'x'"), who).toBe(who === "owner");
      expect(await can("insert into story_views (story_id, day) values ($1, '2020-01-01')", [story]), who).toBe(false);
      expect(await can("select * from storage_use()"), who).toBe(boss || who === "reporter");
    }
    await db.query("reset role");
    expect((await db.query("select lead from stories where id = $1", [story])).rows[0].lead).toBe(1);
    const later = (await db.query("insert into stories (section_id, title_hi, status, publish_at) values ('rajasthan', 'x', 'published', now() + interval '1 hour') returning id")).rows[0].id;
    await as("anon");
    for (const id of [story, story, later]) await db.query("select count_view($1)", [id]);
    expect(await can("select * from story_views")).toBe(false);
    await as("reporter");
    expect((await db.query("select views::int from story_views where story_id = any ($1)", [[story, later]])).rows).toEqual([{ views: 2 }]);
  });

  it("removes only photos that no story uses", async () => {
    await db.query("insert into media (url, kind, content_type, bytes, created_at) values ('https://b/a.webp','photo','image/webp',10, now() - interval '2 days'), ('https://b/b.webp','photo','image/webp',10, now() - interval '2 days'), ('https://b/c.webp','photo','image/webp',10, now() - interval '2 days'), ('https://b/new.webp','photo','image/webp',10, now()), ('https://b/logo.png','logo','image/png',10, now() - interval '2 days')");
    await db.query("insert into stories (section_id, title_hi, cover_url, gallery) values ('rajasthan', 'x', 'https://b/a.webp', array['https://b/b.webp'])");
    await as("editor");
    expect((await db.query("select url from unused_photos()")).rows).toEqual([{ url: "https://b/c.webp" }]);
    for (const [url, ok] of [["a.webp", false], ["b.webp", false], ["logo.png", false], ["c.webp", true]] as const) expect(await can("delete from media where url = $1", [`https://b/${url}`]), url).toBe(ok);
    await as("reporter"); expect(await can("delete from media where url = 'https://b/new.webp'")).toBe(false);
  });

  it("keeps draft and future issues away from readers", async () => {
    const pages = JSON.stringify([{ src: "https://x.in/a.webp", small: "https://x.in/b.webp", w: 2000, h: 3200 }]);
    const add = (day: string, status: string, at: string | null) => db.query("insert into issues (day, status, publish_at, pages) values ($1, $2, $3, $4) returning id", [day, status, at, pages]);
    const live = (await add("2031-01-01", "published", "2020-01-01")).rows[0].id;
    await add("2031-01-02", "published", "2099-01-01"); await add("2031-01-03", "draft", null);
    await db.query("insert into issue_pages (issue_id, page, lines) values ($1, 1, '[]')", [live]);
    await as("anon");
    expect((await db.query("select id from issues where day >= '2031-01-01'")).rows.map((r) => r.id)).toEqual([live]);
    expect(await can("select * from issue_pages")).toBe(false);
    expect(await can("select created_by from issues")).toBe(false);
    for (const who of ["owner", "editor", "reporter", "stranger", "off"] as const) {
      const boss = who === "owner" || who === "editor";
      await as(who);
      expect(await can("select page from issue_pages where page = 1"), who).toBe(boss || who === "reporter");
      expect(await can("insert into issues (day, pages, created_by) values ('2031-02-01', $1, $2)", [pages, ID[who]]), who).toBe(boss);
      expect(await can("update issues set number = 'x' where id = $1", [live]), who).toBe(boss);
      if (!boss) expect(await can("delete from issues where id = $1", [live]), who).toBe(false);
      await db.query("reset role"); await db.query("delete from issues where day = '2031-02-01'");
    }
  });

  it("removes a page picture only when no issue uses it", async () => {
    await db.query("insert into media (url, kind, content_type, bytes, created_at) values ('https://x.in/used.webp','epaper','image/webp',10, now() - interval '3 days'), ('https://x.in/spare.webp','epaper','image/webp',10, now() - interval '3 days')");
    await db.query("insert into issues (day, pages) values ('2031-03-01', '[{\"src\":\"https://x.in/used.webp\",\"small\":\"https://x.in/used.webp\",\"w\":2000,\"h\":3200}]')");
    await as("reporter");
    expect(await can("delete from media where url = 'https://x.in/spare.webp'")).toBe(false);
    await as("editor");
    expect((await db.query("select url from unused_photos() where url like 'https://x.in/%'")).rows).toEqual([{ url: "https://x.in/spare.webp" }]);
    expect(await can("delete from media where url = 'https://x.in/used.webp'")).toBe(false);
    expect(await can("delete from media where url = 'https://x.in/spare.webp'")).toBe(true);
  });
});
