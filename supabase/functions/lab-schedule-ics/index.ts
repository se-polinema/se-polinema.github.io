// Public, subscribable calendar feed of the lab schedule. Calendar clients send
// no auth header, so verify_jwt is off (supabase/config.toml). Reads with the
// anon key: RLS limits the result to published rows.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildLabScheduleIcs, type LabActivity } from '../_shared/labScheduleIcs.ts'

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 })
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
  const { data, error } = await supabase
    .schema('se')
    .from('lab_activities')
    .select('*')
    .eq('published', true)
    .order('created_at')

  if (error) {
    console.error('lab-schedule-ics query failed', error)
    return new Response('Calendar temporarily unavailable', { status: 503 })
  }

  const lang = new URL(req.url).searchParams.get('lang') === 'id' ? 'id' : 'en'

  return new Response(buildLabScheduleIcs(data as LabActivity[], lang), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="se-lab-schedule.ics"',
      'Cache-Control': 'public, max-age=900',
    },
  })
})
