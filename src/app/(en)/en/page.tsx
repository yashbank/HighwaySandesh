import { FrontPage } from "@/components/site/FrontPage";
import { sampleStories } from "@/components/site/sample";
import { liveTheme } from "@/lib/theme/live";
import { logoOf } from "@/lib/theme/settings";

export default async function Page() {
  const theme = await liveTheme();
  return <FrontPage lang="en" stories={sampleStories("en")} logo={logoOf(theme).logo} soundAllowed={theme.sound} />;
}
