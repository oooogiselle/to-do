"use client";

import { useCallback, useEffect, useMemo } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  EVENT_BUCKET_MS,
  eventBucketOf,
  eventBuckets,
  mergeEvents,
  mergeSync,
  HUES,
  type EventsResponse,
  toggleDoneDate,
  type DayPlanItem,
  type List,
  type Settings,
  type Step,
  type SyncResponse,
  type Task,
  type TaskResearch,
  type TimeBlock,
} from "@tt/shared";
import { useApi, type ApiClient } from "./api-context";
import { asOnServer, useHydrated } from "./hydrated";
import { usePendingDeletes } from "./pending-deletes";

/** Colors lists and tasks can take. */
export const PALETTE: string[] = [
  HUES.coral,
  HUES.sun,
  HUES.mint,
  HUES.sky,
  HUES.grape,
  HUES.pink,
  HUES.slate,
];

/** What a task shows in when neither it nor its list has a color. */
export const NO_COLOR: string = HUES.slate;

export const keys = {
  sync: ["sync"] as const,
  settings: ["settings"] as const,
  calendars: ["calendars"] as const,
  /** One 7-day bucket of calendar events (see eventBuckets); every view shares these. */
  events: (bucket: number) => ["events", bucket] as const,
};

/** The cached sync snapshot, plus when it was last pulled in full (client-only). */
export type Snapshot = SyncResponse & { full_at?: string };

/** A full pull at least this often, as a safety net for anything a delta can't carry. */
const FULL_SYNC_MS = 24 * 3_600_000;

/**
 * Everything the app owns (lists, tasks, steps, blocks, settings) in one cached snapshot.
 * The first fetch pulls everything; later ones ask only for rows changed since the cursor
 * and merge them in. While React hydrates, it reports no data, as the server rendered it.
 */
export function useSync() {
  const api = useApi();
  const qc = useQueryClient();
  const hydrated = useHydrated();
  const q = useQuery({
    queryKey: keys.sync,
    queryFn: async (): Promise<Snapshot> => {
      const prev = qc.getQueryData<Snapshot>(keys.sync);
      const fullAt = prev?.full_at ? Date.parse(prev.full_at) : 0;
      if (!prev || Date.now() - fullAt > FULL_SYNC_MS) {
        const started = new Date().toISOString();
        return { ...(await api.sync()), full_at: started };
      }
      const delta = await api.sync(prev.cursor);
      // Merge into the snapshot as it is now: a settle or optimistic patch may have landed
      // while the request was out.
      return mergeSync(qc.getQueryData<Snapshot>(keys.sync) ?? prev, delta);
    },
  });
  return hydrated ? q : asOnServer(q);
}

// Realtime invalidates events whenever calendar_events changes, so they can stay fresh longer.
const EVENTS_STALE_MS = 5 * 60_000;
const EVENTS_GC_MS = 30 * 60_000;

function eventsQuery(api: ApiClient, bucket: number) {
  return {
    queryKey: keys.events(bucket),
    queryFn: () => api.events(new Date(bucket), new Date(bucket + EVENT_BUCKET_MS)),
    staleTime: EVENTS_STALE_MS,
    gcTime: EVENTS_GC_MS,
  };
}

/**
 * Calendar events overlapping [from, to). Fetched in shared 7-day buckets rather than per
 * range, so the calendar, My day, the Due rail and slot suggestions reuse each other's cache
 * and switching pages doesn't refetch. `data` is set once every bucket has loaded.
 */
export function useEvents(from: number, to: number) {
  const api = useApi();
  const hydrated = useHydrated();
  const buckets = eventBuckets(from, to);
  const combine = useCallback(
    (results: UseQueryResult<EventsResponse>[]) => {
      const lists = results.map((r) => r.data?.events);
      const ready = lists.every((l) => l !== undefined);
      return {
        data: ready ? { events: mergeEvents(lists as EventsResponse["events"][], from, to) } : undefined,
        isLoading: results.some((r) => r.isLoading),
        error: results.find((r) => r.error)?.error ?? null,
      };
    },
    [from, to],
  );
  const result = useQueries({ queries: buckets.map((b) => eventsQuery(api, b)), combine });
  // While hydrating, render what the server did (see asOnServer).
  return hydrated ? result : { data: undefined, isLoading: false, error: null };
}

/** Loads the weeks either side of [from, to) in the background, so stepping weeks doesn't wait. */
export function usePrefetchEvents(from: number, to: number) {
  const api = useApi();
  const qc = useQueryClient();
  useEffect(() => {
    if (to <= from) return;
    const before = eventBucketOf(from) - EVENT_BUCKET_MS;
    const after = eventBucketOf(to - 1) + EVENT_BUCKET_MS;
    for (const b of [before, after]) void qc.prefetchQuery(eventsQuery(api, b));
  }, [api, qc, from, to]);
}

export function useSettings() {
  const api = useApi();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: keys.settings, queryFn: () => api.settings() });
  return hydrated ? q : asOnServer(q);
}

export function useCalendars() {
  const api = useApi();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: keys.calendars, queryFn: () => api.calendars() });
  return hydrated ? q : asOnServer(q);
}

const FALLBACK_SETTINGS: Settings = {
  working_hours: {},
  default_block_min: 60,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  timezone_sync: true,
  someday_assistant: {},
  scheduling: {},
  updated_at: "",
};

/**
 * Indexed, non-deleted views over the sync snapshot. `isLoading` means there is no snapshot
 * yet: while hydrating, while the saved planner is being restored (pending but not fetching,
 * which React Query doesn't count as loading) and on a cold first fetch. Treating those as
 * "loaded, empty" flashed empty states and let the workspace drop saved list panes.
 */
export function useModel() {
  const { data, error } = useSync();
  const isLoading = !data && !error;
  const pendingDeletes = usePendingDeletes();
  return useMemo(() => {
    const live = <T extends { deleted_at: string | null }>(rows: T[] = []) =>
      rows.filter((r) => !r.deleted_at);
    // Tasks deleted in the UI but not yet sent to the server stay hidden, with their steps and blocks.
    const kept = <T extends { task_id: string }>(rows: T[]) =>
      pendingDeletes.size ? rows.filter((r) => !pendingDeletes.has(r.task_id)) : rows;
    const lists = live(data?.lists).sort((a, b) => a.sort_order - b.sort_order);
    const tasks = live(data?.tasks).filter((t) => !pendingDeletes.has(t.id));
    const steps = kept(live(data?.steps)).sort((a, b) => a.order - b.order);
    const blocks = kept(live(data?.time_blocks));
    const taskIds = new Set(tasks.map((t) => t.id));
    const stepIds = new Set(steps.map((s) => s.id));
    // Items for a deleted task or step stay hidden.
    const dayPlanItems = live(data?.day_plan_items).filter(
      (i) => taskIds.has(i.task_id) && (!i.step_id || stepIds.has(i.step_id)),
    );
    const planByDate = new Map<string, DayPlanItem[]>();
    for (const i of [...dayPlanItems].sort((a, b) => a.position - b.position))
      planByDate.set(i.plan_date, [...(planByDate.get(i.plan_date) ?? []), i]);
    const stepsByTask = new Map<string, Step[]>();
    for (const s of steps) stepsByTask.set(s.task_id, [...(stepsByTask.get(s.task_id) ?? []), s]);
    return {
      isLoading,
      error,
      lists,
      listById: new Map(lists.map((l) => [l.id, l])),
      tasks,
      taskById: new Map(tasks.map((t) => [t.id, t])),
      stepsByTask,
      blocks,
      /** My day: planned tasks per local date, in order. */
      planByDate,
      settings: data?.settings ?? FALLBACK_SETTINGS,
    };
  }, [data, isLoading, error, pendingDeletes]);
}

/** The color a task shows in: its own, else its list's, else gray. */
export function taskColor(task: Task | undefined, listById: Map<string, List>) {
  if (task?.color) return task.color;
  return (task?.list_id && listById.get(task.list_id)?.color) || NO_COLOR;
}

// ---------- Optimistic mutations on the sync snapshot ----------

type Collection = "lists" | "tasks" | "steps" | "day_plan_items";
type RowOf<C extends Collection> = C extends "lists"
  ? List
  : C extends "tasks"
    ? Task
    : C extends "steps"
      ? Step
      : DayPlanItem;

function patchSnapshot(
  qc: QueryClient,
  fn: (s: SyncResponse) => SyncResponse,
): SyncResponse | undefined {
  const prev = qc.getQueryData<SyncResponse>(keys.sync);
  if (prev) qc.setQueryData(keys.sync, fn(prev));
  return prev;
}

/**
 * Applies an optimistic change right away, before the next paint (awaiting first leaves a
 * frame where the old state shows). React Query hands cache updates to components on its
 * notify scheduler, which is setTimeout(0) by default; the web app sets it to a microtask
 * (providers.tsx) so a gesture that clears its own preview and then mutates never paints the
 * old position in between. Then drops any in-flight refetch, which carries pre-change data;
 * a cancel reverts to the state we just set.
 */
function optimistic(qc: QueryClient, fn: (s: SyncResponse) => SyncResponse) {
  const prev = patchSnapshot(qc, fn);
  void qc.cancelQueries({ queryKey: keys.sync });
  return prev;
}

function useOptimistic<V, R>(opts: {
  mutationFn: (vars: V) => Promise<R>;
  apply: (s: SyncResponse, vars: V) => SyncResponse;
  /** Replace the optimistic row with the server's copy. */
  settle?: (s: SyncResponse, result: R, vars: V) => SyncResponse;
}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: opts.mutationFn,
    onMutate: (vars: V) => ({ prev: optimistic(qc, (s) => opts.apply(s, vars)) }),
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.sync, ctx.prev);
    },
    onSuccess: (result, vars) => {
      if (opts.settle) patchSnapshot(qc, (s) => opts.settle!(s, result, vars));
    },
  });
}

const now = () => new Date().toISOString();

function upsertRow<C extends Collection>(s: SyncResponse, c: C, row: RowOf<C>): SyncResponse {
  const rows = s[c] as RowOf<C>[];
  const exists = rows.some((r) => r.id === row.id);
  return { ...s, [c]: exists ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row] };
}

function updateRow<C extends Collection>(
  s: SyncResponse,
  c: C,
  id: string,
  patch: Partial<RowOf<C>>,
): SyncResponse {
  const rows = s[c] as RowOf<C>[];
  return { ...s, [c]: rows.map((r) => (r.id === id ? { ...r, ...patch, updated_at: now() } : r)) };
}

/**
 * Swaps an optimistic row for the server's copy. A delta can bring the server row in before
 * the create settles, so any copy already there is dropped rather than duplicated. If the
 * temp row is already gone (a full pull replaced the snapshot), the server row is upserted.
 */
function replaceTemp<R extends { id: string }>(rows: R[], tempId: string, row: R): R[] {
  if (!rows.some((r) => r.id === tempId)) {
    return rows.some((r) => r.id === row.id)
      ? rows.map((r) => (r.id === row.id ? row : r))
      : [...rows, row];
  }
  return rows.flatMap((r) => (r.id === tempId ? [row] : r.id === row.id ? [] : [r]));
}

function tempRow<T>(fields: T) {
  const t = now();
  return {
    id: tempId(),
    created_at: t,
    updated_at: t,
    deleted_at: null,
    ...fields,
  };
}

export function useCreateTask() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { tempId: string; body: Parameters<ApiClient["createTask"]>[0] }) =>
      api.createTask(v.body),
    apply: (s, v) =>
      upsertRow(s, "tasks", {
        ...tempRow({
          list_id: v.body.list_id ?? null,
          color: v.body.color ?? null,
          title: v.body.title,
          notes: v.body.notes ?? "",
          due_at: v.body.due_at ?? null,
          priority: v.body.priority ?? "none",
          estimate_min: v.body.estimate_min ?? null,
          status: "open" as const,
          completed_at: null,
          repeat: v.body.repeat ?? "none",
          repeat_days: v.body.repeat_days ?? [],
          done_dates: [],
          import_id: null,
          source_quote: null,
          link_url: v.body.link_url ?? null,
          idea_kind: v.body.idea_kind ?? null,
          horizon: v.body.horizon ?? null,
          start_date: v.body.start_date ?? null,
          research: null,
          assistant_note: v.body.assistant_note ?? null,
          overdue_kept_due: null,
        }),
        id: v.tempId,
      }),
    settle: (s, task, v) => ({ ...s, tasks: replaceTemp(s.tasks, v.tempId, task) }),
  });
}

export function useUpdateTask() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { id: string; patch: Parameters<ApiClient["updateTask"]>[1] }) =>
      api.updateTask(v.id, v.patch),
    apply: (s, v) => {
      const patch = v.patch as Partial<Task>;
      // Mirror the database trigger so "done this week" moves before the server answers.
      if (patch.status) {
        const was = s.tasks.find((t) => t.id === v.id);
        const done = patch.status === "done";
        const completed_at = done ? (was?.status === "done" ? was.completed_at : now()) : null;
        return updateRow(s, "tasks", v.id, { ...patch, completed_at });
      }
      return updateRow(s, "tasks", v.id, patch);
    },
    settle: (s, task) => upsertRow(s, "tasks", task),
  });
}

/**
 * Starts web research for a someday item (resources + effort estimate). The card shows
 * "pending" right away; the result arrives later through sync and realtime.
 */
export function useResearchTask() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (id: string) => api.research(id),
    apply: (s, id) => {
      const prev = s.tasks.find((t) => t.id === id)?.research;
      const pending: TaskResearch = {
        resources: [],
        total_min: null,
        span: null,
        session_min: null,
        basis: null,
        ...prev,
        status: "pending",
        error: null,
        requested_at: new Date().toISOString(),
      };
      return updateRow(s, "tasks", id, { research: pending });
    },
    settle: (s, task) => upsertRow(s, "tasks", task),
  });
}

export function useDeleteTask() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (id: string) => api.deleteTask(id),
    apply: (s, id) => updateRow(s, "tasks", id, { deleted_at: now() }),
  });
}

export function useDeleteTasks() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (ids: string[]) => api.deleteTasks(ids),
    apply: (s, ids) => {
      const gone = new Set(ids);
      const t = now();
      return { ...s, tasks: s.tasks.map((x) => (gone.has(x.id) ? { ...x, deleted_at: t } : x)) };
    },
  });
}

export function useCreateStep() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { tempId: string; body: Parameters<ApiClient["createStep"]>[0] }) =>
      api.createStep(v.body),
    apply: (s, v) =>
      upsertRow(s, "steps", {
        ...tempRow({
          task_id: v.body.task_id,
          title: v.body.title,
          estimate_min: v.body.estimate_min ?? null,
          order: v.body.order ?? 0,
          done: false,
          due_at: v.body.due_at ?? null,
        }),
        id: v.tempId,
      }),
    settle: (s, step, v) => ({ ...s, steps: replaceTemp(s.steps, v.tempId, step) }),
  });
}

export function useUpdateStep() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { id: string; patch: Parameters<ApiClient["updateStep"]>[1] }) =>
      api.updateStep(v.id, v.patch),
    apply: (s, v) => updateRow(s, "steps", v.id, v.patch as Partial<Step>),
    settle: (s, step) => upsertRow(s, "steps", step),
  });
}

export function useDeleteStep() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (id: string) => api.deleteStep(id),
    apply: (s, id) => updateRow(s, "steps", id, { deleted_at: now() }),
  });
}

export function useCreateList() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { tempId: string; body: Parameters<ApiClient["createList"]>[0] }) =>
      api.createList(v.body),
    apply: (s, v) =>
      upsertRow(s, "lists", {
        ...tempRow({
          name: v.body.name,
          color: v.body.color,
          sort_order: v.body.sort_order ?? 0,
          kind: v.body.kind ?? "normal",
        }),
        id: v.tempId,
      }),
    settle: (s, list, v) => ({ ...s, lists: replaceTemp(s.lists, v.tempId, list) }),
  });
}

export function useUpdateList() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { id: string; patch: Parameters<ApiClient["updateList"]>[1] }) =>
      api.updateList(v.id, v.patch),
    apply: (s, v) => updateRow(s, "lists", v.id, v.patch),
    settle: (s, list) => upsertRow(s, "lists", list),
  });
}

/** Its tasks stay; with the list gone they show under "No list". */
export function useDeleteList() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (id: string) => api.deleteList(id),
    apply: (s, id) => updateRow(s, "lists", id, { deleted_at: now() }),
  });
}

export function useUpdateSettings() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateSettings,
    onSuccess: (settings) => {
      const prevTz =
        qc.getQueryData<SyncResponse>(keys.sync)?.settings?.timezone ??
        qc.getQueryData<{ settings: Settings }>(keys.settings)?.settings.timezone;
      patchSnapshot(qc, (s) => ({ ...s, settings }));
      qc.invalidateQueries({ queryKey: keys.settings });
      if (prevTz && prevTz !== settings.timezone) {
        qc.invalidateQueries({ queryKey: ["events"] });
      }
    },
  });
}

/** Deletes the account. The caller signs out and leaves the app afterwards. */
export function useDeleteAccount() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteAccount,
    onSuccess: () => qc.clear(),
  });
}

export const isTemp = (id: string) => id.startsWith("temp-");

/**
 * A v4 UUID. `crypto.randomUUID` only exists in secure contexts (HTTPS or localhost), so
 * opening the dev server by its network address needs the getRandomValues fallback.
 */
export function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Id for an optimistic row until the server returns the real one. */
export const tempId = () => `temp-${uuid()}`;

// ---------- Time blocks (scheduling) ----------

function updateBlocks(s: SyncResponse, fn: (blocks: TimeBlock[]) => TimeBlock[]): SyncResponse {
  return { ...s, time_blocks: fn(s.time_blocks) };
}

export function useCreateBlock() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { tempId: string; body: Parameters<ApiClient["createTimeBlock"]>[0] }) =>
      api.createTimeBlock(v.body),
    onMutate: (v) => {
      const t = now();
      const temp: TimeBlock = {
        id: v.tempId,
        created_at: t,
        updated_at: t,
        deleted_at: null,
        task_id: v.body.task_id,
        step_id: v.body.step_id ?? null,
        gcal_event_id: "",
        start: v.body.start,
        end: v.body.end,
      };
      return { prev: optimistic(qc, (s) => updateBlocks(s, (b) => [...b, temp])) };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.sync, ctx.prev),
    onSuccess: (block, v) =>
      patchSnapshot(qc, (s) => updateBlocks(s, (b) => replaceTemp(b, v.tempId, block))),
  });
}

const MOVE_BLOCK = ["move-block"] as const;

/** While a move is saving, refetches return the old times; its own settle refetches anyway. */
export const blockMovesPending = (qc: QueryClient) =>
  qc.isMutating({ mutationKey: MOVE_BLOCK }) > 0;

/**
 * Moves and resizes run one at a time, so a quick move-then-resize can't land out of order on
 * the server. Once the last one settles, the snapshot is refetched: a refetch that started
 * while a move was in flight may have brought back the old times.
 */
export function useMoveBlock() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MOVE_BLOCK,
    scope: { id: "move-block" },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: MOVE_BLOCK }) <= 1)
        qc.invalidateQueries({ queryKey: keys.sync });
    },
    mutationFn: (v: { id: string; start: string; end: string }) =>
      api.moveTimeBlock(v.id, { start: v.start, end: v.end }),
    onMutate: (v) => {
      return {
        prev: optimistic(qc, (s) =>
          updateBlocks(s, (b) =>
            b.map((x) => (x.id === v.id ? { ...x, start: v.start, end: v.end } : x)),
          ),
        ),
      };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.sync, ctx.prev),
  });
}

/** Ends a block early. Queued with moves, so a trim and a restore can't land out of order. */
export function useTrimBlock() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MOVE_BLOCK,
    scope: { id: "move-block" },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: MOVE_BLOCK }) <= 1)
        qc.invalidateQueries({ queryKey: keys.sync });
    },
    mutationFn: (v: { id: string; end: string }) => api.trimTimeBlock(v.id, { end: v.end }),
    onMutate: (v) => {
      return {
        prev: optimistic(qc, (s) =>
          updateBlocks(s, (b) => b.map((x) => (x.id === v.id ? { ...x, end: v.end } : x))),
        ),
      };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.sync, ctx.prev),
  });
}

export function useDeleteBlock() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteTimeBlock(id),
    onMutate: (id) => {
      return {
        prev: optimistic(qc, (s) =>
          updateBlocks(s, (b) => b.map((x) => (x.id === id ? { ...x, deleted_at: now() } : x))),
        ),
      };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(keys.sync, ctx.prev),
  });
}

export function useRemoveUpcomingBlocks() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.removeUpcomingBlocks,
    onSettled: () => qc.invalidateQueries({ queryKey: keys.sync }),
  });
}

export function useReplaceSteps() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { taskId: string; steps: Parameters<ApiClient["replaceSteps"]>[1] }) =>
      api.replaceSteps(v.taskId, v.steps),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.sync }),
  });
}

// ---------- My day (daily plan) ----------

/** The position that puts an item after everything already on a day. */
export const endPosition = (items: DayPlanItem[] = []) =>
  items.reduce((max, i) => Math.max(max, i.position), 0) + 1;

/** The position between two neighbors; pass undefined for the start or end of the list. */
export const positionBetween = (before?: number, after?: number) =>
  before === undefined
    ? after === undefined
      ? 1
      : after - 1
    : after === undefined
      ? before + 1
      : (before + after) / 2;

export function useAddToPlan() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { tempId: string; body: Parameters<ApiClient["createDayPlanItem"]>[0] }) =>
      api.createDayPlanItem(v.body),
    apply: (s, v) =>
      upsertRow(s, "day_plan_items", {
        ...tempRow({
          task_id: v.body.task_id,
          step_id: v.body.step_id ?? null,
          plan_date: v.body.plan_date,
          position: v.body.position ?? 0,
        }),
        id: v.tempId,
      }),
    settle: (s, item, v) => ({
      ...s,
      day_plan_items: replaceTemp(s.day_plan_items, v.tempId, item),
    }),
  });
}

/** Reorders within a day or moves an item to another day. */
export function useMovePlanItem() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { id: string; patch: Parameters<ApiClient["updateDayPlanItem"]>[1] }) =>
      api.updateDayPlanItem(v.id, v.patch),
    apply: (s, v) => updateRow(s, "day_plan_items", v.id, v.patch as Partial<DayPlanItem>),
    settle: (s, item) => upsertRow(s, "day_plan_items", item),
  });
}

export function useRemoveFromPlan() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (id: string) => api.deleteDayPlanItem(id),
    apply: (s, id) => updateRow(s, "day_plan_items", id, { deleted_at: now() }),
  });
}

/**
 * Adds or removes one done date on a task. The server changes just that date (not the whole
 * array), so check-offs from another device or tab that this cache hasn't seen yet survive.
 */
export function useSetDoneDate() {
  const api = useApi();
  return useOptimistic({
    mutationFn: (v: { id: string; date: string; done: boolean }) =>
      api.setDoneDate(v.id, v.date, v.done),
    apply: (s, v) => {
      const task = s.tasks.find((t) => t.id === v.id);
      if (!task) return s;
      return updateRow(s, "tasks", v.id, { done_dates: toggleDoneDate(task.done_dates, v.date, v.done) });
    },
    settle: (s, task) => upsertRow(s, "tasks", task),
  });
}

/** Checks a repeating task off (or back on) for one local date. */
export function useToggleRoutine() {
  const setDoneDate = useSetDoneDate();
  return (task: Pick<Task, "id">, date: string, done: boolean) =>
    setDoneDate.mutate({ id: task.id, date, done });
}
