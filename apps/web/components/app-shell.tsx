"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Sidebar } from "./sidebar";
import { NoticeBanner } from "./notice-banner";
import { QuickAdd } from "./quick-add";
import { TaskSheet } from "./task-sheet";
import { AssistantProvider } from "./assistant/assistant-context";
import { AssistantPanel } from "./assistant/assistant-panel";
import { AskButtonArea } from "./ask-button";

/**
 * Opens a task's detail sheet by setting ?task=<id> on the current page; `panel` opens it
 * on that panel (?panel=schedule). Closing (null) clears both.
 *
 * Uses the History API rather than router.replace: the sheet is client state, and a router
 * navigation would wait on a fresh server render before anything moved. Next keeps
 * useSearchParams in sync with replaceState.
 */
export function useOpenTask() {
  const path = usePathname();
  const params = useSearchParams();
  return useCallback(
    (id: string | null, opts?: { panel?: "schedule" }) => {
      const next = new URLSearchParams(params);
      if (id) next.set("task", id);
      else next.delete("task");
      if (id && opts?.panel) next.set("panel", opts.panel);
      else next.delete("panel");
      const qs = next.toString();
      window.history.replaceState(null, "", qs ? `${path}?${qs}` : path);
    },
    [path, params],
  );
}

function OpenTaskSheet() {
  const params = useSearchParams();
  const taskId = params.get("task");
  const openTask = useOpenTask();
  return taskId ? (
    <TaskSheet
      key={taskId}
      taskId={taskId}
      initialPanel={params.get("panel") === "schedule" ? "schedule" : null}
      onClose={() => openTask(null)}
    />
  ) : null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [quickAdd, setQuickAdd] = useState(false);
  const closeQuickAdd = useCallback(() => setQuickAdd(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickAdd(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AssistantProvider>
      <div className="h-dvh w-full bg-surface">
        <div className="relative flex h-full w-full flex-col overflow-hidden md:flex-row">
          <Sidebar onQuickAdd={() => setQuickAdd(true)} />
          <div className="relative flex min-h-0 min-w-0 flex-1">
            <AskButtonArea>
              <main className="min-h-0 min-w-0 flex-1 bg-surface">{children}</main>
            </AskButtonArea>
          </div>
          <Suspense>
            <AssistantPanel />
          </Suspense>
        </div>
        <QuickAdd open={quickAdd} onClose={closeQuickAdd} />
        <NoticeBanner />
        <Suspense>
          <OpenTaskSheet />
        </Suspense>
      </div>
    </AssistantProvider>
  );
}
