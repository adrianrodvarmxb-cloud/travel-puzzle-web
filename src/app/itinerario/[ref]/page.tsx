import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { loginUrlFor } from '@/accounts/lib/booking-identity';
import { Navbar } from '@/components/layout/Navbar';
import { ItinerarioView } from '@/itinerario/ItinerarioView';
import { ITINERARIO_ON, enlaceValido, tokenAcompanante, venceAcompanante } from '@/itinerario/lib/link';
import { ultimaFecha } from '@/itinerario/lib/acompanante';
import { cargarItinerario, duenoDeFolio, esDueno } from '@/itinerario/load';
import { auth } from '@/lib/auth';
import { linkSecret } from '@/ops/lib/purpose-key';

// REQ-12281: enlace privado, firmado y fuera de buscadores; apagado mientras ITINERARIO_ON sea false.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tu itinerario', robots: { index: false, follow: false }, referrer: 'no-referrer' };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function Page({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    if (!ITINERARIO_ON) notFound();
    const [{ ref }, q] = await Promise.all([params, searchParams]);
    const env = process.env as Record<string, string | undefined>;
    const now = new Date();
    if (!(await enlaceValido(ref, Number(one(q.e)), one(q.s), linkSecret(env, 'itinerary-link'), now))) notFound();
    // REQ-12282: el enlace solo no basta; hay que entrar con el correo de la compra (antes no se muestra ningún dato).
    const dueno = await duenoDeFolio(ref);
    if (!dueno) notFound();
    const sesion = (await auth().catch(() => null))?.user?.email;
    const aqui = `/itinerario/${encodeURIComponent(ref)}?e=${one(q.e)}&s=${one(q.s)}`;
    if (!sesion) redirect(loginUrlFor(aqui));
    if (!esDueno(sesion, dueno.email)) return <><Navbar /><p style={{ padding: 32 }}>Este itinerario es de otro correo. Entra a <a href="/mi-cuenta">Mi cuenta</a> con el correo de la compra.</p></>;
    const data = await cargarItinerario(ref, env, now);
    if (!data) notFound();
    // REQ-12288: el comprador comparte la vista de acompañante.
    const fin = ultimaFecha(data.dias);
    const site = (env.SITE_URL ?? 'https://travelpuzzle.com.mx').replace(/\/+$/, '');
    const compartir = fin ? { url: `${site}/itinerario/compartido?t=${await tokenAcompanante(ref, venceAcompanante(fin), linkSecret(env, 'itinerary-link'))}`, vence: venceAcompanante(fin) } : null;
    return <><Navbar /><ItinerarioView data={data} whatsapp={env.WHATSAPP_NUMBER ?? null} compartir={compartir} /></>;
}
