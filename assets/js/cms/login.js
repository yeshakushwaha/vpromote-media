import { supabase } from './supabase.js';

const form = document.querySelector('#loginForm');
const message = document.querySelector('#message');
const submitButton = form?.querySelector('button[type="submit"]');

function showMessage(text, isError = false) {
  if (!message) return;
  message.textContent = text;
  message.className = `cms-message show${isError ? ' error' : ''}`;
}

function friendlyProfileError(error) {
  const code = error?.code ? ` (${error.code})` : '';
  return `Login successful, but CMS profile could not be read${code}: ${error?.message || 'Unknown database error'}. Check the profiles table and its SELECT RLS policy.`;
}

const params = new URLSearchParams(window.location.search);
if (params.get('error') === 'access') {
  showMessage('Your account does not have CMS access. Ask an administrator to set profiles.role to admin, editor, or author.', true);
} else if (params.get('error') === 'auth') {
  showMessage('Your session could not be verified. Please sign in again.', true);
} else if (params.get('error') === 'profile') {
  showMessage('Your session is active, but the CMS could not read your profile. Check the profiles table and its SELECT RLS policy.', true);
}

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const emailInput = document.querySelector('#email');
    const passwordInput = document.querySelector('#password');
    const email = emailInput?.value.trim();
    const password = passwordInput?.value ?? '';

    if (!email || !password) {
      showMessage('Please enter your email address and password.', true);
      return;
    }

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Signing in…';
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        showMessage(error.message, true);
        return;
      }

      const user = data?.user;
      if (!user) {
        showMessage('Supabase did not return a user after sign-in. Please try again.', true);
        return;
      }

      // Keep this select aligned with the required profile columns only.
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, email, role')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError) {
        console.error('CMS profile lookup failed:', profileError);
        showMessage(friendlyProfileError(profileError), true);
        // Do not sign out: authentication succeeded; the database policy/schema needs attention.
        return;
      }

      if (!profile) {
        showMessage('Your login is valid, but no row exists in public.profiles for this user. Add a profile row and assign role admin, editor, or author.', true);
        return;
      }

      const role = String(profile.role || '').toLowerCase();
      if (!['admin', 'editor', 'author'].includes(role)) {
        showMessage(`Your account role "${profile.role || 'not set'}" does not allow CMS access. Ask an administrator to assign admin, editor, or author.`, true);
        return;
      }

      // Verify that the session is readable before navigating.
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData?.session) {
        showMessage(sessionError?.message || 'The login session was not saved. Check your browser privacy settings and try again.', true);
        return;
      }

      window.location.assign(new URL('dashboard.html', window.location.href).href);
    } catch (error) {
      console.error('Login flow failed:', error);
      showMessage(error?.message || 'Unexpected error while signing in. Please try again.', true);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Sign in to dashboard';
      }
    }
  });
}
