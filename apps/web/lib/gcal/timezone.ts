import "server-only";
import type { calendar_v3 } from "@googleapis/calendar";
import { isValidTimeZone, rebaseAllDayRange } from "@tt/shared";
import { calendarClient } from "@/lib/google";
import { updateTasksCalendarTimeZone } from "@/lib/gcal/write";
import { adminClient } from "@/lib/supabase/admin";

const PAGE = 1000;
const UPSERT_CHUNK = 500;

type AllDayEventRow = {
  user_id: string;
  calendar_id: string;
  gcal_event_id: string;
  title: string;
  start: string;
  end: string;
  all_day: boolean;
  busy: boolean;
  color: string | null;
};

/**
 * Re-encodes cached all-day Google Calendar events from `fromTz` local midnights to `toTz` local
 * midnights so they stay pinned to the same calendar dates after a timezone change.
 *
 * When `beforeUpdatedAt` is given, only rows written before that timestamp are touched, so events
 * synced concurrently after the timezone changed are never shifted twice.
 */
export async function rebaseAllDayEvents(
  userId: string,
  fromTz: string,
  toTz: string,
  beforeUpdatedAt?: string,
): Promise<number> {
  if (fromTz === toTz || !isValidTimeZone(fromTz) || !isValidTimeZone(toTz)) return 0;
  const db = adminClient();
  const changed: AllDayEventRow[] = [];

  for (let from = 0; ; from += PAGE) {
    let q = db
      .from("calendar_events")
      .select("user_id, calendar_id, gcal_event_id, title, start, end, all_day, busy, color")
      .eq("user_id", userId)
      .eq("all_day", true)
      .order("calendar_id")
      .order("gcal_event_id")
      .range(from, from + PAGE - 1);
    if (beforeUpdatedAt) q = q.lt("updated_at", beforeUpdatedAt);
    const { data, error } = await q.returns<AllDayEventRow[]>();
    if (error) throw new Error(error.message);
    for (const row of data) {
      const next = rebaseAllDayRange(row.start, row.end, fromTz, toTz);
      if (next.start !== row.start || next.end !== row.end) {
        changed.push({ ...row, start: next.start, end: next.end });
      }
    }
    if (data.length < PAGE) break;
  }

  for (let i = 0; i < changed.length; i += UPSERT_CHUNK) {
    const { error } = await db
      .from("calendar_events")
      .upsert(changed.slice(i, i + UPSERT_CHUNK) as never);
    if (error) throw new Error(error.message);
  }
  return changed.length;
}

/** Reads the user's primary Google Calendar timezone via `calendarList.get("primary")`. */
export async function fetchPrimaryTimezone(
  userId: string,
  existingClient?: calendar_v3.Calendar,
): Promise<string | null> {
  const gcal = existingClient ?? (await calendarClient(userId));
  const { data } = await gcal.calendarList.get({ calendarId: "primary" });
  return data.timeZone && isValidTimeZone(data.timeZone) ? data.timeZone : null;
}

/**
 * Applies a timezone reported by Google Calendar to `settings.timezone` when `timezone_sync` is
 * enabled. Uses an atomic compare-and-swap on the previous timezone so concurrent syncs never
 * rebase all-day events twice.
 */
export async function applyGoogleTimezone(
  userId: string,
  gcalTz: string | null | undefined,
  existingClient?: calendar_v3.Calendar,
): Promise<{ timezone: string; changed: boolean } | null> {
  if (!gcalTz || !isValidTimeZone(gcalTz)) return null;
  const db = adminClient();
  const { data: current, error: readErr } = await db
    .from("settings")
    .select("timezone, timezone_sync")
    .eq("user_id", userId)
    .maybeSingle<{ timezone: string; timezone_sync: boolean }>();
  if (readErr) throw new Error(readErr.message);
  if (!current) return null;
  if (!current.timezone_sync || current.timezone === gcalTz) {
    return { timezone: current.timezone, changed: false };
  }

  const { data: updated, error: updateErr } = await db
    .from("settings")
    .update({ timezone: gcalTz })
    .eq("user_id", userId)
    .eq("timezone", current.timezone)
    .eq("timezone_sync", true)
    .select("timezone, updated_at")
    .maybeSingle<{ timezone: string; updated_at: string }>();
  if (updateErr) throw new Error(updateErr.message);
  if (!updated) {
    const { data: latest } = await db
      .from("settings")
      .select("timezone")
      .eq("user_id", userId)
      .maybeSingle<{ timezone: string }>();
    return latest ? { timezone: latest.timezone, changed: false } : null;
  }

  await rebaseAllDayEvents(userId, current.timezone, updated.timezone, updated.updated_at);
  await updateTasksCalendarTimeZone(userId, updated.timezone, existingClient);
  return { timezone: updated.timezone, changed: true };
}

/** Pulls the primary Google Calendar timezone and applies it when `timezone_sync` is enabled. */
export async function syncGoogleTimezone(
  userId: string,
  existingClient?: calendar_v3.Calendar,
): Promise<boolean> {
  const db = adminClient();
  const { data: current, error } = await db
    .from("settings")
    .select("timezone_sync")
    .eq("user_id", userId)
    .maybeSingle<{ timezone_sync: boolean }>();
  if (error) throw new Error(error.message);
  if (!current?.timezone_sync) return false;

  const gcal = existingClient ?? (await calendarClient(userId));
  const tz = await fetchPrimaryTimezone(userId, gcal);
  const res = await applyGoogleTimezone(userId, tz, gcal);
  return !!res?.changed;
}
