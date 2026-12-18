import { HouseholdSync } from '../application/services/HouseholdSync';
import { PlanningNotifier } from '../application/services/PlanningNotifier';
import { CancelAbsence } from '../application/useCases/CancelAbsence';
import { ChangeMyColor } from '../application/useCases/ChangeMyColor';
import { CopyWeek } from '../application/useCases/CopyWeek';
import { DeclareAbsence } from '../application/useCases/DeclareAbsence';
import { GetHousehold } from '../application/useCases/GetHousehold';
import { GetLeaveSummary } from '../application/useCases/GetLeaveSummary';
import { GetMonthPlanning } from '../application/useCases/GetMonthPlanning';
import { GetWeekSummary } from '../application/useCases/GetWeekSummary';
import { ListJoinCodes, RegenerateJoinCode } from '../application/useCases/JoinCodes';
import { JoinHousehold } from '../application/useCases/JoinHousehold';
import { ListMyHouseholds, SwitchHousehold } from '../application/useCases/Households';
import { ListAbsences } from '../application/useCases/ListAbsences';
import { CountUnreadNotifications, ListNotifications, MarkNotificationsRead } from '../application/useCases/Notifications';
import { PlanShift } from '../application/useCases/PlanShift';
import { CreateSharedHousehold, SetUpHousehold, type HouseholdCreator } from '../application/useCases/SetUpHousehold';
import { SwitchMember } from '../application/useCases/SwitchMember';
import type { AbsenceRepository } from '../application/ports/AbsenceRepository';
import type { MemberRepository } from '../application/ports/MemberRepository';
import type { NotificationRepository } from '../application/ports/NotificationRepository';
import type { ShiftRepository } from '../application/ports/ShiftRepository';
import { WorkingCalendar } from '../domain/calendar/WorkingCalendar';
import { CryptoIdGenerator } from '../infrastructure/CryptoIdGenerator';
import { LocalStorageSessionStore } from '../infrastructure/LocalStorageSessionStore';
import { SystemClock } from '../infrastructure/SystemClock';
import { DexieAbsenceRepository } from '../infrastructure/persistence/DexieAbsenceRepository';
import { DexieMemberRepository } from '../infrastructure/persistence/DexieMemberRepository';
import { DexieNotificationRepository } from '../infrastructure/persistence/DexieNotificationRepository';
import { DexieShiftRepository } from '../infrastructure/persistence/DexieShiftRepository';
import { NounouDatabase } from '../infrastructure/persistence/NounouDatabase';
import { DexieChangeLog } from '../infrastructure/sync/DexieChangeLog';
import { DexieSnapshotStore } from '../infrastructure/sync/DexieSnapshotStore';
import {
  RecordingAbsenceRepository,
  RecordingMemberRepository,
  RecordingNotificationRepository,
  RecordingShiftRepository,
} from '../infrastructure/sync/RecordingRepositories';
import { LocalStorageHouseholdDirectory } from '../infrastructure/sync/LocalStorageHouseholdDirectory';
import { SupabasePlanningRemote } from '../infrastructure/sync/SupabasePlanningRemote';
import { readSupabaseConfig, readVapidPublicKey } from '../infrastructure/sync/supabaseConfig';
import { WebPushChannel } from '../infrastructure/push/WebPushChannel';
import { GetMonthPay, SavePaySettings } from '../application/useCases/PayEstimates';
import { ChangeHistory } from '../application/services/ChangeHistory';
import { ExportPlanning } from '../application/useCases/ExportPlanning';
import { GetUpcomingDays } from '../application/useCases/GetUpcomingDays';
import { GetUsualHours } from '../application/useCases/GetUsualHours';
import { EnablePushNotifications } from '../application/useCases/EnablePushNotifications';

/** Présent seulement quand le serveur partagé est configuré. */
export interface SharingUseCases {
  readonly sync: HouseholdSync;
  readonly joinHousehold: JoinHousehold;
  readonly listJoinCodes: ListJoinCodes;
  readonly regenerateJoinCode: RegenerateJoinCode;
  readonly onRemoteChange: (listener: () => void) => () => void;
  /** Ce téléphone a-t-il au moins une famille en ligne ? */
  readonly isLinked: () => boolean;
  readonly listMyHouseholds: ListMyHouseholds;
  /** Change la famille affichée : l'appli est rechargée sur la base de cette famille. */
  readonly switchHousehold: SwitchHousehold;
  /** null si la clé VAPID n'est pas configurée. */
  readonly enablePush: EnablePushNotifications | null;
}

/** Racine de composition : seul endroit où l'UI connaît les adaptateurs concrets. */
export interface UseCases {
  readonly planShift: PlanShift;
  readonly getMonthPlanning: GetMonthPlanning;
  readonly getWeekSummary: GetWeekSummary;
  readonly copyWeek: CopyWeek;
  readonly setUpHousehold: HouseholdCreator;
  readonly getHousehold: GetHousehold;
  readonly switchMember: SwitchMember;
  readonly changeMyColor: ChangeMyColor;
  readonly declareAbsence: DeclareAbsence;
  readonly listAbsences: ListAbsences;
  readonly getLeaveSummary: GetLeaveSummary;
  readonly cancelAbsence: CancelAbsence;
  readonly listNotifications: ListNotifications;
  readonly countUnreadNotifications: CountUnreadNotifications;
  readonly markNotificationsRead: MarkNotificationsRead;
  readonly getUpcomingDays: GetUpcomingDays;
  readonly getUsualHours: GetUsualHours;
  readonly exportPlanning: ExportPlanning;
  readonly history: ChangeHistory;
  readonly savePaySettings: SavePaySettings;
  readonly getMonthPay: GetMonthPay;
  readonly sharing: SharingUseCases | null;
}

export function createUseCases(): UseCases {
  const config = readSupabaseConfig();
  const directory = new LocalStorageHouseholdDirectory();
  const householdId = config === null ? null : directory.currentId();
  // Une base locale par famille : les plannings de deux familles ne se mélangent jamais.
  const db = new NounouDatabase(householdId === null ? undefined : `planning-nounou-${householdId}`);
  const session = new LocalStorageSessionStore(householdId);
  const calendar = new WorkingCalendar();
  const ids = new CryptoIdGenerator();
  const remote = config === null ? null : new SupabasePlanningRemote(config, directory);

  let shifts: ShiftRepository = new DexieShiftRepository(db);
  let absences: AbsenceRepository = new DexieAbsenceRepository(db);
  let members: MemberRepository = new DexieMemberRepository(db);
  let notifications: NotificationRepository = new DexieNotificationRepository(db);
  let sharing: SharingUseCases | null = null;
  let setUpHousehold: HouseholdCreator = new SetUpHousehold(members, session, ids);

  const vapidKey = readVapidPublicKey();
  if (remote !== null) {
    // Mode partagé : mêmes cas d'usage, mais chaque écriture part aussi vers le serveur.
    const changeLog = new DexieChangeLog(db);
    const snapshots = new DexieSnapshotStore(db);
    shifts = new RecordingShiftRepository(shifts, changeLog);
    absences = new RecordingAbsenceRepository(absences, changeLog);
    members = new RecordingMemberRepository(members, changeLog);
    notifications = new RecordingNotificationRepository(notifications, changeLog);
    setUpHousehold = new CreateSharedHousehold(remote, ids);
    const sync = new HouseholdSync(remote, changeLog, snapshots, session, () => navigator.onLine);
    changeLog.onRecorded = () => sync.requestSoon();
    sharing = {
      sync,
      joinHousehold: new JoinHousehold(remote),
      listJoinCodes: new ListJoinCodes(remote),
      regenerateJoinCode: new RegenerateJoinCode(remote),
      onRemoteChange: (listener) => remote.onRemoteChange(listener),
      isLinked: () => remote.isLinked(),
      listMyHouseholds: new ListMyHouseholds(directory),
      switchHousehold: new SwitchHousehold(directory),
      enablePush: vapidKey === null ? null : new EnablePushNotifications(new WebPushChannel(vapidKey), remote),
    };
  }

  const notifier = new PlanningNotifier(members, notifications, ids, new SystemClock());
  const history = new ChangeHistory();
  return {
    planShift: new PlanShift(shifts, absences, calendar, ids, notifier, history),
    getMonthPlanning: new GetMonthPlanning(shifts, absences, calendar),
    getWeekSummary: new GetWeekSummary(shifts, absences, calendar),
    copyWeek: new CopyWeek(shifts, absences, calendar, ids, notifier, history),
    setUpHousehold,
    getHousehold: new GetHousehold(members, session, remote),
    switchMember: new SwitchMember(members, session),
    changeMyColor: new ChangeMyColor(members),
    declareAbsence: new DeclareAbsence(absences, shifts, members, ids, notifier, calendar, history),
    getLeaveSummary: new GetLeaveSummary(absences, calendar),
    listAbsences: new ListAbsences(absences),
    cancelAbsence: new CancelAbsence(absences, notifier, history),
    listNotifications: new ListNotifications(notifications),
    countUnreadNotifications: new CountUnreadNotifications(notifications),
    markNotificationsRead: new MarkNotificationsRead(notifications),
    getUpcomingDays: new GetUpcomingDays(shifts, absences, calendar),
    getUsualHours: new GetUsualHours(shifts),
    exportPlanning: new ExportPlanning(members, shifts, absences),
    history,
    savePaySettings: new SavePaySettings(members),
    getMonthPay: new GetMonthPay(members, shifts, absences, calendar),
    sharing,
  };
}
