// REQ-11081: ruta interna de la prueba automática de cobro en MODO DE PRUEBAS de Stripe (firma 2 del PO, 5-12-2026; REQ-10986).
// Puerta: PRUEBA_COBRO_ON="true" + Bearer PRUEBA_COBRO_TOKEN. Apagada o sin llave: 404. El servidor nunca paga: crea la
// solicitud «Prueba TP» y su enlace, informa el estado y reembolsa solo lo que esta prueba creó (sesión cs_test_, solicitud marcada).
// La corre el workflow «Prueba de cobro Stripe (modo pruebas)» (src/scripts/prueba-cobro-stripe.ts).
import { pruebaCobro } from '@/payments/prueba-cobro-route';
import { pruebaCobroDeps } from '@/payments/deps';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    return pruebaCobro(request, pruebaCobroDeps);
}
