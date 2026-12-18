import type { ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';

const CCN_URL = 'https://www.legifrance.gouv.fr/conv_coll/id/KALICONT000044594539';
const SERVICE_PUBLIC_URL = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F838';

/** Lien direct vers un article de la CCN 3239 sur Légifrance. */
const ccnArticle = (label: string, kaliId: string): SourceLink => ({
  label,
  url: `https://www.legifrance.gouv.fr/conv_coll/article/${kaliId}`,
});
const ccn = (label: string): SourceLink => ({ label: `CCN ${label}`, url: CCN_URL });
const SERVICE_PUBLIC: SourceLink = { label: 'Service-public.fr', url: SERVICE_PUBLIC_URL };

interface SourceLink {
  readonly label: string;
  readonly url: string;
}

interface RuleSection {
  readonly title: string;
  readonly sources: readonly SourceLink[];
  readonly body: ReactNode;
}

/** Résumé de la convention collective IDCC 3239 (socle commun + socle assistant maternel). */
const SECTIONS: readonly RuleSection[] = [
  {
    title: 'Durée du travail',
    sources: [
      ccnArticle('Art. 96.1', 'KALIARTI000043942251'),
      ccnArticle('Art. 96.2', 'KALIARTI000043942252'),
      ccnArticle('Art. 96.3', 'KALIARTI000043942253'),
      ccnArticle('Art. 96.4', 'KALIARTI000046111989'),
      SERVICE_PUBLIC,
    ],
    body: (
      <ul>
        <li>Journée habituelle : 9 h. Repos quotidien d’au moins 11 h d’affilée, tous contrats confondus. L’appli refuse moins de 11 h.</li>
        <li>Durée conventionnelle : 45 h par semaine. Le contrat peut prévoir moins, ou plus dans la limite du maximum.</li>
        <li>Maximum : 48 h par semaine, calculées sur une moyenne de 4 mois. Une semaine peut dépasser 48 h si la moyenne reste en dessous ; l’appli calcule la moyenne des semaines travaillées sur les 17 dernières semaines et refuse au-delà de 48 h.</li>
        <li>Avec l’accord écrit de l’assistante maternelle, la moyenne peut se calculer sur 12 mois, dans la limite de 2 250 h par an.</li>
        <li>Heures complémentaires : au-delà du contrat et jusqu’à 45 h. Si elles dépassent 1/3 des heures du contrat pendant 16 semaines d’affilée, les parties se rencontrent pour revoir l’organisation.</li>
        <li>Choix du foyer : le mercredi, la garde se termine à 13 h.</li>
      </ul>
    ),
  },
  {
    title: 'Heures majorées',
    sources: [
      ccnArticle('Art. 110.1', 'KALIARTI000043942293'),
      ccnArticle('Art. 110.2', 'KALIARTI000043942294'),
      ccnArticle('Art. 110.3', 'KALIARTI000043942295'),
    ],
    body: (
      <ul>
        <li>Au-delà de 45 h par semaine : majoration fixée au contrat, au moins 10 %. L’appli avertit sans bloquer.</li>
        <li>Heures complémentaires (jusqu’à 45 h) : majorées seulement si le contrat le prévoit par écrit.</li>
        <li>Enfant présentant des difficultés particulières : majoration fixée au contrat selon l’importance des difficultés.</li>
      </ul>
    ),
  },
  {
    title: 'Organisation et planning',
    sources: [
      ccnArticle('Art. 97.1', 'KALIARTI000043942256'),
      ccnArticle('Art. 97.2', 'KALIARTI000043942257'),
      ccnArticle('Art. 98.1.1', 'KALIARTI000043942260'),
      ccnArticle('Art. 98.1.2', 'KALIARTI000043942261'),
      ccnArticle('Art. 98.2', 'KALIARTI000043942262'),
      ccnArticle('Art. 99', 'KALIARTI000043942263'),
    ],
    body: (
      <ul>
        <li>Accueil régulier : soit 52 semaines sur 12 mois (congés payés compris), soit 46 semaines ou moins (hors congés payés).</li>
        <li>Les périodes de travail sont fixées par le contrat. Elles peuvent changer si le contrat le prévoit, en respectant le délai de prévenance.</li>
        <li>Si elles ne peuvent pas être fixées à la signature, les parents remettent un planning écrit dans le délai de prévenance prévu au contrat. Ce planning en tient lieu.</li>
        <li>Accueil 46 semaines ou moins : les semaines non travaillées, si elles ne sont pas connues à la signature, sont communiquées par écrit au moins 2 mois calendaires à l’avance.</li>
        <li>Situation exceptionnelle ou imprévisible : des heures en plus du contrat ou du planning, d’un commun accord.</li>
        <li>Accueil occasionnel (court et irrégulier) : conditions fixées au contrat.</li>
        <li>Décompte : le travail commence à l’heure prévue ou à l’arrivée de l’enfant si elle est plus tôt, et finit à l’heure prévue ou au départ de l’enfant s’il part plus tard.</li>
      </ul>
    ),
  },
  {
    title: 'Repos hebdomadaire',
    sources: [ccnArticle('Art. 100', 'KALIARTI000043942264'), SERVICE_PUBLIC],
    body: (
      <ul>
        <li>Au moins 24 h de repos par semaine, plus les 11 h de repos quotidien : 35 h au total.</li>
        <li>Jour fixé au contrat, de préférence le dimanche. Avec plusieurs employeurs, c’est le même jour pour tous.</li>
        <li>Pas plus de 6 jours de travail d’affilée dans une même semaine. L’appli exclut déjà les week-ends.</li>
        <li>Enfant confié exceptionnellement le jour de repos : heures majorées de 25 % ou récupérées, à convenir avant.</li>
      </ul>
    ),
  },
  {
    title: 'Congés payés',
    sources: [ccn('art. 48.1.1 et 102.1')],
    body: (
      <ul>
        <li>Année de congés : du 1er juin au 31 mai.</li>
        <li>2,5 jours ouvrables acquis par mois travaillé, 30 jours au maximum (5 semaines). Arrondi au jour supérieur.</li>
        <li>Jours ouvrables : du lundi au samedi, hors jours fériés chômés.</li>
        <li>+2 jours par enfant à charge de moins de 15 ans, sans dépasser 30 jours.</li>
        <li>Si les droits sont inférieurs à 30 jours, elle peut prendre des congés complémentaires non payés pour atteindre 30 jours.</li>
      </ul>
    ),
  },
  {
    title: 'Dates des congés',
    sources: [ccn('art. 48.1.1.3, 48.1.1.4 et 102.1.1')],
    body: (
      <ul>
        <li>Les dates se fixent d’un commun accord, au plus tard le 1er mars. À défaut d’accord, les parents (seul employeur) les fixent avant le 1er mars.</li>
        <li>Congé principal (4 premières semaines) entre le 1er mai et le 31 octobre, dont au moins 12 jours ouvrables d’affilée.</li>
        <li>Pas plus de 24 jours ouvrables d’affilée (Code du travail).</li>
        <li>Jours pris hors du 1er mai au 31 octobre : 1 jour en plus pour 3 à 5 jours, 2 jours en plus pour 6 jours ou plus.</li>
        <li>Malade pendant ses congés : ces jours ne sont pas décomptés et sont reposés plus tard.</li>
      </ul>
    ),
  },
  {
    title: 'Paiement des congés',
    sources: [ccn('art. 48.1.1.5 et 102.1.2')],
    body: (
      <ul>
        <li>On retient le plus favorable : le maintien du salaire ou 1/10e du salaire brut de l’année de référence.</li>
        <li>Accueil 52 semaines : payés au moment où ils sont pris, à la place du salaire.</li>
        <li>Accueil 46 semaines ou moins : en plus du salaire, en une fois en juin, au congé principal ou au fur et à mesure (selon le contrat). Aucune autre modalité n’est permise.</li>
      </ul>
    ),
  },
  {
    title: 'Absences de l’enfant',
    sources: [ccn('art. 105')],
    body: (
      <ul>
        <li>Une absence non prévue au contrat (convenance des parents) est payée.</li>
        <li>Enfant malade, avec certificat médical ou bulletin d’hospitalisation remis au plus tard au retour : non payé dans la limite de 5 jours (courtes absences) sur 12 mois. Au-delà, le salaire est dû.</li>
        <li>Absence de 14 jours calendaires d’affilée : au-delà, les parents reprennent le paiement ou rompent le contrat.</li>
        <li>Les 12 mois se comptent depuis la date anniversaire de l’embauche. L’appli compte sur les 12 derniers mois.</li>
      </ul>
    ),
  },
  {
    title: 'Jours fériés',
    sources: [ccn('art. 47'), { label: 'Service-public.fr', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F12812' }],
    body: (
      <ul>
        <li>1er mai : chômé et payé. Travaillé seulement par accord, payé double (+100 %).</li>
        <li>Autre férié chômé un jour habituellement travaillé : payé si elle a travaillé la veille et le lendemain (jours prévus au planning).</li>
        <li>Férié travaillé : prévu au contrat ou accord écrit, majoré de 10 %.</li>
      </ul>
    ),
  },
  {
    title: 'Congés pour événements familiaux',
    sources: [ccn('art. 48.1.3.1')],
    body: (
      <ul>
        <li>Payés, sur justificatif, en jours ouvrables.</li>
        <li>Son mariage ou PACS : 4 jours. Mariage ou PACS d’un enfant : 1 jour. Naissance ou adoption : 3 jours.</li>
        <li>Décès d’un enfant : 12 jours (14 dans certains cas), plus 8 jours de deuil s’il avait moins de 25 ans.</li>
        <li>Décès du conjoint, d’un parent, beau-parent, frère ou sœur : 3 jours. Grand-parent ou petit-enfant : 1 jour.</li>
        <li>Annonce d’un handicap, d’une maladie chronique ou d’un cancer chez un enfant : 5 jours.</li>
      </ul>
    ),
  },
  {
    title: 'Congés non payés',
    sources: [ccn('art. 48.2')],
    body: (
      <ul>
        <li>Son propre enfant malade (moins de 16 ans, certificat sous 48 h) : 3 jours par année civile, 5 si l’enfant a moins d’un an ou si elle a 3 enfants de moins de 16 ans.</li>
        <li>Convenance personnelle : avec l’accord écrit préalable des parents.</li>
        <li>Présence parentale, solidarité familiale, proche aidant : selon le Code du travail.</li>
      </ul>
    ),
  },
];

/** Règles légales, dépliables une par une. */
export function RulesScreen({ onClose }: { onClose: () => void }) {
  return (
    <div className="screen">
      <ScreenHeader
        kicker="Assistante maternelle"
        title="Règles légales"
        actions={
          <button type="button" className="icon-button" aria-label="Retour au planning" onClick={onClose}>
            <Icon name="chevronLeft" />
          </button>
        }
      />
      <main className="screen__body rules">
        <p className="rules__intro">
          Résumé de la convention collective des particuliers employeurs (IDCC 3239). Touchez un thème pour le déplier, et une source pour lire le texte officiel.
        </p>
        {SECTIONS.map((section) => (
          <details key={section.title} className="rule">
            <summary className="rule__summary">{section.title}</summary>
            <div className="rule__body">
              {section.body}
              <p className="rule__source">
                Sources :{' '}
                {section.sources.map((source, index) => (
                  <span key={source.label}>
                    {index > 0 ? ', ' : ''}
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.label}
                    </a>
                  </span>
                ))}
              </p>
            </div>
          </details>
        ))}
        <a className="link-button" href={CCN_URL} target="_blank" rel="noreferrer">
          Lire le texte officiel sur Légifrance
        </a>
        <p className="field__hint">Ce résumé ne remplace pas le texte officiel ni le contrat de travail.</p>
      </main>
    </div>
  );
}
