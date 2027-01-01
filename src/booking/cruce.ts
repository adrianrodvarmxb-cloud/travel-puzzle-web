// REQ-12447: referencia de otra reserva activa del mismo correo que se encima con esta.
import { seCruzan } from "./lib/cruce";

interface Reserva { refNumber: string; email: string; status: string; tourExternalId: number | null; eventUtcDate: string | null }

export interface CruceDeps {
  otras(email: string): Promise<Reserva[]>;
  duracion(tourExternalId: number | null): Promise<string | null>;
}

export async function buscarCruce(r: Reserva, d: CruceDeps): Promise<string | null> {
  if (r.status !== "active") return null;
  const duration = await d.duracion(r.tourExternalId);
  for (const o of await d.otras(r.email)) {
    if (o.refNumber === r.refNumber || o.status !== "active") continue;
    if (seCruzan({ eventUtcDate: r.eventUtcDate, duration }, { eventUtcDate: o.eventUtcDate, duration: await d.duracion(o.tourExternalId) })) return o.refNumber;
  }
  return null;
}
