import "@/components/admin/admin.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { fontVariables } from "@/lib/fonts";

export const metadata: Metadata = { title: "एडमिन | हाईवे संदेश", robots: { index: false, follow: false }, icons: { icon: "/brand/icon-1.svg?v=1" } };

export default function AdminDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={fontVariables}>
      <body><Suspense fallback={<p style={{ padding: 40 }}>खुल रहा है…</p>}>{children}</Suspense></body>
    </html>
  );
}
