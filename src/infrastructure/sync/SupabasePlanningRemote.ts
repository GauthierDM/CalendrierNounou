import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';
import {
  RemoteRejection,
  type HouseholdSnapshot,
  type JoinCode,
  type PendingChange,
  type PlanningRemote,
} from '../../application/ports/PlanningRemote';
import { DomainError } from '../../domain/DomainError';
import type { Absence, AbsenceKind } from '../../domain/model/Absence';
import type { Member, MemberRole } from '../../domain/model/Member';
import type { PaySettings } from '../../domain/model/PaySettings';
import type { PlanningChange, PlanningNotification } from '../../domain/model/PlanningNotification';
import type { Shift } from '../../domain/model/Shift';
import { isoDate } from '../../domain/time/IsoDate';
import type { TimeOfDay } from '../../domain/time/TimeOfDay';
import type { HouseholdDirectory } from '../../application/ports/HouseholdDirectory';
import type { PushSubscriptionData } from '../../application/ports/PushChannel';
import type { SupabaseConfig } from './supabaseConfig';

const MEMBER_COLUMNS = 'id, user_id, first_name, role, color, pay_settings';

interface MemberRow { id: string; user_id: string | null; first_name: string; role: MemberRole; color: string; pay_settings: PaySettings | null }
interface ShiftRow { id: string; date: string; start_min: number; end_min: number; author_id: string; note: string | null }
interface AbsenceRow { id: string; kind: AbsenceKind; from_date: string; to_date: string; declared_by: string; reason: string | null }
interface NotificationRow { id: string; recipient_id: string; author_id: string; change: PlanningChange; created_at: string; read: boolean }

const toMember = (r: MemberRow): Member => ({
  id: r.id,
  firstName: r.first_name,
  role: r.role,
  color: r.color,
  ...(r.pay_settings !== null ? { paySettings: r.pay_settings } : {}),
});
const toShift = (r: ShiftRow): Shift => ({
  id: r.id,
  date: isoDate(r.date),
  start: r.start_min as TimeOfDay,
  end: r.end_min as TimeOfDay,
  authorId: r.author_id,
  ...(r.note ? { note: r.note } : {}),
});
const toAbsence = (r: AbsenceRow): Absence => ({
  id: r.id,
  kind: r.kind,
  from: isoDate(r.from_date),
  to: isoDate(r.to_date),
  declaredBy: r.declared_by,
  ...(r.reason ? { reason: r.reason } : {}),
});
const toNotification = (r: NotificationRow): PlanningNotification => ({
  id: r.id,
  recipientId: r.recipient_id,
  authorId: r.author_id,
  change: r.change,
  createdAt: r.created_at,
  read: r.read,
});

/** Nom affiché d'une famille : les prénoms de ses parents. */
function familyLabel(members: readonly Member[]): string {
  return members
    .filter((m) => m.role === 'parent')
    .map((m) => m.firstName)
    .join(' et ');
}

/** Codes Postgres/PostgREST qui ne passeront jamais, même en réessayant. */
const isPermanent = (e: PostgrestError): boolean => /^(42|23|22|P0|PGRST)/.test(e.code ?? '');
const isDuplicate = (e: PostgrestError): boolean => e.code === '23505';

/** Adaptateur Supabase : connexion anonyme (aucun e-mail ni mot de passe), RPC et temps réel. */
export class SupabasePlanningRemote implements PlanningRemote {
  private readonly client: SupabaseClient;
  private readonly directory: HouseholdDirectory;

  public constructor(config: SupabaseConfig, directory: HouseholdDirectory) {
    this.directory = directory;
    this.client = createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'planning-nounou.auth' },
    });
  }

  public isLinked(): boolean {
    return this.householdId() !== null;
  }

  public async createHousehold(members: readonly Member[], selfId: string): Promise<string> {
    const self = members.find((m) => m.id === selfId);
    const second = members.find((m) => m.role === 'parent' && m.id !== selfId);
    const nanny = members.find((m) => m.role === 'nanny');
    if (self === undefined) throw new DomainError('Membre introuvable.');
    await this.ensureSignedIn();
    const id = await this.rpc<string>('create_household', {
      p_parent_id: self.id,
      p_parent_first_name: self.firstName,
      p_parent_color: self.color,
      p_second_parent_id: second?.id ?? null,
      p_second_parent_first_name: second?.firstName ?? null,
      p_second_parent_color: second?.color ?? null,
      p_nanny_id: nanny?.id ?? null,
      p_nanny_first_name: nanny?.firstName ?? null,
      p_nanny_color: nanny?.color ?? null,
    });
    this.directory.open({ id, label: familyLabel(members) });
    return id;
  }

  public async joinWithCode(code: string): Promise<string> {
    await this.ensureSignedIn();
    const id = await this.rpc<string>('join_household', { p_code: code });
    this.directory.open({ id, label: '' });
    return id;
  }

  public async fetchSnapshot(): Promise<HouseholdSnapshot> {
    const householdId = this.requireHousehold();
    const userId = await this.ensureSignedIn();
    const [members, shifts, absences, notifications] = await Promise.all([
      this.client.from('members').select(MEMBER_COLUMNS).eq('household_id', householdId),
      this.client.from('shifts').select('id, date, start_min, end_min, author_id, note').eq('household_id', householdId),
      this.client.from('absences').select('id, kind, from_date, to_date, declared_by, reason').eq('household_id', householdId),
      this.client
        .from('notifications')
        .select('id, recipient_id, author_id, change, created_at, read')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false })
        .limit(200),
    ]);
    const failure = members.error ?? shifts.error ?? absences.error ?? notifications.error;
    if (failure) throw new Error(failure.message);

    const memberRows = members.data as MemberRow[];
    const self = memberRows.find((m) => m.user_id === userId);
    if (self === undefined) {
      // Le code de ce membre a servi sur un autre téléphone : celui-ci n'est plus rattaché.
      this.directory.remove(householdId);
      throw new Error('Ce téléphone n’est plus rattaché au planning.');
    }
    const household = memberRows.map(toMember);
    this.directory.rename(householdId, familyLabel(household));
    return {
      selfId: self.id,
      members: household,
      shifts: (shifts.data as ShiftRow[]).map(toShift),
      absences: (absences.data as AbsenceRow[]).map(toAbsence),
      notifications: (notifications.data as NotificationRow[]).map(toNotification),
    };
  }

  public async push(change: PendingChange): Promise<void> {
    const household_id = this.requireHousehold();
    const { error } = await this.send(change, household_id);
    if (error === null || isDuplicate(error)) return;
    if (isPermanent(error)) throw new RemoteRejection(error.message);
    throw new Error(error.message);
  }

  public async joinCodes(): Promise<JoinCode[]> {
    const rows = await this.rpc<{ member_id: string; join_code: string }[]>('household_join_codes', {
      p_household: this.requireHousehold(),
    });
    return rows.map((r) => ({ memberId: r.member_id, code: r.join_code }));
  }

  public regenerateJoinCode(memberId: string): Promise<string> {
    return this.rpc<string>('regenerate_join_code', { p_member_id: memberId });
  }

  public async savePushSubscription(memberId: string, subscription: PushSubscriptionData): Promise<void> {
    await this.ensureSignedIn();
    const { error } = await this.client.from('push_subscriptions').upsert(
      {
        endpoint: subscription.endpoint,
        member_id: memberId,
        household_id: this.requireHousehold(),
        p256dh: subscription.p256dh,
        auth: subscription.auth,
      },
      { onConflict: 'endpoint,member_id' },
    );
    if (error) throw new DomainError('Impossible d’activer les notifications. Vérifiez la connexion internet.');
  }

  public onRemoteChange(listener: () => void): () => void {
    const householdId = this.householdId();
    if (householdId === null) return () => undefined;
    const filter = `household_id=eq.${householdId}`;
    const channel = this.client.channel(`household-${householdId}`);
    for (const table of ['shifts', 'absences', 'notifications'] as const) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, listener);
    }
    channel.subscribe();
    return () => void this.client.removeChannel(channel);
  }

  private send(change: PendingChange, household_id: string) {
    switch (change.entity) {
      case 'shift': {
        if (change.op === 'delete') return this.client.from('shifts').delete().eq('id', change.id);
        const s = change.value;
        // Une seule journée par date : en cas de saisie simultanée, la dernière gagne.
        return this.client.from('shifts').upsert(
          {
            id: s.id,
            household_id,
            date: s.date,
            start_min: s.start,
            end_min: s.end,
            author_id: s.authorId,
            note: s.note ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'household_id,date' },
        );
      }
      case 'absence': {
        if (change.op === 'delete') return this.client.from('absences').delete().eq('id', change.id);
        const a = change.value;
        return this.client.from('absences').insert({
          id: a.id,
          household_id,
          kind: a.kind,
          from_date: a.from,
          to_date: a.to,
          declared_by: a.declaredBy,
          reason: a.reason ?? null,
        });
      }
      case 'notification': {
        if (change.op === 'markAllRead') {
          return this.client.from('notifications').update({ read: true }).eq('recipient_id', change.recipientId).eq('read', false);
        }
        const n = change.value;
        return this.client.from('notifications').insert({
          id: n.id,
          household_id,
          recipient_id: n.recipientId,
          author_id: n.authorId,
          change: n.change,
          created_at: n.createdAt,
        });
      }
      case 'member':
        return this.client.from('members').update({ first_name: change.value.firstName, color: change.value.color, pay_settings: change.value.paySettings ?? null }).eq('id', change.value.id);
    }
  }

  private householdId(): string | null {
    return this.directory.currentId();
  }

  private requireHousehold(): string {
    const id = this.householdId();
    if (id === null) throw new Error('Téléphone non rattaché à un planning.');
    return id;
  }

  /** Session anonyme conservée sur le téléphone : ni e-mail, ni mot de passe. */
  private async ensureSignedIn(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (data.session) return data.session.user.id;
    const { data: signedIn, error } = await this.client.auth.signInAnonymously();
    if (error || !signedIn.user) {
      throw new DomainError(
        error?.message.includes('Anonymous sign-ins are disabled')
          ? 'Le serveur refuse la connexion : active « Allow anonymous sign-ins » dans Supabase.'
          : 'Connexion au serveur impossible. Vérifie internet et réessaie.',
      );
    }
    return signedIn.user.id;
  }

  /** Les erreurs levées par nos fonctions SQL (raise exception) sont des messages pour l'utilisateur. */
  private async rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(name, params);
    if (error) {
      if (error.code === 'P0001') throw new DomainError(error.message);
      throw new DomainError('Connexion au serveur impossible. Vérifie internet et réessaie.');
    }
    return data as T;
  }
}
