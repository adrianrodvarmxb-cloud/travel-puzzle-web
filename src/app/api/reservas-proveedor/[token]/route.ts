import { responderEnlace, verEnlace } from '@/reservas-proveedor/responder';
import { responderDeps } from '@/reservas-proveedor/deps';

export const dynamic = 'force-dynamic';

const html = (p: { status: number; html: string }) =>
    new Response(p.html, { status: p.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' } });

// Blindaje (CLAUDE.md, punto 7): si la base falla, una página útil, nunca la pantalla de error.
const caida = () => html({ status: 503, html: '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Travel Puzzle</title><p>No pudimos abrir la solicitud en este momento. Respondan el correo, por favor. / We could not open the request right now. Please reply to the email.</p></html>' });

const env = () => process.env as Record<string, string | undefined>;

/**
 * REQ-11264 (plan REQ-11153, gate A firmado): página mínima del proveedor, sin login. El token firmado del correo es el
 * único dato. GET solo muestra (los antivirus de correo abren los enlaces); POST «Confirmo» / «No hay lugar», un solo uso.
 * REQ-11317/11318: cobra o libera solo si el proveedor tiene cobroAuto=1 (responder.ts); con 0, solo avisa al PO.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    try { return html(await verEnlace(token, responderDeps(env()))); } catch (e) { console.error('[reserva-proveedor] GET:', (e as Error).message); return caida(); }
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const fd = await req.formData().catch(() => null);
    const form: Record<string, string> = {};
    fd?.forEach((v, k) => { if (typeof v === 'string') form[k] = v; });
    try { return html(await responderEnlace(token, form, responderDeps(env()))); } catch (e) { console.error('[reserva-proveedor] POST:', (e as Error).message); return caida(); }
}
