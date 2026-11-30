import { compra, depsReales } from '@/booking/tangol-purchase-route';

export const dynamic = 'force-dynamic';

/**
 * REQ-10962 · Ola 8, paso «tus datos» de Tangol. REQ-10964 (PR 4): re-cotiza en vivo, comprueba edades y hotel y, solo
 * con `STRIPE_HOLD_ENABLED` y `STRIPE_ENABLED` encendidas, da de alta `TripRequest` + `Payment` y manda al checkout de
 * retención; apagada, `error=disabled` y nada se guarda. La lógica vive en `src/booking/tangol-purchase-route.ts`.
 */
// REQ-10962, REQ-10964
export async function POST(request: Request) {
    return compra(request, depsReales);
}
