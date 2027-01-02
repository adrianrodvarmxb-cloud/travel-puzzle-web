import { getCloudflareContext } from '@opennextjs/cloudflare';
import { NextResponse } from 'next/server';
import { borradorDeTexto, COTIZACION_ON, MAX_PDF_BYTES } from '@/itinerario/cotizacion/lib/borrador';
import { requireAdmin } from '@/trips/deps';

export const dynamic = 'force-dynamic';

type Markdown = { toMarkdown(doc: { name: string; blob: Blob }): Promise<{ format: string; data?: string }> };

/** REQ-12509: lee un PDF con la conversión de Cloudflare (binding AI) y devuelve el borrador. No guarda el archivo. Solo ADMIN. */
export async function POST(request: Request) {
    if (!(await requireAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    if (!COTIZACION_ON) return NextResponse.json({ error: 'Función apagada' }, { status: 404 });
    const file = (await request.formData().catch(() => null))?.get('pdf');
    if (!(file instanceof File) || file.type !== 'application/pdf' || file.size > MAX_PDF_BYTES) return NextResponse.json({ error: 'Sube un PDF de hasta 8 MB' }, { status: 400 });
    const ai = (getCloudflareContext().env as unknown as { AI?: Markdown }).AI;
    const r = await ai?.toMarkdown({ name: 'cotizacion.pdf', blob: file }).catch(() => null);
    if (!r?.data) return NextResponse.json({ error: 'No se pudo leer el PDF' }, { status: 502 });
    return NextResponse.json(borradorDeTexto(r.data));
}
