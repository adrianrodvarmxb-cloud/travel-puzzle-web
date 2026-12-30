import { getPrisma } from '@/lib/prisma';
import { getTourSummary } from './tour-summary';
import type { CruceDeps } from './cruce';

/** REQ-12447: dependencias reales (D1). El correo de la reserva se guarda en minúsculas. */
export function cruceDeps(): CruceDeps {
    const prisma = getPrisma();
    return {
        otras: (email) => prisma.freetourBooking.findMany({ where: { email, status: 'active' }, orderBy: { eventUtcDate: 'desc' }, take: 20 }),
        duracion: async (id) => (id ? (await getTourSummary(prisma, id, 'es').catch(() => null))?.duration ?? null : null),
    };
}
