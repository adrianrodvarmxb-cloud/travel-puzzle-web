import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { ItinerarioView } from '@/itinerario/ItinerarioView';
import { paraAcompanante } from '@/itinerario/lib/acompanante';
import { ITINERARIO_ON, leerAcompanante } from '@/itinerario/lib/link';
import { cargarItinerario } from '@/itinerario/load';
import { linkSecret } from '@/ops/lib/purpose-key';

// REQ-12288: vista de acompañante, sin iniciar sesión y sin datos de la reserva; apagada con ITINERARIO_ON.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Itinerario compartido', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    if (!ITINERARIO_ON) notFound();
    const t = (await searchParams).t;
    const env = process.env as Record<string, string | undefined>;
    const now = new Date();
    const enlace = typeof t === 'string' ? await leerAcompanante(t, linkSecret(env, 'itinerary-link'), now) : null;
    const data = enlace ? await cargarItinerario(enlace.ref, env, now) : null;
    if (!enlace || !data) notFound();
    return <><Navbar /><ItinerarioView data={paraAcompanante(data, enlace.vence)} whatsapp={env.WHATSAPP_NUMBER ?? null} /></>;
}
