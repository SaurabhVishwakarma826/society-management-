import { makeRedirectUri } from './redirect';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

/** Returns false when the person closed the Google window. */
export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = makeRedirectUri();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const code = new URL(result.url).searchParams.get('code');
  if (!code) throw new Error('No sign-in code came back');
  const { error: failed } = await supabase.auth.exchangeCodeForSession(code);
  if (failed) throw failed;
  return true;
}

/** Development builds only: lets testers act as many people without Google accounts. */
export async function testSignIn(email: string, password: string) {
  const first = await supabase.auth.signInWithPassword({ email, password });
  if (!first.error) return;
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  if (!data.session) throw new Error('Turn off "Confirm email" in Supabase to use test sign-in');
}
