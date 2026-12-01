# Supabase keep-alive

The `Supabase Keep Alive` GitHub Actions workflow makes a small read through the
Supabase Data API three times daily: 02:17, 10:17, and 18:17 UTC.
The runs are eight hours apart and avoid the top of the hour. It can also be started manually. It uses the
existing public key and row-level security; it does not modify records, call the
caption-generation API, or require a service-role key.

## Enable it

1. In this GitHub repository, open **Settings → Secrets and variables → Actions**.
2. Add these **repository secrets** from your local `.env.local`:
   - `SUPABASE_URL`: the value of `NEXT_PUBLIC_SUPABASE_URL`.
   - `SUPABASE_ANON_KEY`: the value of `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
     The current public publishable key is supported too.
3. Commit the workflow to the repository's **default branch** (currently
   `baseline`). A copy on a feature branch alone does not activate its schedule.
4. Open **Actions → Supabase Keep Alive → Run workflow** and confirm the read
   returns HTTP 200. If the project is already paused, resume it in Supabase first.

The job needs no checkout, npm install, database password, or GitHub write
permissions. It discards the response body and fails on HTTP errors, missing
secrets, and network failures. Transient errors are retried within a short timeout.

## Scheduling limits

This is a best-effort activity check, not a guarantee against pausing. Supabase
may pause Free Plan projects with low activity over seven days. GitHub schedules
can be delayed or dropped, and public-repository schedules are disabled after
60 days without repository activity. Check Actions periodically and re-enable
the workflow if necessary.

References:
- https://supabase.com/docs/guides/deployment/going-into-prod
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule

## Why the schedule changed

On November 28, 2026, the scheduled read failed because the project's hostname
could not resolve. Supabase reported the project as paused (`INACTIVE`). Earlier
runs on November 16, 19, 22, and 25 had succeeded. After restoring the project,
the same workflow returned HTTP 200 without changing its query or credentials.
The exact project-specific pause reason was not available in the checked logs.

The previous schedule made one database read every three days. Supabase evaluates
sufficient activity across a seven-day window, rather than documenting a simple
seven-day countdown reset by any single request. Its guidance says a few user
database requests each day are typically enough. Three small reads per day better
match that guidance, but remain best effort; a successful ping does not guarantee
that the project is exempt from inactivity pausing.

Apply the updated workflow to the default branch for the new schedule to take
effect. Rerunning an old failed run uses that run's existing workflow revision;
it does not install a new schedule. If a warning email arrives, inspect the
project in Supabase and verify recent Actions runs. A workflow cannot read from
a project that is already paused: resume it first, wait until the database is
healthy, and then run the check. Do not change row-level security or introduce a
service-role key to address pausing.

Supabase's documented way to prevent inactivity pausing is a paid plan. This
workflow does not upgrade the project, incur a plan subscription, or guarantee
continuous availability.

Additional reference:
- https://supabase.com/docs/guides/platform/free-project-pausing
