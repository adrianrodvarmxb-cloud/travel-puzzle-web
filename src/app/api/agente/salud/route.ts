// REQ-11236: chequeo público de la búsqueda de Mila. Corre búsquedas fijas por el mismo camino que /api/agente/buscar y
// responde SOLO tiempos y cuántos resultados hubo (ni títulos ni precios). Lo consulta cada hora `salud-cuenta` y avisa
// al PO si tarda más de lo debido o falla; de paso deja calientes el índice y las cachés del isolate.
import { NextResponse } from 'next/server';
import { agenteHabilitado } from '@/agente/catalogo';
import { buscarAgente } from '@/agente/buscar';
import { BUSQUEDAS_SALUD, PROVEEDORES_SALUD } from '@/agente/lib/salud';

export const dynamic = 'force-dynamic';

export async function GET() {
    const env = process.env as Record<string, string | undefined>;
    if (!agenteHabilitado(env)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const pruebas: { q: string; ms: number; resultados: number; error?: string }[] = [];
    for (const q of BUSQUEDAS_SALUD) {
        const t0 = Date.now();
        try { const r = await buscarAgente(q, [...PROVEEDORES_SALUD], env); pruebas.push({ q, ms: r.ms, resultados: r.resultados.length }); }
        catch (e) { pruebas.push({ q, ms: Date.now() - t0, resultados: 0, error: (e as Error).message.slice(0, 120) }); }
    }
    console.log(`[agente] salud ${JSON.stringify(pruebas)}`);
    return NextResponse.json({ pruebas }, { headers: { 'cache-control': 'no-store' } });
}
