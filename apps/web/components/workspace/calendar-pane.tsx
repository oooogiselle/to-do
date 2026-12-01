"use client";

import { useCallback, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import {
  addDays,
  eventTitle,
  findFreeSlots,
  localDate,
  zonedInstant,
  type TimeBlock,
} from "@tt/shared";
import {
  fmtDay,
  HOUR_PX,
  taskColor,
  useCompletion,
  useEvents,
  useModel,
  usePrefetchEvents,
} from "@tt/client";
import { Grid } from "@/components/timeline/grid";
import { useZoom } from "@/components/timeline/zoom";
import { dayLabel, useCalendarAnchor } from "./calendar-dates";
import { useCalendarKeys } from "./calendar-keys";
import { earliestStart, weekStart } from "./time";
import { useAskButtonHidden } from "../ask-button";

const btn =
  "grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface text-ink hover:bg-row-hover disabled:opacity-40";

/** A week (Mon–Sun) or single-day calendar of events, time blocks and open time. */
export function CalendarPane({ pane, now }: { pane: "week" | "today"; now: number }) {
  const isWeek = pane === "week";
  const { settings, blocks, taskById, stepsByTask, listById, isLoading } = useModel();
  const { isBlockDone } = useCompletion();
  const askHidden = useAskButtonHidden();
  const tz = settings.timezone;
  const today = localDate(new Date(now), tz);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const headerPx = useCallback(() => headerRef.current?.offsetHeight ?? 0, []);
  const zoom = useZoom(scrollRef, `timeline.zoom.${pane}`, headerPx);
  const [anchor, setAnchor] = useCalendarAnchor(pane);
  const current = anchor ?? today;

  const days = useMemo(() => {
    if (!isWeek) return [current];
    const start = weekStart(current, tz);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [isWeek, current, tz]);

  const from = zonedInstant(days[0]!, "00:00", tz).getTime();
  const to = zonedInstant(addDays(days.at(-1)!, 1), "00:00", tz).getTime();
  const { data: eventsData } = useEvents(from, to);
  usePrefetchEvents(from, to);
  const events = useMemo(() => eventsData?.events ?? [], [eventsData]);

  const step = (dir: -1 | 1) => setAnchor(addDays(current, dir * (isWeek ? 7 : 1)));
  const { onFocus } = useCalendarKeys(pane, {
    step,
    today: () => setAnchor(null),
    zoomBy: zoom.zoomBy,
    resetZoom: zoom.reset,
  });

  const visibleBlocks = useMemo(
    () => blocks.filter((b) => Date.parse(b.end) > from && Date.parse(b.start) < to),
    [blocks, from, to],
  );

  // Open time from now on: gaps in working hours not taken by events or scheduled blocks.
  // None until the events have loaded, or it would be drawn over meetings about to appear.
  const freeSlots = useMemo(
    () =>
      eventsData
        ? findFreeSlots([...eventsData.events, ...visibleBlocks], {
            workingHours: settings.working_hours,
            timezone: tz,
            from: Math.max(from, now),
            to,
          })
        : [],
    [eventsData, visibleBlocks, settings.working_hours, tz, from, to, now],
  );

  const blockLabel = (b: TimeBlock) => {
    const task = taskById.get(b.task_id);
    const s = b.step_id ? stepsByTask.get(b.task_id)?.find((x) => x.id === b.step_id) : null;
    return {
      title: eventTitle(null, task?.title ?? "Task", s?.title),
      color: taskColor(task, listById),
      done: isBlockDone(b),
      listName: task?.list_id ? listById.get(task.list_id)?.name : undefined,
      dueAt: task?.due_at ?? null,
    };
  };

  const title = isWeek
    ? `${fmtDay(days[0]!, tz).split(", ")[1]} – ${fmtDay(days[6]!, tz).split(", ")[1]}`
    : fmtDay(current, tz, "long");

  return (
    <div className="flex h-full min-h-0 flex-col" onPointerEnter={onFocus} onFocusCapture={onFocus}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <h2 className="mr-auto text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        <button
          type="button"
          className={btn}
          onClick={() => step(-1)}
          aria-label={isWeek ? "Previous week" : "Previous day"}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setAnchor(null)}
          title={days.includes(today) ? "Showing today" : "Back to today (t)"}
          aria-label={days.includes(today) ? undefined : "Back to today"}
          className={`h-7 rounded-lg border border-line bg-surface px-2.5 text-[12px] font-medium hover:bg-row-hover ${
            days.includes(today) ? "text-faint" : "text-ink"
          }`}
        >
          {isWeek ? "Today" : dayLabel(current, today, tz)}
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => step(1)}
          aria-label={isWeek ? "Next week" : "Next day"}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <span className="mx-1 hidden h-4 w-px bg-line sm:block" />
        <button
          type="button"
          className={btn}
          onClick={() => zoom.zoomBy(0.8)}
          disabled={!zoom.canZoomOut}
          aria-label="Zoom out"
          title="Zoom out (−, or pinch / ⌘-scroll on the grid)"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={zoom.reset}
          title="Reset zoom (0)"
          className="hidden min-w-10 text-[11px] font-medium text-muted tabular-nums hover:text-ink sm:inline"
        >
          {Math.round((zoom.hourPx / HOUR_PX) * 100)}%
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => zoom.zoomBy(1.25)}
          disabled={!zoom.canZoomIn}
          aria-label="Zoom in"
          title="Zoom in (+, or pinch / ⌘-scroll on the grid)"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 px-2.5">
        <Grid
          paneKey={pane}
          scrollRef={scrollRef}
          headerRef={headerRef}
          hourPx={zoom.hourPx}
          days={days}
          today={today}
          now={now}
          tz={tz}
          events={events}
          blocks={visibleBlocks}
          freeSlots={freeSlots}
          blockLabel={blockLabel}
          scrollToHour={earliestStart(settings.working_hours)}
          loading={isLoading}
        />
      </div>

      {/* Right padding keeps the hint clear of the floating Ask tt. button (DESIGN.md, Layout pieces). */}
      <div
        className={`flex flex-wrap items-center gap-3 py-2 pl-3 text-[11px] font-medium text-muted ${askHidden ? "pr-3" : "pr-16"}`}
      >
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[1px_3px_3px_1px] bg-sky/15 shadow-[inset_2px_0_0_var(--tt-sky)]" /> Task
        </span>
        <span className="flex items-center gap-1.5">
          <span className="grid h-2.5 w-2.5 place-items-center rounded-sm bg-event">
            <span className="h-1 w-1 rounded-full bg-sky" />
          </span>
          Google event
        </span>
        <span className="flex items-center gap-1.5">
          <span className="open-slot h-2.5 w-2.5 rounded-sm" /> Open time
        </span>
        <span className="ml-auto hidden text-faint sm:inline">
          Drag tasks or blocks onto the grid
        </span>
      </div>
    </div>
  );
}
