// REQ-149: búsqueda de solo lectura para el agente (?q=&proveedores=propios,agencia:x). Sin datos de clientes ni reservas.
// REQ-10849 (decisión 40): también busca en los tours de Tangol (índice del modelo común); salen solo si `tangol` viene
// entre los proveedores encendidos, con la liga a su ficha pública. FREETOUR nunca (decisión 42).
import { NextRequest, NextResponse } from 'next/server';
import { puerta, sinCache } from '../respuesta';
import { buscarAgente } from '@/agente/buscar'; // REQ-11236
// REQ-11233: `q` llega a los tours para filtrar antes de convertir (Mila corta a los 2.5 s).
// REQ-11236: cada búsqueda deja su tiempo en el registro («[agente] buscar ms=…») y en Server-Timing, para medir el p95.

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    const no = puerta(req); if (no) return no;
    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') ?? '').slice(0, 300);
    const proveedores = (sp.get('proveedores') ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 50);
    const t0 = Date.now();
    try {
        const { resultados, ms } = await buscarAgente(q, proveedores);
        console.log(`[agente] buscar ms=${ms} resultados=${resultados.length}`);
        return NextResponse.json({ resultados }, { headers: { ...sinCache.headers, 'server-timing': `buscar;dur=${ms}` } });
    } catch (e) {
        console.error(`[agente] buscar ms=${Date.now() - t0} error:`, (e as Error).message);
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }
}
