import * as Linking from 'expo-linking';

/** Must be listed in Supabase > Authentication > URL Configuration. */
export const makeRedirectUri = () => Linking.createURL('auth');
