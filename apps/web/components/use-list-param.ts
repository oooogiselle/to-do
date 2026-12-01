"use client";

import { useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * The list a page is showing (?list=<id>, set by the sidebar), and a setter that keeps the
 * other params (an open task sheet). Callers need a Suspense boundary above them.
 * Set through the History API, so switching lists doesn't wait on a server render.
 */
export function useListParam() {
  const path = usePathname();
  const params = useSearchParams();
  const setList = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(params);
      if (id) next.set("list", id);
      else next.delete("list");
      const qs = next.toString();
      window.history.replaceState(null, "", qs ? `${path}?${qs}` : path);
    },
    [path, params],
  );
  return [params.get("list"), setList] as const;
}

/**
 * Click handler for a link to another state of the page already showing (another list on
 * To-dos): changes the URL through the History API, so it doesn't wait on a server render.
 * Back still works, as with Link. Modified clicks (new tab) and other pages fall through to
 * the Link. Returns whether it handled the click.
 */
export function navigateInPage(e: React.MouseEvent<HTMLAnchorElement>, href: string): boolean {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return false;
  if (new URL(href, window.location.origin).pathname !== window.location.pathname) return false;
  e.preventDefault();
  window.history.pushState(null, "", href);
  return true;
}
