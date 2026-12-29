// `@brand/*` qaysi restoranga ulanishini BRAND o'zgaruvchisi hal qiladi (next.config.ts).
declare module '@brand/brand' {
  export const brand: import('./types').Brand;
}
declare module '@brand/seed' {
  export const seedData: import('./types').Seed;
}
declare module '@brand/Logo' {
  import type { ReactElement } from 'react';
  /** To'liq logotip */
  export function Logo(p: { className?: string }): ReactElement;
  /** Kichik belgi: xarita ignasi va xato oynasida */
  export function Mark(p: { className?: string }): ReactElement;
}
declare module '@brand/theme.css';
