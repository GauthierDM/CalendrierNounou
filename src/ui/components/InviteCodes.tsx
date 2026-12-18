import { useState } from 'react';
import type { JoinCode } from '../../application/ports/PlanningRemote';
import type { Member } from '../../domain/model/Member';

interface InviteCodesProps {
  readonly codes: readonly JoinCode[];
  readonly members: readonly Member[];
}

const ROLE_HINTS = { parent: 'second parent', nanny: 'nounou' } as const;

function inviteText(member: Member, code: string): string {
  return `Bonjour ${member.firstName}, voici ton code pour rejoindre le planning de garde : ${code}\n${window.location.origin}${import.meta.env.BASE_URL}`;
}

/** Codes à transmettre (SMS, WhatsApp…) : chacun sert une seule fois. */
export function InviteCodes({ codes, members }: InviteCodesProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const share = async (member: Member, code: string) => {
    const text = inviteText(member, code);
    if (navigator.share) {
      // L'utilisateur peut annuler la feuille de partage : ce n'est pas une erreur.
      await navigator.share({ text }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(text);
    setCopied(member.id);
  };

  return (
    <ul className="card-list">
      {codes.map(({ memberId, code }) => {
        const member = members.find((m) => m.id === memberId);
        if (member === undefined) return null;
        return (
          <li key={memberId} className="card invite-code">
            <span className="card__meta">
              Code de {member.firstName} ({ROLE_HINTS[member.role]})
            </span>
            <span className="invite-code__value" aria-label={code.split('').join(' ')}>
              {code}
            </span>
            <button type="button" className="secondary-button" onClick={() => void share(member, code)}>
              {copied === member.id ? 'Message copié' : `Envoyer à ${member.firstName}`}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
