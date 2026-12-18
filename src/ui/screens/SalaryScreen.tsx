import { useState, type FormEvent } from 'react';
import type { MemberEstimate, PayDifference } from '../../application/useCases/PayEstimates';
import { DomainError } from '../../domain/DomainError';
import { euros, PAY_FIELD_LABELS, PAY_MINIMUMS, type PayField, type PaySettings } from '../../domain/model/PaySettings';
import { fromParts, monthOf, yearOf, type IsoDate } from '../../domain/time/IsoDate';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { MONTH_NAMES, todayIso } from '../dates';
import { useAsync } from '../useAsync';
import { useHousehold } from '../useHousehold';
import { useUseCases } from '../useUseCases';

type FormValues = Record<PayField, string>;

const DEFAULTS: Omit<PaySettings, 'updatedAt'> = {
  hourlyGross: PAY_MINIMUMS.hourlyGross,
  contractHoursPerWeek: 40,
  weeksPerYear: 52,
  majorationPercent: PAY_MINIMUMS.majorationPercent,
  maintenancePerDay: PAY_MINIMUMS.maintenanceFor9Hours,
  mealPerDay: 0,
};

const FIELDS = Object.keys(PAY_FIELD_LABELS) as PayField[];
const UNITS: Record<PayField, string> = {
  hourlyGross: '€',
  contractHoursPerWeek: 'h',
  weeksPerYear: 'sem.',
  majorationPercent: '%',
  maintenancePerDay: '€',
  mealPerDay: '€',
};

const toForm = (s: Omit<PaySettings, 'updatedAt'>): FormValues =>
  Object.fromEntries(FIELDS.map((f) => [f, String(s[f]).replace('.', ',')])) as FormValues;
const parse = (value: string): number => Number(value.replace(',', '.').trim());
const formatValue = (field: PayField, value: number): string =>
  UNITS[field] === '€' ? euros(value) : `${value.toLocaleString('fr-FR')} ${UNITS[field]}`;

/** Salaire estimé du mois : chacun saisit ses paramètres, l'appli compare les calculs. */
export function SalaryScreen({ onClose }: { onClose: () => void }) {
  const { savePaySettings, getMonthPay } = useUseCases();
  const { me, refresh } = useHousehold();
  const [anchor, setAnchor] = useState<IsoDate>(() => todayIso());
  const year = yearOf(anchor);
  const month = monthOf(anchor);
  const { data: pay, refresh: reload } = useAsync(() => getMonthPay.execute(year, month), [getMonthPay, year, month]);
  const [form, setForm] = useState<FormValues>(() => toForm(me.paySettings ?? DEFAULTS));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const shiftMonth = (delta: number) => {
    const index = year * 12 + (month - 1) + delta;
    setAnchor(fromParts(Math.floor(index / 12), (index % 12) + 1, 1));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    try {
      const values = Object.fromEntries(FIELDS.map((f) => [f, parse(form[f])])) as Omit<PaySettings, 'updatedAt'>;
      await savePaySettings.execute(me.id, values, new Date().toISOString());
      setSaved(true);
      refresh();
      reload();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'L’enregistrement a échoué.');
    }
  };

  const mine = pay?.estimates.find((e) => e.member.id === me.id);
  const others = pay?.estimates.filter((e) => e.member.id !== me.id) ?? [];

  return (
    <div className="screen">
      <ScreenHeader
        kicker="Salaire estimé"
        title={`${MONTH_NAMES[month - 1] ?? ''} ${year}`}
        actions={
          <>
            <button type="button" className="icon-button" aria-label="Mois précédent" onClick={() => shiftMonth(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="icon-button" aria-label="Mois suivant" onClick={() => shiftMonth(1)}>
              <Icon name="chevronRight" />
            </button>
          </>
        }
      />
      <main className="screen__body">
        <button type="button" className="link-button" onClick={onClose}>
          Retour au compte
        </button>
        {pay !== null && pay.differences.length > 0 && <DifferencesAlert differences={pay.differences} />}

        {mine !== undefined ? (
          <EstimateCard title="Mon calcul" item={mine} />
        ) : (
          <p className="field__hint">Saisissez vos paramètres ci-dessous pour obtenir votre calcul.</p>
        )}
        {others.map((item) => (
          <EstimateCard key={item.member.id} title={`Calcul de ${item.member.firstName}`} item={item} />
        ))}

        <form className="salary-form" onSubmit={submit}>
          <h2 className="section-title">Mes paramètres</h2>
          <CalculationHelp />
          {FIELDS.map((field) => (
            <label key={field} className="field field--inline">
              <span>{PAY_FIELD_LABELS[field]}</span>
              <span className="field__with-unit">
                <input
                  inputMode="decimal"
                  value={form[field]}
                  onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
                  required
                />
                <span className="field__unit">{UNITS[field]}</span>
              </span>
            </label>
          ))}
          <p className="field__hint">
            Minimums au 1er décembre 2026 : {euros(PAY_MINIMUMS.hourlyGross)} brut de l’heure ({euros(PAY_MINIMUMS.hourlyGrossAmAp)} avec le titre AM-AP), entretien{' '}
            {euros(PAY_MINIMUMS.maintenanceFor9Hours)} pour 9 h et jamais moins de {euros(PAY_MINIMUMS.maintenanceFloor)} par jour.
          </p>
          {error !== null && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {saved && <p className="field__hint" role="status">Paramètres enregistrés.</p>}
          <button type="submit" className="primary-button">
            Enregistrer mes paramètres
          </button>
        </form>

        <p className="field__hint">
          Estimation : la régularisation annuelle et la comparaison avec le 1/10e (faite sur l’année du 1er juin au 31 mai) ne sont pas comptées. Les absences non payées sont celles « Malade » (certificat, dans la limite de 5 jours sur 12 mois). Le net est approché avec le « chiffre magique » 0,7812 (21,88 % de cotisations salariales) ; le net exact et le bulletin de salaire officiel sont ceux de Pajemploi. Sources :{' '}
          <a href="https://www.legifrance.gouv.fr/conv_coll/article/KALIARTI000054254156" target="_blank" rel="noreferrer">
            avenant n° 10
          </a>
          ,{' '}
          <a href="https://www.urssaf.fr/accueil/outils-documentation/taux-baremes/taux-baremes-assistant-maternel.html" target="_blank" rel="noreferrer">
            URSSAF
          </a>
          ,{' '}
          <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F12812" target="_blank" rel="noreferrer">
            Service-public.fr
          </a>
          .
        </p>
      </main>
    </div>
  );
}

/** Détail des formules, dépliable sous « Mes paramètres ». */
function CalculationHelp() {
  return (
    <details className="recap calc-help">
      <summary className="recap__summary">ⓘ Comment c’est calculé</summary>
      <ul className="calc-help__list">
        <li>
          <strong>Salaire mensualisé</strong> : taux horaire × heures par semaine × semaines par an ÷ 12. Exemple : 4,38 € × 35 h × 52 ÷ 12 = 664,30 €, le même
          chaque mois.
        </li>
        <li>
          <strong>Heures complémentaires</strong> : heures au-delà du contrat dans une semaine, jusqu’à 45 h, au taux normal.
        </li>
        <li>
          <strong>Heures majorées</strong> : au-delà de 45 h dans une semaine, taux × (1 + majoration). Si le contrat dépasse déjà 45 h, seule la majoration
          s’ajoute pour ces heures.
        </li>
        <li>
          <strong>Absences non payées</strong> (enfant malade avec certificat) : mensualisé × heures manquées ÷ heures prévues dans le mois.
        </li>
        <li>
          <strong>Salaire brut</strong> = mensualisé − absences + complémentaires + majorées. <strong>Net estimé</strong> = brut × 0,7812 (le « chiffre magique »).
        </li>
        <li>
          <strong>Entretien</strong>, par jour de garde réel : montant pour 9 h × heures du jour ÷ 9, jamais moins de 2,65 €. Exemple avec 3,96 € : 2,65 € jusqu’à
          6 h environ, puis + 0,44 € par heure (8 h → 3,52 €, 10 h → 4,40 €). Pas de cotisations : il s’ajoute au brut et au net.
        </li>
        <li>
          <strong>Repas</strong> : montant par jour × jours de garde.
        </li>
        <li>
          <strong>Congés payés</strong> : sur 52 semaines, déjà compris dans le mensualisé (rien en plus, rien en moins). Sur 46 semaines ou moins : mensualisé ÷
          26 par jour pris, en plus.
        </li>
        <li>
          <strong>Total du mois</strong> = salaire brut (ou net) + entretien + repas.
        </li>
      </ul>
    </details>
  );
}

function EstimateCard({ title, item }: { title: string; item: MemberEstimate }) {
  const e = item.estimate;
  const rows: [string, number, boolean?][] = [
    ['Salaire mensualisé', e.baseSalary],
    [`Absences non payées (${e.unpaidHours.toLocaleString('fr-FR')} h)`, -e.absenceDeduction],
    [`Heures complémentaires (${e.complementaryHours.toLocaleString('fr-FR')} h)`, e.complementaryPay],
    [`Heures majorées au-delà de 45 h (${e.majoredHours.toLocaleString('fr-FR')} h)`, e.majoredPay],
    ['Salaire brut', e.grossSalary, true],
    ['Salaire net estimé (brut × 0,7812)', e.netSalary, true],
    ['Indemnités d’entretien', e.maintenance],
    ['Indemnités de repas', e.meals],
  ];
  return (
    <section className="estimate">
      <h2 className="estimate__title">{title}</h2>
      <dl className="estimate__rows">
        {rows.map(([label, amount, strong]) => (
          <div key={label} className={strong === true ? 'estimate__row estimate__row--strong' : 'estimate__row'}>
            <dt>{label}</dt>
            <dd>{euros(amount)}</dd>
          </div>
        ))}
        <div className="estimate__row estimate__row--total">
          <dt>{e.paidLeaveIncluded ? 'Total du mois' : 'Total sans congés payés'}</dt>
          <dd>
            {euros(e.total)} brut · {euros(e.netTotal)} net
          </dd>
        </div>
        {e.paidLeaveIncluded ? (
          // 52 semaines : les congés remplacent le salaire des jours pris, le mensualisé reste entier.
          <p className="field__hint">
            {e.paidLeave > 0
              ? `Congés payés de ce mois : ${euros(e.paidLeave)} brut, déjà inclus dans le salaire mensualisé. Sans eux, ces jours seraient retirés du salaire.`
              : 'Contrat sur 52 semaines : les congés payés sont inclus dans le salaire mensualisé, payés au moment où ils sont pris.'}
          </p>
        ) : (
          <>
            <div className="estimate__row">
              <dt>Congés payés pris ce mois-ci (1/26e par jour)</dt>
              <dd>{euros(e.paidLeave)}</dd>
            </div>
            <div className="estimate__row estimate__row--total">
              <dt>Total avec congés payés</dt>
              <dd>
                {euros(e.totalWithPaidLeave)} brut · {euros(e.netTotalWithPaidLeave)} net
              </dd>
            </div>
          </>
        )}
      </dl>
    </section>
  );
}

/** Message commun aux parents et à la nounou : quel paramètre diffère, et qui a saisi quoi. */
export function DifferencesAlert({ differences }: { differences: readonly PayDifference[] }) {
  return (
    <div className="alert alert--warning" role="alert">
      <div>
        <strong>Vos calculs ne donnent pas le même résultat.</strong> Mettez-vous d’accord sur :
        <ul className="differences">
        {differences.map((d) => (
          <li key={d.field}>
            {d.label} : {d.values.map((v) => `${v.member.firstName} ${formatValue(d.field, v.value)}`).join(', ')}
          </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
