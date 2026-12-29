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
});
