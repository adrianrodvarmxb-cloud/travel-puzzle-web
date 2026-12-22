// REQ-11691 (plan firmado por Adri el 20-12-2026; frente #1560): el único recordatorio de Mila a quien mandó el formulario y
// en 48 h no abrió el WhatsApp, y el borrado de las filas de 30 días. La llama el cron del Worker cada hora (minuto 15).
// No hace nada mientras RECORDATORIO_CONTACTO_ON sea false (encenderlo = correos a clientes: OK visual del PO, REQ-11693).
import { NextResponse } from 'next/server';
import { cronAutorizado } from '@/ops/lib/cron-auth';
import { RECORDATORIO_CONTACTO_ON } from '@/contact/lib/seguimiento';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    if (!cronAutorizado(request.headers.get('authorization'), process.env.CRON_SECRET)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!RECORDATORIO_CONTACTO_ON) return NextResponse.json({ success: true, skipped: 'apagado' });
    const env = process.env as Record<string, string | undefined>;
    try {
        const [{ correrRecordatorios, createSeguimientoRepo }, { seguimientoDb }, { sendEmail }] = await Promise.all([
            import('@/contact/seguimiento'), import('@/contact/deps'), import('@/notifications/resend'),
        ]);
        const apiKey = env.RESEND_API_KEY ?? '';
        const r = await correrRecordatorios({
            enabled: !!apiKey,
            repo: createSeguimientoRepo(await seguimientoDb()),
            send: (m) => sendEmail({ apiKey, fetch }, m),
            now: () => new Date(),
            whatsapp: env.WHATSAPP_NUMBER,
            logoUrl: `${(env.SITE_URL ?? 'https://travelpuzzle.com.mx').replace(/\/+$/, '')}/brand/logo-tp-oscuro.png`,
            log: (l) => console.error(l),
        });
        return NextResponse.json({ success: true, ...r });
    } catch (e) {
        console.error('[cron] contacto:', (e as Error).message);
        return NextResponse.json({ success: false, error: 'unavailable' }, { status: 503 });
    }
}
