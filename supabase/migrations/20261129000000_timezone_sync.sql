-- Sync Tapestry's timezone with the user's primary Google Calendar by default.
alter table settings add column timezone_sync boolean not null default true;

-- Track which calendar is primary so single-calendar syncs (webhooks) can read its timezone.
alter table calendars add column is_primary boolean not null default false;

update calendars c
set is_primary = true
from google_accounts g
where c.user_id = g.user_id and c.id = g.email;

-- Push settings changes (e.g. synced timezone) to open clients via realtime.
alter publication supabase_realtime add table settings;
