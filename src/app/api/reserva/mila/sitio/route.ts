import { NextResponse } from 'next/server';
import { contactFromEnv } from '@/booking/tour-summary';
import { firmaContexto } from '@/booking/mila-chat';
import { milaSitioContexto, milaSitioCopy } from '@/booking/lib/mila-sitio';
import { milaSitioModo, milaSitioVisible, rutaConMila } from '@/booking/lib/mila-sitio-reglas';

export const dynamic = 'force-dynamic';

/** REQ-12512: arma y firma en el servidor lo que necesita la ventana de Mila fuera de la compra. Apagada, 404. */
export async function GET(request: Request) {
    const env = process.env as Record<string, string | undefined>;
    const secreto = env.MILA_AVISOS_SECRET;
    const { whatsapp } = contactFromEnv(env);
    if (!secreto || !whatsapp || !milaSitioVisible(milaSitioModo(env), request.headers.get('host'))) return NextResponse.json({ error: 'No disponible' }, { status: 404 });
    const q = new URL(request.url).searchParams;
    const ruta = q.get('ruta') ?? '';
    const contexto = rutaConMila(ruta) ? milaSitioContexto(ruta) : null;
    if (!contexto) return NextResponse.json({ error: 'Ruta inválida' }, { status: 400 });
    const lang = q.get('lang') ?? 'es';
    return NextResponse.json({
        copy: milaSitioCopy(lang as Parameters<typeof milaSitioCopy>[0]),
        compra: { contexto, firma: await firmaContexto(secreto, contexto) },
        whatsappHref: `https://wa.me/${whatsapp}?text=${encodeURIComponent('Hola Travel Puzzle, quiero ayuda para armar mi viaje.')}`,
    });
}
