import type { ReactNode } from 'react';

interface ScreenHeaderProps {
  readonly kicker: string;
  readonly title: string;
  readonly actions?: ReactNode;
  readonly children?: ReactNode;
}

export function ScreenHeader({ kicker, title, actions, children }: ScreenHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__row">
        <div>
          <span className="app-header__kicker">{kicker}</span>
          <h1 className="app-header__title">{title}</h1>
        </div>
        {actions !== undefined && <div className="app-header__nav">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
