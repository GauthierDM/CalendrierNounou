import { useState } from 'react';
import { DomainError } from '../../domain/DomainError';
import { ColorPanel } from '../components/ColorPanel';
import { InviteCodes } from '../components/InviteCodes';
import { ScreenHeader } from '../components/ScreenHeader';
import { InstallCard } from '../install/InstallCard';
import { PushCard } from '../push/PushCard';
import { memberStyle } from '../memberStyle';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { reloadApp } from '../reloadApp';
import { useUseCases } from '../useUseCases';
import { JoinScreen } from './JoinScreen';
import { SalaryScreen } from './SalaryScreen';
import { monthOf, yearOf } from '../../domain/time/IsoDate';
import { todayIso } from '../dates';

const ROLE_LABELS = { parent: 'Parent', nanny: 'Nounou' } as const;

export function AccountScreen() {
  const { switchMember, changeMyColor, sharing, exportPlanning, getMonthPay } = useUseCases();
  const today = todayIso();
  const { data: pay } = useAsync(() => getMonthPay.execute(yearOf(today), monthOf(today)), [getMonthPay, today]);
  const { members, me, refresh, syncStatus } = useHousehold();
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [showSalary, setShowSalary] = useState(false);
  const families = sharing?.listMyHouseholds.execute();
  const canInvite = sharing !== null && me.role === 'parent';
  const { data: codes, refresh: refreshCodes } = useAsync(
    () => (canInvite ? sharing.listJoinCodes.execute().catch(() => []) : Promise.resolve([])),
    [sharing, canInvite],
  );

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'L’opération a échoué. Vérifiez la connexion internet.');
    }
  };

  const regenerate = (memberId: string) =>
    run(async () => {
      await sharing?.regenerateJoinCode.execute(memberId);
      refreshCodes();
    });

  const pendingIds = new Set((codes ?? []).map((c) => c.memberId));

  if (joining) return <JoinScreen another onBack={() => setJoining(false)} onDone={reloadApp} />;
  if (showSalary) return <SalaryScreen onClose={() => setShowSalary(false)} />;

  return (
    <div className="screen">
      <ScreenHeader kicker="Compte" title={me.firstName} />
      <main className="screen__body">
        {families !== undefined && (families.households.length > 1 || me.role === 'nanny') && (
          <>
            <h2 className="section-title">Mes familles</h2>
            <ul className="card-list">
              {families.households.map((h) => {
                const current = h.id === families.currentId;
                return (
                  <li key={h.id} className={current ? 'card card--row card--current' : 'card card--row'}>
                    <span className="card__content">
                      <span className="card__title">{h.label ? `Chez ${h.label}` : 'Famille'}</span>
                      <span className="card__meta">{current ? 'Affichée en ce moment' : 'Touchez « Afficher » pour voir son planning'}</span>
                    </span>
                    {!current && (
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                          sharing?.switchHousehold.execute(h.id);
                          reloadApp();
                        }}
                      >
                        Afficher
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <button type="button" className="secondary-button" onClick={() => setJoining(true)}>
              Ajouter une famille avec un code
            </button>
          </>
        )}

        <h2 className="section-title">{families !== undefined && families.households.length > 1 ? 'Famille affichée' : 'Le foyer'}</h2>
        <ul className="card-list">
          {members.map((m) => (
            <li key={m.id} className="card card--row" style={memberStyle(m.color)}>
              <span className="avatar" aria-hidden="true">
                {m.firstName.charAt(0).toUpperCase()}
              </span>
              <span className="card__content">
                <span className="card__title">{m.firstName}</span>
                <span className="card__meta">
                  {ROLE_LABELS[m.role]}
                  {m.id === me.id ? ' · vous' : ''}
                  {sharing !== null && m.id !== me.id && (pendingIds.has(m.id) ? ' · pas encore connecté' : ' · connecté')}
                </span>
              </span>
              {sharing === null && m.id !== me.id && (
                <button type="button" className="link-button" onClick={() => void switchMember.execute(m.id).then(refresh)}>
                  Utiliser en tant que {m.firstName}
                </button>
              )}
              {canInvite && m.id !== me.id && !pendingIds.has(m.id) && (
                <button type="button" className="link-button" onClick={() => void regenerate(m.id)}>
                  Nouveau code (téléphone changé)
                </button>
              )}
            </li>
          ))}
        </ul>

        {canInvite && (codes?.length ?? 0) > 0 && (
          <>
            <h2 className="section-title">Codes d'invitation</h2>
            <InviteCodes codes={codes ?? []} members={members} />
            <p className="field__hint">Chaque code ne sert qu'une fois. Sur son téléphone, la personne choisit « J'ai un code ».</p>
          </>
        )}

        {me.role === 'parent' && (
          <ColorPanel
            value={me.color}
            taken={members.filter((m) => m.id !== me.id).map((m) => m.color)}
            onChange={(hex) => void run(() => changeMyColor.execute(me.id, hex)).then(refresh)}
          />
        )}

        <section className="account-salary">
          <h2 className="section-title">Salaire</h2>
          {pay !== null && pay.differences.length > 0 && (
            <p className="alert alert--warning" role="alert">
              Les paramètres de salaire ne sont pas les mêmes pour tout le monde. Ouvrez le salaire estimé pour voir qui a saisi quoi.
            </p>
          )}
          <button type="button" className="secondary-button" onClick={() => setShowSalary(true)}>
            Salaire estimé du mois
          </button>
        </section>
        <InstallCard persistent />
        <PushCard />

        <section className="account-backup">
          <h2 className="section-title">Sauvegarde</h2>
          <p className="field__hint">Un fichier avec tout le planning (journées, absences, membres), à garder au cas où.</p>
          <button type="button" className="secondary-button" onClick={() => void run(() => downloadBackup(exportPlanning))}>
            Télécharger une sauvegarde
          </button>
        </section>

        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="field__hint">
          {sharing === null
            ? 'Le planning reste sur ce téléphone : aucun serveur n’est configuré.'
            : syncStatus === 'error'
              ? 'Le serveur refuse la synchronisation (voir le bandeau en haut). Vos modifications restent sur ce téléphone.'
              : syncStatus === 'offline'
              ? 'Hors ligne. Le planning reste consultable ; vos modifications partiront dès le retour du réseau.'
              : 'Planning partagé : les changements arrivent sur les autres téléphones en quelques secondes.'}
        </p>
      </main>
    </div>
  );
}

/** Télécharge la sauvegarde JSON sous le nom planning-de-garde-AAAA-MM-JJ.json. */
async function downloadBackup(exportPlanning: { execute: (exportedAt: string) => Promise<string> }): Promise<void> {
  const now = new Date();
  const json = await exportPlanning.execute(now.toISOString());
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `planning-de-garde-${now.toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
