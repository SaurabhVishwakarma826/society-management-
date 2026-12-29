import * as Linking from 'expo-linking';

import { codeFromLink } from './code';

// A person who taps an invite link before signing in is sent to the login page first, which loses the link.
// Routes load when the app starts, so this keeps the code until /start can use it.
let waiting: string | null = null;
const keep = (url: string | null) => { waiting = codeFromLink(url) ?? waiting; };
void Linking.getInitialURL().then(keep, () => undefined);
Linking.addEventListener('url', ({ url }) => keep(url));

/** Gives the kept code once. */
export function takeInviteCode(): string | null {
  const code = waiting;
  waiting = null;
  return code;
}
