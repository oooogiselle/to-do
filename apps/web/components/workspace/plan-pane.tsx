"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  addDays,
  findFreeSlots,
  formatMinutes,
  isDoneOn,
  isRecurring,
  localDate,
  occursOn,
  parseQuickAdd,
  swatch,
  zonedInstant,
  type ComingUpReason,
  type Task,
} from "@tt/shared";
import {
  endPosition,
  fmtDay,
  fmtDue,
  fmtRelDay,
  taskColor,
  tempId,
  useAddToPlan,
  useComingUp,
  useCreateTask,
  useEvents,
  useModel,
} from "@tt/client";
import { useOpenTask } from "@/components/app-shell";
import { DailySection } from "./daily-section";
import { useCalendarAnchor, dayLabel } from "./calendar-dates";
import { PlanItem } from "./plan-item";
import { useDragState } from "./workspace-dnd";

const addBtn =
  "grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-surface text-muted hover:text-ink";

/** Coming up rows shown before "Show more". */
const COMING_UP_SHOWN = 5;

const navBtn =
  "grid h-7 w-7 place-items-center rounded-lg border border-line bg-surface text-chip-ink hover:bg-row hover:text-ink";

/**
 * My day: the to-dos planned for one date, in order, plus the repeating to-dos that come up
 * that day. The date follows the Day pane, so stepping one steps the other.
 */
export function PlanPane({ pane, now }: { pane: string; now: number }) {
  const { tasks, taskById, stepsByTask, blocks, planByDate, lists, listById, settings } = useModel();
  const tz = settings.timezone;
  const today = localDate(new Date(now), tz);
  const [anchor, setAnchor] = useCalendarAnchor("today");
  const date = anchor ?? today;
  const step = (n: number) => setAnchor(addDays(date, n) === today ? null : addDays(date, n));

  const createTask = useCreateTask();
  const addToPlan = useAddToPlan();
  const { planTarget } = useDragState();
  const [draft, setDraft] = useState("");

  const entries = (planByDate.get(date) ?? []).flatMap((item) => {
    const task = taskById.get(item.task_id);
    if (!task || isRecurring(task)) return [];
    const step = item.step_id
      ? stepsByTask.get(task.id)?.find((s) => s.id === item.step_id)
      : undefined;
    return item.step_id && !step ? [] : [{ item, task, step }];
  });
  type Entry = (typeof entries)[number];
  const routines = tasks.filter((t) => t.status === "open" && isRecurring(t) && occursOn(t, date));

  // A planned step counts as its own to-do, with its own estimate.
  const entryDone = (e: Entry) => (e.step ? e.step.done : e.task.status === "done");
  const doneCount =
    entries.filter(entryDone).length + routines.filter((t) => isDoneOn(t, date)).length;
  const totalCount = entries.length + routines.length;
  const planDone = entries.filter(entryDone).length;
  // Progress as threads: one per to-do (routines first, then the plan), in its list colour once done.
  const threads = [
    ...routines.map((t) => ({ key: t.id, color: taskColor(t, listById), done: isDoneOn(t, date) })),
    ...entries.map((e) => ({ key: e.item.id, color: taskColor(e.task, listById), done: entryDone(e) })),
  ];
  // Free time left in the day's working hours, after events and blocks (and, today, after now).
  const dayStart = zonedInstant(date, "00:00", tz).getTime();
  const dayEnd = zonedInstant(addDays(date, 1), "00:00", tz).getTime();
  const freeFrom = Math.max(dayStart, now);
  const { data: eventData } = useEvents(dayStart, dayEnd);
  const isPast = date < today;
  // Unknown (null) until the day's events have loaded; without them every gap looks free.
  const freeMin = useMemo(() => {
    if (isPast) return 0;
    if (!eventData) return null;
    const slots = findFreeSlots([...eventData.events, ...blocks], {
      workingHours: settings.working_hours,
      timezone: tz,
      from: freeFrom,
      to: dayEnd,
    });
    return Math.round(slots.reduce((s, iv) => s + (iv.end - iv.start) / 60_000, 0));
  }, [isPast, eventData, blocks, settings.working_hours, tz, freeFrom, dayEnd]);

  // Planned time is what's still to book: a to-do's upcoming blocks this day are already out of
  // free time, so they come off its estimate. Matches blocks like PlanItem: a step its own, a
  // whole to-do any of its blocks.
  const bookedMin = (taskId: string, stepId?: string) =>
    blocks
      .filter((b) => b.task_id === taskId && (!stepId || b.step_id === stepId))
      .reduce(
        (s, b) =>
          s + Math.max(0, Math.min(Date.parse(b.end), dayEnd) - Math.max(Date.parse(b.start), freeFrom)),
        0,
      ) / 60_000;
  const estimate = (t: Task) => t.estimate_min ?? settings.default_block_min;
  const entryMin = (e: Entry) =>
    e.step ? (e.step.estimate_min ?? settings.default_block_min) : estimate(e.task);
  const plannedMin = Math.round(
    entries
      .filter((e) => !entryDone(e))
      .reduce((s, e) => s + Math.max(0, entryMin(e) - bookedMin(e.task.id, e.step?.id)), 0) +
      routines
        .filter((t) => !isDoneOn(t, date))
        .reduce((s, t) => s + Math.max(0, estimate(t) - bookedMin(t.id)), 0),
  );
  const overbooked = freeMin !== null && !isPast && plannedMin > freeMin;

  const openTask = useOpenTask();
  const comingUp = useComingUp(now, date);
  const [showAllComingUp, setShowAllComingUp] = useState(false);
  const shownComingUp = showAllComingUp ? comingUp : comingUp.slice(0, COMING_UP_SHOWN);

  const thisDay = date === today ? "today" : "this day";
  /** Why a to-do (or one of its steps) is in Coming up, as a short label, and whether it's urgent. */
  const hintFor = (
    reason: ComingUpReason,
    startBy: number | null,
    dueAt: number | null,
    startDate: string | null,
  ) => {
    switch (reason) {
      case "overdue":
        return { text: "Overdue", urgent: true };
      case "at-risk":
        return { text: "Short on time", urgent: true };
      case "start-today":
        return { text: `Start ${thisDay}`, urgent: true };
      case "started":
        return startDate === date
          ? { text: `Starts ${thisDay}`, urgent: false }
          : {
              text: `Started ${fmtRelDay(zonedInstant(startDate!, "12:00", tz), tz, now)}`,
              urgent: false,
            };
      case "upcoming": {
        const by = startBy ?? dueAt;
        return { text: by === null ? "" : `Start by ${fmtRelDay(by, tz, now)}`, urgent: false };
      }
    }
  };
  const dueText = (dueAt: string) =>
    ` · due ${fmtDue(dueAt, tz, now).replace(/^(Today|Tomorrow|Yesterday)/, (w) => w.toLowerCase())}`;

  const plan = (task: Pick<Task, "id">, stepId?: string) =>
    addToPlan.mutate({
      tempId: tempId(),
      body: {
        task_id: task.id,
        step_id: stepId ?? null,
        plan_date: date,
        position: endPosition(planByDate.get(date)),
      },
    });

  // Enter adds the to-do straight away. Typed lists, priorities, repeats and dates are read as in
  // quick add; with no typed date, a one-off to-do is due on this day at 11:59pm.
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const parsed = parseQuickAdd(text, { lists, now: new Date(), timezone: tz });
    const oneOff = parsed.repeat === "none";
    const body = {
      ...parsed,
      title: parsed.title || text,
      due_at: parsed.due_at ?? (oneOff ? zonedInstant(date, "23:59", tz).toISOString() : null),
    };
    // mutateAsync, not mutate's onSuccess: that only fires for the latest call, so a to-do typed
    // right after another would leave the first one off the plan.
    createTask
      .mutateAsync({ tempId: tempId(), body })
      .then((task) => oneOff && plan(task))
      .catch(() => {}); // the hook rolls back and reports the failure
    setDraft("");
  };

  const dropAt = planTarget?.date === date ? planTarget.index : null;
  const dropLine = <li aria-hidden="true" className="h-[3px] rounded-full bg-grape" />;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        data-plan-zone={date}
        className={`min-h-0 flex-1 overflow-y-auto transition-colors ${dropAt !== null ? "bg-warn-bg/40" : ""}`}
      >
        <div className="mx-auto w-full max-w-[640px] px-6 py-6">
          <header className="flex items-center gap-1.5">
            <div className="mr-auto min-w-0">
              <h2 className="flex items-center gap-2 truncate text-[18px] font-semibold tracking-[-0.015em] text-ink">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                {dayLabel(date, today, tz)}
              </h2>
              <p className="mt-0.5 pl-4 text-[13px] text-muted">{fmtDay(date, tz, "long")}</p>
            </div>
            <button
              type="button"
              className={navBtn}
              onClick={() => step(-1)}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {date !== today && (
              <button
                type="button"
                onClick={() => setAnchor(null)}
                className="h-7 rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink hover:bg-row"
              >
                Today
              </button>
            )}
            <button type="button" className={navBtn} onClick={() => step(1)} aria-label="Next day">
              <ChevronRight className="h-4 w-4" />
            </button>
          </header>

          <p className="mt-4 text-[12px] text-muted">
            {doneCount} of {totalCount} done · {formatMinutes(plannedMin)} planned
            {freeMin !== null && (
              <>
                {" · "}
                <span className={overbooked ? "text-risk" : ""}>
                  {formatMinutes(freeMin)} free
                  {overbooked ? ` (over by ${formatMinutes(plannedMin - freeMin)})` : ""}
                </span>
              </>
            )}
          </p>
          <div
            className="mt-2.5 flex gap-1"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={totalCount}
            aria-valuenow={doneCount}
            aria-label="To-dos done"
          >
            {threads.map((th, i) => (
              <span key={th.key} className="relative h-1 flex-1 overflow-hidden rounded-full bg-line-soft">
                {th.done && (
                  <span
                    className="animate-thread-fill absolute inset-0 rounded-full"
                    style={{ background: swatch(th.color).solid, animationDelay: `${150 + i * 70}ms` }}
                  />
                )}
              </span>
            ))}
            {threads.length === 0 && <span className="h-1 flex-1 rounded-full bg-line-soft" />}
          </div>

          <div className="mt-6">
            <DailySection date={date} routines={routines} paneKey={pane} />
          </div>

          <section className="mt-7" aria-label={`Plan for ${fmtDay(date, tz, "long")}`}>
            <h3 className="flex items-center px-1 pb-1.5 text-[12px] font-semibold text-ink">
              Plan
              {entries.length > 0 && (
                <span className="ml-auto text-[11px] font-normal text-faint tabular-nums">
                  {planDone}/{entries.length}
                </span>
              )}
            </h3>
            <ol className="min-h-[60px] rounded-lg">
              {entries.map(({ item, task, step }, i) => (
                <Fragment key={item.id}>
                  {dropAt === i && dropLine}
                  <PlanItem item={item} task={task} step={step} date={date} paneKey={pane} />
                </Fragment>
              ))}
              {dropAt === entries.length && entries.length > 0 && dropLine}
              {entries.length === 0 && (
                <li className="rounded-lg border border-dashed border-line px-3 py-4 text-[13px] text-faint">
                  Nothing planned yet — drag a to-do here or type one below.
                </li>
              )}
            </ol>
            <form
              onSubmit={submit}
              className="mt-1 flex items-center gap-3 rounded-lg py-2 pr-1 pl-3 hover:bg-row"
            >
              <Plus className="h-4 w-4 shrink-0 text-faint" />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a to-do"
                aria-label="Add a to-do for this day"
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-faint focus:outline-none"
              />
            </form>
          </section>

          {!isPast && comingUp.length > 0 && (
            <section className="mt-7" aria-label="Coming up">
              <h3 className="flex items-center gap-1.5 px-1 pb-1.5 text-[12px] font-semibold text-ink">
                Coming up
                <span className="text-[11px] font-normal text-faint">· Add to this day</span>
              </h3>
              <ul>
                {shownComingUp.map((item) => {
                  const t = item.task;
                  const hint = hintFor(item.reason, item.startBy, item.dueAt, t.start_date);
                  return (
                    <li key={t.id}>
                      <div className="group flex items-center gap-3 rounded-lg py-1.5 pr-1 pl-2 hover:bg-row">
                        <button
                          type="button"
                          onClick={() => plan(t)}
                          aria-label={`Add ${t.title} to this day`}
                          className={addBtn}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openTask(t.id)}
                          className="min-w-0 flex-1 truncate text-left text-[13px] text-chip-ink hover:text-ink"
                        >
                          {t.title}
                        </button>
                        <span
                          className={`shrink-0 text-[11px] ${hint.urgent ? "text-risk" : "text-muted"}`}
                          title={
                            item.estimated
                              ? `${formatMinutes(item.neededMin)} of work not on the calendar yet`
                              : "No estimate yet, so this assumes your default block length"
                          }
                        >
                          {hint.text}
                          {t.due_at && <span className="text-faint">{dueText(t.due_at)}</span>}
                        </span>
                      </div>
                      {item.nextSteps.length > 0 && (
                        <ul className="mb-1 ml-[22px] border-l border-line-soft pl-2">
                          {item.nextSteps.map(({ step: st, reason, startBy }) => {
                            const stepHint = reason ? hintFor(reason, startBy, null, null) : null;
                            return (
                              <li
                                key={st.id}
                                className="flex items-center gap-2.5 rounded-lg py-1 pr-1 pl-1.5 hover:bg-row"
                              >
                                <button
                                  type="button"
                                  onClick={() => plan(t, st.id)}
                                  aria-label={`Add step ${st.title} to this day`}
                                  className={`${addBtn} h-5 w-5`}
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                                <span className="min-w-0 flex-1 truncate text-[12px] text-chip-ink">
                                  {st.title}
                                </span>
                                <span
                                  className={`shrink-0 text-[11px] ${stepHint?.urgent ? "text-risk" : "text-faint"}`}
                                >
                                  {st.estimate_min ? formatMinutes(st.estimate_min) : ""}
                                  {stepHint && (
                                    <>
                                      {st.estimate_min ? " · " : ""}
                                      {stepHint.text}
                                    </>
                                  )}
                                  {st.due_at && dueText(st.due_at)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
              {comingUp.length > COMING_UP_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAllComingUp((v) => !v)}
                  className="mt-1 px-2 text-[12px] text-muted hover:text-ink"
                >
                  {showAllComingUp ? "Show less" : `Show ${comingUp.length - COMING_UP_SHOWN} more`}
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
