import { useEffect } from 'react';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';

WebBrowser.maybeCompleteAuthSession();

/**
 * Mount once at the root of the app (see app/_layout.tsx). Keeps the zustand
 * auth store in sync with Supabase's own session state, including token
 * refresh and sign-out from elsewhere.
 */
export function useAuthListener() {
  const setSession = useAuthStore((s) => s.setSession);
  const setLoading = useAuthStore((s) => s.setLoading);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => sub.subscription.unsubscribe();
  }, [setSession, setLoading]);
}

export async function signInWithEmail(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUpWithEmail(email: string, password: string, name: string, phone?: string) {
  return supabase.auth.signUp({
    email,
    password,
    options: { data: { name, phone: phone || null } },
  });
}

/** Entrée sans compte : session anonyme Supabase (email/mot de passe ajoutables plus tard). */
export async function signInAsGuest(name?: string) {
  return supabase.auth.signInAnonymously({
    options: { data: { name: name?.trim() || 'Invité' } },
  });
}

export async function signOut() {
  return supabase.auth.signOut();
}

/**
 * Connexion via Google. Nécessite d'avoir configuré le provider Google côté
 * Supabase (Dashboard -> Authentication -> Providers -> Google, avec un
 * Client ID/Secret créés sur Google Cloud Console) — voir supabase/README.md.
 * Le flow : Supabase génère l'URL d'auth Google, on l'ouvre dans un
 * navigateur intégré, puis on récupère la session depuis l'URL de retour
 * (schéma `loka://`) sans jamais quitter l'app.
 */
export async function signInWithGoogle() {
  // Web : redirection pleine page (la popup openAuthSessionAsync ne revient
  // jamais). La session est reprise au retour via detectSessionInUrl.
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return { error };
  }

  const redirectTo = Linking.createURL('auth/callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { error };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success' || !result.url) {
    return { error: result.type === 'cancel' ? null : new Error('Connexion Google annulée') };
  }

  const url = new URL(result.url);
  const params = new URLSearchParams(url.hash ? url.hash.slice(1) : url.search);
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  const code = params.get('code');

  if (access_token && refresh_token) {
    const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
    return { error: sessionError };
  }
  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return { error: exchangeError };
  }
  return { error: new Error('Réponse Google inattendue') };
}
