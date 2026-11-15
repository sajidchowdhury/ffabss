"use client";

/**
 * NoticeViewCounter (§S11-b) — fires one view POST per mount to the
 * rate-limited public endpoint; keeps render-side effects out of RSC.
 */
import { useEffect } from "react";

export function NoticeViewCounter({ slug }: { slug: string }) {
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/notices/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
      signal: controller.signal,
    }).catch(() => {
      /* view counting is best-effort */
    });
    return () => controller.abort();
  }, [slug]);

  return null;
}
