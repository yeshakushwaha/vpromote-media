import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Supabase publishable keys are safe for browser use. Never put a service-role
// or secret key in frontend code. Database access must be protected by RLS.
const SUPABASE_URL = 'https://rbruixoimpdyklrgfkxc.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TxYCUfDz3kS1poU9RRmmeg_0j9jaRXI';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export async function requireAdmin(allowed = ['admin', 'editor', 'author']) {
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('Could not read Supabase session:', sessionError);
      location.replace('login.html?error=auth');
      return null;
    }

    let user = sessionData?.session?.user;
    if (!user) {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) {
        location.replace('login.html');
        return null;
      }
      user = data.user;
    }

    // Only request columns required by the CMS. Selecting an optional column
    // such as full_name can make every admin page fail if it is absent.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('CMS profile lookup failed:', profileError);
      location.replace('login.html?error=profile');
      return null;
    }

    if (!profile) {
      console.error('No public.profiles row exists for authenticated user:', user.id);
      location.replace('login.html?error=profile');
      return null;
    }

    const role = String(profile.role || '').toLowerCase();
    if (!allowed.map(value => String(value).toLowerCase()).includes(role)) {
      await supabase.auth.signOut();
      location.replace('login.html?error=access');
      return null;
    }

    return { user, profile: { ...profile, role } };
  } catch (error) {
    console.error('Admin authentication failed:', error);
    location.replace('login.html?error=auth');
    return null;
  }
}

export function slugify(value = '') {
  return String(value)
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}
