import { z } from "zod";
import type { Issue } from "./issues";
import type { Story } from "./news";
import { siteText, type Lang } from "./site-text";

// The plan of the front page: which parts show, in which order, under which
// names. Unknown or broken values fall back safely, like the theme.
export const PARTS = ["rajasthan", "video", "epaper", "market", "health", "editorial", "notice"] as const;
export type Part = (typeof PARTS)[number];

const name = z.string().trim().max(60);
export const frontSchema = z.object({
  order: z.array(z.enum(PARTS)).length(PARTS.length).refine((o) => new Set(o).size === PARTS.length),
  off: z.array(z.enum(PARTS)).max(PARTS.length),
  names: z.partialRecord(z.enum(PARTS), z.object({ hi: name, en: name })),
});
export type FrontPlan = z.infer<typeof frontSchema>;
export const DEFAULT_PLAN: FrontPlan = { order: [...PARTS], off: [], names: {} };
export const parsePlan = (value: unknown): FrontPlan => { const r = frontSchema.safeParse(value); return r.success ? r.data : DEFAULT_PLAN; };

export const partName = (lang: Lang, part: Part, plan: FrontPlan) => {
  const t = siteText(lang);
  return plan.names[part]?.[lang] || { rajasthan: t.rajasthan, video: t.video, epaper: t.paperHead, market: t.market, health: t.healthFull, editorial: t.editorial, notice: t.notice }[part];
};

export type Front = { leads: Story[]; ticker: Story[]; rajasthan: Story[]; videos: Story[]; market: Story[]; health: Story[]; editorial: Story | null; paper: Issue | null; alert: string; plan: FrontPlan };

/** Sorts the newest stories into the parts of the front page. */
export function arrange(all: Story[], plan: FrontPlan, alert: string, paper: Issue | null): Front {
  const stories = all.filter((s) => s.kind === "story"), pictured = stories.filter((s) => s.img && s.sectionId === "rajasthan");
  const chosen = stories.filter((s) => s.lead && s.img).sort((a, b) => a.lead! - b.lead! || b.at.localeCompare(a.at)).slice(0, 5);
  const leads = chosen.length ? chosen : pictured.slice(0, 4), shown = new Set(leads.slice(0, 3).map((s) => s.id));
  const of = (id: string, most: number) => stories.filter((s) => s.sectionId === id).slice(0, most);
  const breaking = all.filter((s) => s.breaking);
  return {
    leads, ticker: (breaking.length ? breaking : all).slice(0, 10), rajasthan: of("rajasthan", 40).filter((s) => !shown.has(s.id)),
    videos: all.filter((s) => s.kind === "video").slice(0, 7), market: of("market", 6), health: of("health", 4), editorial: of("editorial", 1)[0] ?? null, paper, alert, plan,
  };
}
