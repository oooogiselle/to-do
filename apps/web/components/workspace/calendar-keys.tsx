"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { isCalendarPane, type PaneId, type WorkspaceLayout } from "./layout";

export type CalendarControls = {
  step: (dir: -1 | 1) => void;
  today: () => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
};

type Registry = {
  register: (pane: "week" | "today", c: CalendarControls | null) => void;
  focus: (pane: "week" | "today") => void;
};

const RegistryContext = createContext<Registry | null>(null);

/** Lets a calendar pane take the timeline keyboard shortcuts while it's the one in use. */
export function useCalendarKeys(pane: "week" | "today", controls: CalendarControls) {
  const registry = useContext(RegistryContext);
  const latest = useRef(controls);
  useEffect(() => {
    latest.current = controls;
  });
  useEffect(() => {
    if (!registry) return;
    registry.register(pane, {
      step: (d) => latest.current.step(d),
      today: () => latest.current.today(),
      zoomBy: (f) => latest.current.zoomBy(f),
      resetZoom: () => latest.current.resetZoom(),
    });
    return () => registry.register(pane, null);
  }, [registry, pane]);
  return { onFocus: () => registry?.focus(pane) };
}

/**
 * Timeline shortcuts for the workspace: ←/→ and t move the calendar in use (the last one
 * pointed at or focused, else the active tab), = - 0 zoom it, d/w bring up Today/Week.
 */
export function CalendarKeys({
  layout,
  onShow,
  children,
}: {
  layout: WorkspaceLayout;
  onShow: (pane: "week" | "today") => void;
  children: React.ReactNode;
}) {
  // One stable store for the component's life: the registered panes and the one in use.
  const [store] = useState(() => {
    const panes = new Map<"week" | "today", CalendarControls>();
    const state: { focused: "week" | "today" | null } = { focused: null };
    const registry: Registry = {
      register: (pane, c) => {
        if (c) panes.set(pane, c);
        else panes.delete(pane);
      },
      focus: (pane) => {
        state.focused = pane;
      },
    };
    return { panes, state, registry };
  });

  const latestLayout = useRef(layout);
  const latestShow = useRef(onShow);
  useEffect(() => {
    latestLayout.current = layout;
    latestShow.current = onShow;
  });

  useEffect(() => {
    const target = () => {
      const l = latestLayout.current;
      const focused = store.state.focused;
      if (focused && store.panes.has(focused)) return store.panes.get(focused)!;
      const active = l.activeCenter;
      if (active && isCalendarPane(active) && store.panes.has(active))
        return store.panes.get(active)!;
      const first = ([...l.left, ...l.center, ...l.right] as PaneId[]).find(
        (p): p is "week" | "today" => isCalendarPane(p) && store.panes.has(p),
      );
      return first ? store.panes.get(first)! : null;
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "d" || e.key === "w") {
        const pane = e.key === "d" ? "today" : "week";
        store.state.focused = pane;
        return latestShow.current(pane);
      }
      const c = target();
      if (!c) return;
      if (e.key === "ArrowLeft") c.step(-1);
      else if (e.key === "ArrowRight") c.step(1);
      else if (e.key === "t") c.today();
      else if (e.key === "=" || e.key === "+") c.zoomBy(1.25);
      else if (e.key === "-") c.zoomBy(0.8);
      else if (e.key === "0") c.resetZoom();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);

  return <RegistryContext.Provider value={store.registry}>{children}</RegistryContext.Provider>;
}
