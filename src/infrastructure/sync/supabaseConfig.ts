export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
}

/**
 * Lue au build (fichier .env.local en dev, secrets GitHub en prod).
 * Absente : l'appli fonctionne seule sur le téléphone, sans synchronisation.
 */
export function readSupabaseConfig(): SupabaseConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const publishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

/** Clé publique VAPID des notifications push (absente : pas de notifications téléphone). */
export function readVapidPublicKey(): string | null {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  return key ? key : null;
}
