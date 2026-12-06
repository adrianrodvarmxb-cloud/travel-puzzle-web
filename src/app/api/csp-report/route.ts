// REQ-11108: recibe los reportes de la CSP report-only y deja una línea corta en el log del Worker. Siempre 204.
import { resumenCsp, CSP_REPORT_MAX_BYTES } from '@/ops/lib/csp-report';

export async function POST(request: Request) {
    if (Number(request.headers.get('content-length') ?? 0) <= CSP_REPORT_MAX_BYTES) {
        const r = resumenCsp(await request.text());
        if (r) console.warn(`[csp] ${r.directiva} bloqueó ${r.bloqueado} en ${r.documento}`);
    }
    return new Response(null, { status: 204 });
}
