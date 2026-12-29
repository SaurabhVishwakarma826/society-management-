import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import i18n from '@/i18n';
import { api, type ApiError, toApiError } from '@/lib/api';
import { can } from '@/lib/roles';
import { supabase } from '@/lib/supabase';
import type { Lang, Membership } from '@/lib/types';

interface Value {
  ready: boolean;
  session: Session | null;
  /** null until the person has picked one */
  lang: Lang | null;
  setLang: (l: Lang) => Promise<void>;
  /** null while loading */
  memberships: Membership[] | null;
  membershipsError: ApiError | null;
  /** the society being viewed */
  me: Membership | null;
  can: ReturnType<typeof can>;
  chooseMembership: (memberId: string) => Promise<void>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<Value | null>(null);
const LANG = 'lang', LANG_USER = 'langUser', SEAT = 'seat';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [lang, setLangState] = useState<Lang | null>(null);
  // Kept with the person it belongs to, so one person's societies never show for the next on a shared phone.
  const [loaded, setLoaded] = useState<{ user: string; list: Membership[] | null; error: ApiError | null } | null>(null);
  const [seat, setSeat] = useState<string | null>(null);
  const userId = session?.user.id ?? null;
  const mine = loaded && loaded.user === userId ? loaded : null;
  const memberships = mine?.list ?? null;
  const membershipsError = mine?.error ?? null;

  useEffect(() => {
    void (async () => {
      const [savedLang, savedSeat, { data }] = await Promise.all([AsyncStorage.getItem(LANG), AsyncStorage.getItem(SEAT), supabase.auth.getSession()]);
      if (savedLang) { await i18n.changeLanguage(savedLang); setLangState(savedLang as Lang); }
      setSeat(savedSeat);
      setSession(data.session);
      setBooted(true);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const list = await api.myMemberships();
      setLoaded({ user: userId, list, error: null });
    } catch (e) {
      const error = toApiError(e);
      setLoaded((old) => ({ user: userId, list: old?.user === userId ? old.list : null, error }));
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    void (async () => {
      await refresh();
    })();
    void (async () => {
      // On a shared phone each person gets their own saved language back.
      // Otherwise the choice just made on this phone wins, and is saved for messages.
      try {
        const [here, lastUser] = await Promise.all([AsyncStorage.getItem(LANG), AsyncStorage.getItem(LANG_USER)]);
        const saved = here && (!lastUser || lastUser === userId) ? null : await api.myLang();
        if (saved) { await i18n.changeLanguage(saved); setLangState(saved); await AsyncStorage.setItem(LANG, saved); }
        else if (here) await api.setLang(here as Lang);
        await AsyncStorage.setItem(LANG_USER, userId);
      } catch { /* language still works on this phone */ }
    })();
  }, [userId, refresh]);

  const setLang = useCallback(async (l: Lang) => {
    await i18n.changeLanguage(l); setLangState(l); await AsyncStorage.setItem(LANG, l);
    if (userId) await api.setLang(l).catch(() => undefined);
  }, [userId]);
  const chooseMembership = useCallback(async (id: string) => { setSeat(id); await AsyncStorage.setItem(SEAT, id); }, []);
  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null); setLoaded(null); setSeat(null); await AsyncStorage.removeItem(SEAT);
  }, []);

  const me = memberships?.find((m) => m.member_id === seat) ?? memberships?.[0] ?? null;
  const value = useMemo<Value>(() => ({
    ready: booted, session, lang, setLang, memberships, membershipsError, me, can: can(me), chooseMembership, refresh, signOut,
  }), [booted, session, lang, setLang, memberships, membershipsError, me, chooseMembership, refresh, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession needs SessionProvider');
  return v;
}
/** For screens inside a society. The layout guarantees `me` exists there. */
export function useSociety() {
  const v = useSession();
  return { ...v, lang: v.lang ?? ('en' as Lang), society: v.me?.society ?? null, societyId: v.me?.society.id ?? null };
}
