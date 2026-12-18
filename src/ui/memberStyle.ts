import type { CSSProperties } from 'react';

/** Expose la couleur d'un membre au CSS via la variable --member. */
export function memberStyle(color: string | undefined): CSSProperties | undefined {
  return color === undefined ? undefined : ({ '--member': color } as CSSProperties);
}
