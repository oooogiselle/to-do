import { after } from "next/server";
import { isValidTimeZone, SettingsPatch } from "@tt/shared";
import { parseBody, route, unwrap } from "@/lib/api";
import { isDemo } from "@/lib/demo";
import { GoogleNotConnectedError, GoogleReconnectError } from "@/lib/google";
import { fetchPrimaryTimezone, rebaseAllDayEvents } from "@/lib/gcal/timezone";
import { updateTasksCalendarTimeZone } from "@/lib/gcal/write";
import { adminClient } from "@/lib/supabase/admin";

const COLUMNS =
  "working_hours, default_block_min, timezone, timezone_sync, someday_assistant, scheduling, updated_at";

/** Settings plus Google connection status (the token table itself is server-only). */
export const GET = route(async (_req, { supabase, user }) => {
  const settings = unwrap(await supabase.from("settings").select(COLUMNS).single());
  const { data: google } = await adminClient()
    .from("google_accounts")
    .select("email, needs_reconnect")
    .eq("user_id", user.id)
    .maybeSingle<{ email: string; needs_reconnect: boolean }>();
  return {
    settings,
    google: google ? { email: google.email, needs_reconnect: google.needs_reconnect } : null,
  };
});

export const PATCH = route(async (req, { supabase, user }) => {
  const body = await parseBody(req, SettingsPatch);
  if (body.timezone !== undefined && !isValidTimeZone(body.timezone)) {
    return Response.json({ error: "Unknown timezone" }, { status: 400 });
  }

  const prev = unwrap(
    await supabase.from("settings").select("timezone").eq("user_id", user.id).single(),
  ) as { timezone: string };

  const patch = { ...body };
  if (patch.timezone_sync === true && patch.timezone === undefined && !isDemo()) {
    try {
      const gcalTz = await fetchPrimaryTimezone(user.id);
      if (gcalTz) patch.timezone = gcalTz;
    } catch (err) {
      if (!(err instanceof GoogleNotConnectedError || err instanceof GoogleReconnectError)) {
        console.error("settings timezone sync", err);
      }
    }
  }

  const updated = unwrap(
    await supabase.from("settings").update(patch).eq("user_id", user.id).select(COLUMNS).single(),
  ) as { timezone: string; updated_at: string };

  if (updated.timezone !== prev.timezone) {
    await rebaseAllDayEvents(user.id, prev.timezone, updated.timezone, updated.updated_at);
    after(() =>
      updateTasksCalendarTimeZone(user.id, updated.timezone).catch((e) =>
        console.error("tasks calendar tz", e),
      ),
    );
  }
  return updated;
});
