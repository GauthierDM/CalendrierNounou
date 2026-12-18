import { describeAlert, isBlocking, type WorkTimeAlert } from '../../domain/rules/ChildminderRules';

export function AlertBanner({ alert, prefix }: { alert: WorkTimeAlert; prefix?: string }) {
  return (
    <div className={isBlocking(alert) ? 'alert alert--danger' : 'alert alert--warning'} role="status">
      <svg width="1.25rem" height="1.25rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l10 18H2L12 3zM12 10v5M12 18h.01" />
      </svg>
      <span>
        {prefix !== undefined && <strong>{prefix} : </strong>}
        {describeAlert(alert)}
      </span>
    </div>
  );
}
