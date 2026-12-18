'use client';
import { createContext, useContext } from 'react';
import type { SitePages } from '@/site/lib/pages';

/** Banderas que el servidor decide y la UI de cliente solo lee (DIP: el menú no lee process.env). */
export interface FeatureFlags {
  transfers: boolean;
  ownTrips?: boolean;
  primeraPieza?: boolean;
  /** REQ-453 */
  dayTrips?: boolean;
  /** REQ-241: páginas institucionales encendidas (enlaces del pie). */
  pages?: Partial<SitePages>;
  /** D9 (INC-001): año del pie calculado en el servidor, para que el cliente no use Date al pintar. */
  year?: number;
  /** REQ-3335: enlaces de la columna «Guías» del pie por idioma, armados en el servidor. */
  guideLinks?: Record<string, { href: string; label: string }[]>;
  /** REQ-11609: «Arma tu viaje» en el menú solo con su bandera encendida. */
  armaTuViaje?: boolean;
}
const Ctx = createContext<FeatureFlags>({ transfers: false, ownTrips: false, primeraPieza: false });

export function FeatureFlagsProvider({ flags, children }: { flags: FeatureFlags; children: React.ReactNode }) {
  return <Ctx.Provider value={flags}>{children}</Ctx.Provider>;
}
export const useFeatureFlags = () => useContext(Ctx);
