/**
 * REQ-11454: las tarjetas de viajes se releen cuando cambia la última edición (`card-sources-cache.ts`): todo UPDATE de Trip
 * escrito a mano debe mover «updatedAt», como lo hace Prisma. ISO en UTC, el mismo formato que ya guarda la tabla.
 */
// REQ-11454
export const EDITADO = `"updatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
