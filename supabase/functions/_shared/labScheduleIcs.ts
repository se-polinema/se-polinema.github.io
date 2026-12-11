// iCalendar builder for se.lab_activities. Dependency-free on purpose: the
// lab-schedule-ics Edge Function (Deno) and the site (src/lib/labSchedule.ts)
// both import this file, so the subscribed feed and the download cannot drift.

export type ActivityKind = 'recurring' | 'dated'

export const ACTIVITY_CATEGORIES = [
  'meeting',
  'reading-group',
  'workshop',
  'open-lab',
  'seminar',
  'deadline',
  'other',
] as const
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number]

export interface LabActivity {
  id: string
  kind: ActivityKind
  category: ActivityCategory
  title: string
  title_id: string | null
  description: string | null
  description_id: string | null
  weekday: number | null
  valid_from: string | null
  valid_until: string | null
  activity_date: string | null
  start_time: string | null
  end_time: string | null
  location: string | null
  location_id: string | null
  url: string | null
  published: boolean
  created_at: string
}

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** Today's calendar date (YYYY-MM-DD) in the lab's timezone. */
export function jakartaDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** First date on or after `from` that falls on the ISO weekday (1 = Monday). */
export function firstWeekdayOnOrAfter(from: string, weekday: number): string {
  const current = new Date(`${from}T00:00:00Z`).getUTCDay() || 7
  return addDays(from, (weekday - current + 7) % 7)
}

function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
    .replace(/\r/g, '')
}

// RFC 5545 limits content lines to 75 octets; continuations start with a space.
function fold(line: string): string {
  const encoder = new TextEncoder()
  let out = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    if (size + bytes > 75) {
      out += '\r\n '
      size = 1
    }
    out += char
    size += bytes
  }
  return out
}

const compactDate = (date: string) => date.replace(/-/g, '')
const compactTime = (time: string) => time.slice(0, 8).replace(/:/g, '').padEnd(6, '0')

function buildVevent(a: LabActivity, lang: 'en' | 'id', stamp: string): string[] {
  const pick = (en: string | null, id: string | null) => (lang === 'id' && id ? id : en)

  let date = a.activity_date
  if (a.kind === 'recurring') {
    if (!a.weekday) return []
    const from = a.valid_from ?? jakartaDate(new Date(a.created_at))
    date = firstWeekdayOnOrAfter(from, a.weekday)
    if (a.valid_until && date > a.valid_until) return []
  }
  if (!date) return []

  const lines = ['BEGIN:VEVENT', `UID:${a.id}@se.polinema.ac.id`, `DTSTAMP:${stamp}`]

  if (a.start_time) {
    lines.push(`DTSTART;TZID=Asia/Jakarta:${compactDate(date)}T${compactTime(a.start_time)}`)
    if (a.end_time) lines.push(`DTEND;TZID=Asia/Jakarta:${compactDate(date)}T${compactTime(a.end_time)}`)
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(date)}`)
    lines.push(`DTEND;VALUE=DATE:${compactDate(addDays(date, 1))}`)
  }

  if (a.kind === 'recurring' && a.weekday) {
    let rule = `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[a.weekday - 1]}`
    if (a.valid_until) {
      // UNTIL must be UTC when DTSTART carries a timezone: 23:59:59 WIB is 16:59:59Z.
      rule += `;UNTIL=${compactDate(a.valid_until)}${a.start_time ? 'T165959Z' : ''}`
    }
    lines.push(rule)
  }

  lines.push(`SUMMARY:${escapeText(pick(a.title, a.title_id) ?? a.title)}`)

  const description = pick(a.description, a.description_id)
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`)
  const location = pick(a.location, a.location_id)
  if (location) lines.push(`LOCATION:${escapeText(location)}`)
  if (a.url) lines.push(`URL:${a.url.replace(/[\r\n]/g, '')}`)

  lines.push('END:VEVENT')
  return lines
}

export function buildLabScheduleIcs(activities: LabActivity[], lang: 'en' | 'id' = 'en'): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const name = lang === 'id' ? 'Jadwal Lab RPL Polinema' : 'SE Polinema Lab Schedule'

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SE Lab//Lab Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${name}`,
    'X-WR-TIMEZONE:Asia/Jakarta',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Jakarta',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0700',
    'TZOFFSETTO:+0700',
    'TZNAME:WIB',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...activities.flatMap((a) => buildVevent(a, lang, stamp)),
    'END:VCALENDAR',
  ]

  return lines.map(fold).join('\r\n') + '\r\n'
}
