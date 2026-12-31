import { ref } from 'vue'
import type { User } from '@supabase/supabase-js'

// Reactive Supabase auth session, shared across every independently-mounted
// Vue island, mirroring the module-singleton pattern used by usePalette.ts /
// useTheme.ts / useVSCodeLayout.ts (module-scope ref + a one-time browser-only
// init guarded by a plain module-level flag, since Astro components mount
// their own instance of the composable but must all observe the same state).
//
// The session lives in Supabase's own storage. The client library is heavy, so
// this module (part of the chrome on every page) loads it only when there is a
// session to read: a stored token, or an OAuth redirect coming back. Sign-in
// always does a full page load, so checking once per load is enough.
const user = ref<User | null>(null)
const ready = ref(false)

let initialized = false

function mayHaveSession(): boolean {
  try {
    if (Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.includes('-auth-token'))) return true
  } catch {
    return true
  }
  return /[?&#](code|access_token|error)=/.test(window.location.href)
}

const loadSupabase = async () => (await import('../lib/supabase')).supabase

async function init() {
  if (typeof window === 'undefined' || initialized) return
  initialized = true

  try {
    // Always yield first: setting `ready` synchronously during setup() would
    // desync the hydrating render from the server's.
    await Promise.resolve()
    if (!mayHaveSession()) return

    const supabase = await loadSupabase()
    supabase.auth.onAuthStateChange((_event, session) => {
      user.value = session?.user ?? null
    })
    const { data } = await supabase.auth.getSession()
    user.value = data.session?.user ?? null
  } catch {
    // Fall through to the signed-out state.
  } finally {
    ready.value = true
  }
}

export function useAuth() {
  init()

  async function signOut() {
    const supabase = await loadSupabase()
    await supabase.auth.signOut()
  }

  return { user, ready, signOut }
}
