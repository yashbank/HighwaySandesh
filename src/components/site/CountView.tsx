"use client";

import { useEffect } from "react";

/** Counts one read per story in each browser tab. Sends only the story number. */
export function CountView({ id }: { id: number }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      const key = `hs-read-${id}`;
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { return; }
      void fetch(`/api/read/${id}`, { method: "POST", keepalive: true }).catch(() => {});
    }, 4000);
    return () => clearTimeout(timer);
  }, [id]);
  return null;
}
