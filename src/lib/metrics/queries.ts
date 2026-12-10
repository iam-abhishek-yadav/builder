import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/db";

export type WeekMetrics = {
  /** Monday 00:00 UTC that starts the week. */
  week: Date;
  /** Signed-in people who did anything that week. */
  activeUsers: number;
  /** Signed-in people active this week who were also active the week before. */
  returningUsers: number;
  /** Everyone, anonymous visitors included. */
  activeVisitors: number;
  returningVisitors: number;
  signUps: number;
  practiceDone: number;
  /** Days someone answered in the daily review (one per person per UTC day). */
  reviewDays: number;
  articlesRead: number;
  jobsOpened: number;
};

/** The current week and the `weeks - 1` before it, newest first. Weeks run Monday–Sunday, UTC. */
export async function getWeeklyMetrics(weeks = 9): Promise<WeekMetrics[]> {
  const { rows } = await db.execute<{
    week: string;
    active_users: number;
    returning_users: number;
    active_visitors: number;
    returning_visitors: number;
    sign_ups: number;
    practice_done: number;
    review_days: number;
    articles_read: number;
    jobs_opened: number;
  }>(sql`
    with bounds as (
      -- One extra week back, so the oldest shown week can count returners.
      select date_trunc('week', now() at time zone 'UTC') - make_interval(weeks => ${weeks}) as since
    ),
    ev as (
      select date_trunc('week', created_at at time zone 'UTC') as week, kind, user_id,
        coalesce(user_id, 'v:' || visitor_id::text) as actor
      from usage_event, bounds
      where created_at >= (bounds.since at time zone 'UTC')
    ),
    actors as (
      select distinct week, actor, user_id is not null as signed_in from ev
    ),
    weeks as (
      select generate_series(
        date_trunc('week', now() at time zone 'UTC') - make_interval(weeks => ${weeks - 1}),
        date_trunc('week', now() at time zone 'UTC'),
        interval '1 week'
      ) as week
    )
    select
      w.week::text as week,
      (select count(*) from actors a where a.week = w.week and a.signed_in)::int as active_users,
      (select count(*) from actors a join actors p on p.actor = a.actor and p.week = a.week - interval '1 week'
        where a.week = w.week and a.signed_in)::int as returning_users,
      (select count(*) from actors a where a.week = w.week)::int as active_visitors,
      (select count(*) from actors a join actors p on p.actor = a.actor and p.week = a.week - interval '1 week'
        where a.week = w.week)::int as returning_visitors,
      (select count(*) from ev where ev.week = w.week and kind = 'signed_up')::int as sign_ups,
      (select count(*) from ev where ev.week = w.week and kind = 'practice_done')::int as practice_done,
      (select count(*) from ev where ev.week = w.week and kind = 'review_done')::int as review_days,
      (select count(*) from ev where ev.week = w.week and kind = 'article_read')::int as articles_read,
      (select count(*) from ev where ev.week = w.week and kind = 'job_opened')::int as jobs_opened
    from weeks w
    order by w.week desc
  `);
  return rows.map((r) => ({
    week: new Date(`${r.week.replace(" ", "T")}Z`),
    activeUsers: r.active_users,
    returningUsers: r.returning_users,
    activeVisitors: r.active_visitors,
    returningVisitors: r.returning_visitors,
    signUps: r.sign_ups,
    practiceDone: r.practice_done,
    reviewDays: r.review_days,
    articlesRead: r.articles_read,
    jobsOpened: r.jobs_opened,
  }));
}

/** Share of last week's actives who came back this week, or null when last week had none. */
export function returnRate(returning: number, previousActive: number): number | null {
  return previousActive > 0 ? returning / previousActive : null;
}
