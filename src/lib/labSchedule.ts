// Data access and view helpers for the lab schedule (se.lab_activities).
import { supabase } from './supabase'
import { jakartaDate, type LabActivity } from '../../supabase/functions/_shared/labScheduleIcs'

export {
  ACTIVITY_CATEGORIES,
  buildLabScheduleIcs,
  jakartaDate,
  type ActivityCategory,
  type ActivityKind,
  type LabActivity,
} from '../../supabase/functions/_shared/labScheduleIcs'

const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL

/** Subscribable feed URL, or null when the build has no Supabase configured. */
export const LAB_SCHEDULE_FEED_URL: string | null = SUPABASE_URL
  ? `${SUPABASE_URL}/functions/v1/lab-schedule-ics`
  : null

/** Rows visible to the current user: published only, unless signed in as admin. */
export async function fetchLabActivities(): Promise<LabActivity[]> {
  const { data, error } = await supabase
    .schema('se')
    .from('lab_activities')
    .select('*')
    .order('start_time', { ascending: true, nullsFirst: true })
  if (error) throw error
  return data as LabActivity[]
}

/** Routine activities running today, grouped by ISO weekday (1 = Monday). */
export function weeklyRoutine(activities: LabActivity[], today = jakartaDate()) {
  const running = activities.filter(
    (a) =>
      a.kind === 'recurring' &&
      (!a.valid_from || a.valid_from <= today) &&
      (!a.valid_until || a.valid_until >= today),
  )
  return [1, 2, 3, 4, 5, 6, 7]
    .map((weekday) => ({ weekday, items: running.filter((a) => a.weekday === weekday) }))
    .filter((day) => day.items.length > 0)
}

/** Dated activities split into upcoming (soonest first) and past (latest first). */
export function datedAgenda(activities: LabActivity[], today = jakartaDate()) {
  const dated = activities
    .filter((a) => a.kind === 'dated' && a.activity_date)
    .sort((a, b) =>
      `${a.activity_date}${a.start_time ?? ''}`.localeCompare(`${b.activity_date}${b.start_time ?? ''}`),
    )
  return {
    upcoming: dated.filter((a) => a.activity_date! >= today),
    past: dated.filter((a) => a.activity_date! < today).reverse(),
  }
}

/** "13:00 - 15:00", "13:00", or "" for all-day activities. */
export function timeRange(a: LabActivity): string {
  if (!a.start_time) return ''
  const start = a.start_time.slice(0, 5)
  return a.end_time ? `${start} - ${a.end_time.slice(0, 5)}` : start
}
