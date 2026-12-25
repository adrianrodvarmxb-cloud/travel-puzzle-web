import { NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { dbDePrisma } from '@/proveedores/repository';
import { envioSchema } from '@/encuesta/lib/preguntas';
import { guardarRespuesta } from '@/encuesta/guardar';

export const dynamic = 'force-dynamic';

/** REQ-11905: recibe una respuesta anónima de /encuesta. */
export async function POST(request: Request) {
    const parsed = envioSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'datos' }, { status: 400 });
    try {
        await guardarRespuesta(dbDePrisma(getPrisma() as never), parsed.data, new Date().toISOString());
        return NextResponse.json({ ok: true }, { status: 201 });
    } catch (e) {
        console.error('[encuesta] no se pudo guardar', (e as Error).message);
        return NextResponse.json({ error: 'no-disponible' }, { status: 503 });
    }
}
