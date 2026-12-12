// REQ-11108: recibe los reportes de la CSP report-only y deja una línea corta en el log del Worker. Siempre 204.
// REQ-11294: el cuerpo se lee con tope también cuando no trae Content-Length (antes solo se revisaba ese encabezado).
import { resumenCsp, CSP_REPORT_MAX_BYTES } from '@/ops/lib/csp-report';
import { leerCuerpoConTope } from '@/ops/lib/body-cap';

export async function POST(request: Request) {
    const body = await leerCuerpoConTope(request, CSP_REPORT_MAX_BYTES).catch(() => null); // REQ-11294
    if (body !== null) {
        const r = resumenCsp(body);
        if (r) console.warn(`[csp] ${r.directiva} bloqueó ${r.bloqueado} en ${r.documento}`);
    }
    return new Response(null, { status: 204 });
}
