import type { ComponentPropsWithoutRef } from 'react';
import { keyLabel } from '../play2/keyLabel.js';

const CAPITAL = /^[A-Z]$/;

/** One key in Vim notation, as it is printed on a keyboard. A capital letter also shows the Shift arrow. */
export function KeyFace({ name, ...rest }: { readonly name: string } & Omit<ComponentPropsWithoutRef<'kbd'>, 'children'>) {
  const label = name === ' ' ? '␣' : keyLabel(name);
  return <kbd {...rest} {...(CAPITAL.test(label) ? { 'data-shift': true, title: `Shift + ${label.toLowerCase()}` } : {})}>{label}</kbd>;
}
