import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Household } from '../application/useCases/GetHousehold';
import { BottomNav, type Tab } from './components/BottomNav';
import { UndoToast } from './components/UndoToast';
import { HouseholdContext, type HouseholdState } from './householdContextValue';
import { AbsencesScreen } from './screens/AbsencesScreen';
import { AccountScreen } from './screens/AccountScreen';
import { ActivityScreen } from './screens/ActivityScreen';
import { ColorStepScreen, PICK_COLOR_KEY } from './screens/ColorStepScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { PlanningScreen } from './screens/PlanningScreen';
import { useSharedSync } from './useSharedSync';
import { useUseCases } from './useUseCases';

export function App() {
  const { getHousehold, countUnreadNotifications, sharing } = useUseCases();
  const [unread, setUnread] = useState(0);
  const [household, setHousehold] = useState<Household | null>(null);
  const [tab, setTab] = useState<Tab>('planning');
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const [familyLabel, setFamilyLabel] = useState<string | null>(null);
  const [pickColor, setPickColor] = useState(() => localStorage.getItem(PICK_COLOR_KEY) === '1');
  const colorPicked = useCallback(() => setPickColor(false), []);

  useEffect(() => {
    void getHousehold.execute().then((next) => {
      setHousehold(next);
      // Le nom de la famille n'est utile que si ce téléphone en suit plusieurs.
      const mine = sharing?.listMyHouseholds.execute();
      setFamilyLabel(
        mine === undefined || mine.households.length < 2
          ? null
          : mine.households.find((h) => h.id === mine.currentId)?.label || 'la famille',
      );
    });
  }, [getHousehold, sharing, version]);

  // Mode partagé : dès qu'une famille est rattachée, on synchronise (même avant d'avoir ses données).
  const linked = sharing === null ? household?.currentMember != null : sharing.isLinked();
  const syncStatus = useSharedSync(sharing, linked, refresh);


  const meId = household?.currentMember?.id;
  const refreshUnread = useCallback(() => {
    if (meId !== undefined) void countUnreadNotifications.execute(meId).then(setUnread);
  }, [countUnreadNotifications, meId]);

  // Recompte à chaque changement d'onglet, à chaque synchro et au retour au premier plan.
  useEffect(() => {
    refreshUnread();
    window.addEventListener('focus', refreshUnread);
    return () => window.removeEventListener('focus', refreshUnread);
  }, [refreshUnread, tab, version]);

  const state = useMemo<HouseholdState | null>(() => {
    if (household?.currentMember == null) return null;
    const byId = new Map(household.members.map((m) => [m.id, m]));
    return {
      members: household.members,
      me: household.currentMember,
      memberById: (id) => byId.get(id),
      refresh,
      dataVersion: version,
      syncStatus,
      syncError: syncStatus === 'error' ? (sharing?.sync.lastError ?? null) : null,
      familyLabel,
    };
  }, [household, refresh, version, syncStatus, familyLabel, sharing]);

  // La nounou n'a pas de couleur à choisir : on oublie la demande.
  const role = household?.currentMember?.role;
  useEffect(() => {
    if (role === 'nanny') localStorage.removeItem(PICK_COLOR_KEY);
  }, [role]);

  if (household === null) return null; // lecture IndexedDB : quelques millisecondes
  if (state === null && linked && sharing !== null) {
    // Famille rattachée mais pas encore téléchargée sur ce téléphone.
    return (
      <div className="onboarding">
        <div className="onboarding__intro">
          <h1 className="onboarding__title">Chargement du planning…</h1>
          <p className="onboarding__text">
            {syncStatus === 'offline'
              ? 'Pas de connexion internet. Le planning se téléchargera dès le retour du réseau.'
              : syncStatus === 'error'
                ? `Le serveur refuse la synchronisation : ${sharing.sync.lastError ?? 'raison inconnue'}.`
              : 'Récupération des horaires de la famille.'}
          </p>
        </div>
      </div>
    );
  }
  if (state === null) return <WelcomeScreen onDone={refresh} />;

  if (pickColor && state.me.role === 'parent') {
    return (
      <HouseholdContext value={state}>
        <ColorStepScreen onDone={colorPicked} />
      </HouseholdContext>
    );
  }

  return (
    <HouseholdContext value={state}>
      <div className="app-shell">
        {syncStatus === 'offline' && (
          <p className="sync-banner" role="status">
            Hors ligne : vos modifications partiront dès le retour du réseau.
          </p>
        )}
        {syncStatus === 'error' && (
          <p className="sync-banner sync-banner--error" role="alert">
            Synchronisation impossible : {state.syncError ?? 'raison inconnue'}. Vos modifications restent sur ce téléphone.
          </p>
        )}
        {tab === 'planning' && <PlanningScreen />}
        {tab === 'absences' && <AbsencesScreen />}
        {tab === 'activity' && <ActivityScreen onRead={refreshUnread} />}
        {tab === 'account' && <AccountScreen />}
        <UndoToast />
        <BottomNav current={tab} onChange={setTab} unread={unread} />
      </div>
    </HouseholdContext>
  );
}
