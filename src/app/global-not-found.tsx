import "@/components/site/site.css";
import { SiteDocument } from "@/components/site/SiteDocument";

export const metadata = { title: "पेज नहीं मिला | Highway Sandesh" };

export default function NotFound() {
  return (
    <SiteDocument lang="hi">
      <main className="hs" style={{ minHeight: "100vh", display: "grid", placeContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
        <h1 className="r" style={{ fontSize: "clamp(38px, 6vw, 72px)" }}>यह पेज नहीं मिला</h1>
        <p style={{ margin: 0, fontSize: 20 }}>This page could not be found.</p>
        <p style={{ margin: 0 }}><a href="/" style={{ display: "inline-flex", alignItems: "center", minHeight: 52, padding: "0 28px", borderRadius: 26, background: "var(--red)", color: "#fff", fontWeight: 700 }}>होम पर जाएं</a></p>
      </main>
    </SiteDocument>
  );
}
