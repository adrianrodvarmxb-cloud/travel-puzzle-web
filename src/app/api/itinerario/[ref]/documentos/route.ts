import { NextResponse } from 'next/server';
import { documentosDeps } from '@/itinerario/documentos/deps';
import { DOCUMENTOS_ON, MAX_BYTES, venceDocumento } from '@/itinerario/documentos/lib/acceso';
import { ultimaFecha } from '@/itinerario/lib/acompanante';
import { cargarItinerario, duenoDeFolio, esDueno } from '@/itinerario/load';
import { auth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ ref: string }> };
const no = (status: number, error: string) => NextResponse.json({ error }, { status });

// REQ-12504: solo con la sesión del correo de la compra.
async function entrar({ params }: Ctx) {
    if (!DOCUMENTOS_ON) return no(404, 'No disponible');
    const { ref } = await params;
    const [dueno, sesion, docs] = await Promise.all([duenoDeFolio(ref), auth().catch(() => null), documentosDeps()]);
    if (!dueno || !esDueno(sesion?.user?.email, dueno.email)) return no(401, 'No autorizado');
    return docs ? { ref, email: dueno.email, docs } : no(503, 'No disponible');
}

export async function GET(request: Request, ctx: Ctx) {
    const s = await entrar(ctx);
    if (s instanceof NextResponse) return s;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ documentos: await s.docs.listar(s.email) }, { headers: { 'Cache-Control': 'no-store' } });
    const d = await s.docs.leer(s.email, id);
    if (!d) return no(404, 'No encontrado');
    return new NextResponse(d.contenido, { headers: { 'Content-Type': d.tipo, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.nombre)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

export async function POST(request: Request, ctx: Ctx) {
    const s = await entrar(ctx);
    if (s instanceof NextResponse) return s;
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 100_000) return no(413, 'tamano');
    const form = await request.formData().catch(() => null);
    const file = form?.get('archivo');
    if (!(file instanceof File) || form?.get('acepto') !== 'si') return no(400, 'acepto');
    const itinerario = await cargarItinerario(s.ref, process.env as Record<string, string | undefined>, new Date()).catch(() => null);
    const r = await s.docs.subir(s.email, file.name, new Uint8Array(await file.arrayBuffer()), venceDocumento(itinerario && ultimaFecha(itinerario.dias), new Date()));
    return r === 'ok' ? NextResponse.json({ ok: true }) : no(400, r);
}

export async function DELETE(request: Request, ctx: Ctx) {
    const s = await entrar(ctx);
    if (s instanceof NextResponse) return s;
    await s.docs.borrar(s.email, new URL(request.url).searchParams.get('id') ?? '');
    return NextResponse.json({ ok: true });
}
