import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { ItinerarioView } from '@/itinerario/ItinerarioView';
import { ITINERARIO_ON, enlaceValido } from '@/itinerario/lib/link';
import { cargarItinerario } from '@/itinerario/load';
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
    const data = await cargarItinerario(ref, env, now);
    if (!data) notFound();
    return <><Navbar /><ItinerarioView data={data} whatsapp={env.WHATSAPP_NUMBER ?? null} /></>;
}
