/** REQ-11087 (L4): I/O para el operador de una solicitud (Prisma); la regla vive en `lib/operator.ts`. */
import { getPrisma } from "@/lib/prisma";
import { confirmationOperator } from "./lib/operator";


/**
 * REQ-11087 (L4): prestador que opera el viaje o la experiencia de una solicitud. `tripId` es el id de `Trip` (viaje de
 * agencia o propio) o el de `Tour` (Tangol). Si la lectura falla, el correo sale sin la línea (nunca se inventa).
 */
export async function operatorForTrip(tripId: string | null | undefined): Promise<string | null> {
  if (!tripId) return null;
  try {
    const prisma = getPrisma();
    const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { agencyId: true, agency: { select: { name: true } } } });
    if (trip) return confirmationOperator({ trip: { agencyId: trip.agencyId, agencyName: trip.agency?.name ?? null } });
    const tour = await prisma.tour.findUnique({ where: { id: tripId }, select: { providerId: true, providerTitle: true } });
    return tour ? confirmationOperator({ tour: { providerId: tour.providerId, providerTitle: tour.providerTitle } }) : null;
  } catch {
    return null;
  }
}
