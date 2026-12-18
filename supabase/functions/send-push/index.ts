// Fonction Supabase (Deno) : envoie une notification push à chaque nouvelle ligne de `notifications`.
// Appelée par un « Database Webhook » (INSERT sur public.notifications).
// Secrets à définir dans Supabase › Edge Functions › Secrets :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_WEBHOOK_SECRET, APP_URL
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

type Change =
  | { kind: 'shiftSaved'; date: string; isUpdate: boolean }
  | { kind: 'weekCopied'; fromMonday: string; count: number }
  | { kind: 'absenceDeclared'; from: string; to: string }
  | { kind: 'absenceCancelled'; from: string; to: string };

interface NotificationRow {
  id: string;
  household_id: string;
  recipient_id: string;
  author_id: string;
  change: Change;
}

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmt = (iso: string, f: Intl.DateTimeFormat) => f.format(new Date(`${iso}T00:00:00Z`));

function describe(change: Change): string {
  switch (change.kind) {
    case 'shiftSaved':
      return `${change.isUpdate ? 'a modifié' : 'a ajouté'} les horaires du ${fmt(change.date, longDate)}`;
    case 'weekCopied':
      return `a copié la semaine du ${fmt(change.fromMonday, dayMonth)}`;
    case 'absenceDeclared':
      return change.from === change.to
        ? `a déclaré une absence le ${fmt(change.from, dayMonth)}`
        : `a déclaré une absence du ${fmt(change.from, dayMonth)} au ${fmt(change.to, dayMonth)}`;
    case 'absenceCancelled':
      return `a annulé l'absence du ${fmt(change.from, dayMonth)}`;
  }
}

const env = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Secret manquant : ${name}`);
  return value;
};

Deno.serve(async (req) => {
  // Seul notre webhook connaît ce secret.
  if (req.headers.get('x-push-secret') !== env('PUSH_WEBHOOK_SECRET')) {
    return new Response('Interdit', { status: 401 });
  }
  const payload = (await req.json()) as { type?: string; record?: NotificationRow };
  const record = payload.record;
  if (payload.type !== 'INSERT' || !record) return new Response('Ignoré', { status: 200 });

  // Clé serveur fournie automatiquement par Supabase aux fonctions : jamais côté appli.
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
  const [{ data: author }, { data: subscriptions }] = await Promise.all([
    db.from('members').select('first_name').eq('id', record.author_id).single(),
    db.from('push_subscriptions').select('endpoint, p256dh, auth').eq('member_id', record.recipient_id),
  ]);
  if (!subscriptions?.length) return new Response('Aucun abonné', { status: 200 });

  webpush.setVapidDetails(env('APP_URL'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const message = JSON.stringify({
    title: 'Planning de garde',
    body: `${author?.first_name ?? 'Quelqu’un'} ${describe(record.change)}`,
    tag: record.household_id,
    householdId: record.household_id,
  });

  await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 86400 });
      } catch (error) {
        // 404 / 410 : le téléphone s'est désabonné (appli supprimée…), on oublie l'abonnement.
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('Envoi impossible', status, error);
      }
    }),
  );
  return new Response('OK', { status: 200 });
});
