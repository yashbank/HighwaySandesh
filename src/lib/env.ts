// Public values. They are safe to show in a browser; the access rules in the
// database decide what they can do.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://highwaysandesh.in";
/** Search engines are kept out until launch. */
export const LAUNCHED = process.env.SITE_LAUNCHED === "yes";
export const connected = Boolean(SUPABASE_URL && SUPABASE_KEY);
