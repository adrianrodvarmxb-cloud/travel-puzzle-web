// REQ-11742: conector público de solo lectura para ChatGPT y Claude (MCP). Sin llave ni cookies: da lo mismo que las fichas
// públicas, por eso no filtra Origin; el tope por IP lo pone el Worker (`ops/lib/limite-post`). GET responde 405 (sin SSE), como pide la especificación.
import { NextRequest, NextResponse } from 'next/server';
import { buscarAgente } from '@/agente/buscar';
import { catalogoDeps } from '@/agente/catalogo';
import { cargarDetalle } from '@/agente/detalle';
import { buscarConRespaldo } from '@/agente/lib/free-tour-respaldo';
import { MAX_CUERPO, paginasConCosto, proveedoresConector, responderMcp } from '@/agente/lib/mcp';
import { getDestinations } from '@/destinations/server';
import { FREETOUR } from '@/agente/lib/catalogo';
import { freetourPromoFlags } from '@/freetour/lib/promo-policy';
import { sugerirAtracciones } from '@/search/lib/pagina-destino';

export const dynamic = 'force-dynamic';

const proveedores = async () => proveedoresConector((await (await catalogoDeps()).agencias()).map((a) => a.id), process.env.TANGOL_ENABLED === 'true');
const freeTours = () => (freetourPromoFlags(process.env as Record<string, string | undefined>).chatbot ? [FREETOUR] : []); // misma bandera que Mila

export async function POST(req: NextRequest) {
    if (Number(req.headers.get('content-length')) > MAX_CUERPO) return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, { status: 413 });
    const { status, body } = await responderMcp(await req.text(), req.headers.get('mcp-protocol-version'), {
        // Con costo primero; free tours solo si no hay nada con costo (Adri, 24-12-2026).
        buscar: async (q) => buscarConRespaldo(q, await getDestinations(), {
            conCosto: async (x) => (await buscarAgente(x, await proveedores())).resultados,
            freeTours: async (x) => (freeTours().length ? (await buscarAgente(x, freeTours())).resultados : []),
        }),
        detalle: async (slug) => cargarDetalle(slug, 'es', new Set([...await proveedores(), ...freeTours()])),
        paginas: async (q) => paginasConCosto(sugerirAtracciones([await getDestinations()], q), process.env.SITE_URL ?? 'https://travelpuzzle.com.mx'),
    });
    const init = { status, headers: { 'cache-control': 'no-store' } };
    return body === null ? new NextResponse(null, init) : NextResponse.json(body, init);
}
