import { useState } from 'react';
import type { JoinCode } from '../../application/ports/PlanningRemote';
import type { Member } from '../../domain/model/Member';
import { InviteCodes } from '../components/InviteCodes';
import { InstallCard } from '../install/InstallCard';
import { reloadApp } from '../reloadApp';
import { useUseCases } from '../useUseCases';
import { JoinScreen } from './JoinScreen';
import { OnboardingScreen } from './OnboardingScreen';

type Step =
  | { readonly kind: 'choose' }
  | { readonly kind: 'create' }
  | { readonly kind: 'join' }
  | { readonly kind: 'invite'; readonly members: readonly Member[]; readonly codes: readonly JoinCode[] };

/** Premier lancement : créer le planning (parent) ou le rejoindre avec un code. */
export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const { sharing } = useUseCases();
  const [step, setStep] = useState<Step>({ kind: sharing === null ? 'create' : 'choose' });

  const afterCreate = async (members: readonly Member[]) => {
    const codes = sharing === null ? [] : await sharing.listJoinCodes.execute().catch(() => []);
    if (codes.length > 0) setStep({ kind: 'invite', members, codes });
    else if (sharing === null) onDone();
    else reloadApp();
  };

  switch (step.kind) {
    case 'create':
      return (
        <OnboardingScreen
          onDone={(members) => void afterCreate(members)}
          {...(sharing !== null ? { onBack: () => setStep({ kind: 'choose' }) } : {})}
        />
      );
    case 'join':
      return <JoinScreen onBack={() => setStep({ kind: 'choose' })} onDone={reloadApp} />;
    case 'invite':
      return (
        <div className="onboarding">
          <div className="onboarding__intro">
            <h1 className="onboarding__title">Invitez les autres</h1>
            <p className="onboarding__text">
              Envoyez à chacun son code. Il ouvre le site, installe l'appli, puis choisit « J'ai un code ». Vous retrouverez ces codes dans
              l'onglet Compte.
            </p>
          </div>
          <InviteCodes codes={step.codes} members={step.members} />
          <button type="button" className="primary-button onboarding__submit" onClick={reloadApp}>
            Ouvrir le planning
          </button>
        </div>
      );
    case 'choose':
      return (
        <div className="onboarding">
          <div className="onboarding__intro">
            <h1 className="onboarding__title">Planning de garde</h1>
            <p className="onboarding__text">Les parents remplissent les horaires, la nounou les consulte sur son téléphone.</p>
          </div>
          <InstallCard beforeSetup />
          <div className="choice-list">
            <button type="button" className="choice" onClick={() => setStep({ kind: 'create' })}>
              <span className="choice__title">Je crée le planning</span>
              <span className="choice__text">Je suis parent et personne ne l'a encore créé.</span>
            </button>
            <button type="button" className="choice" onClick={() => setStep({ kind: 'join' })}>
              <span className="choice__title">J'ai un code</span>
              <span className="choice__text">Je suis la nounou ou le second parent, et j'ai reçu un code.</span>
            </button>
          </div>
        </div>
      );
  }
}
