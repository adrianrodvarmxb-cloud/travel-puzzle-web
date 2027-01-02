import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { PROPUESTA_ON, leerPropuesta } from '@/itinerario/propuesta/lib/propuesta';
import { PropuestaView } from '@/itinerario/propuesta/PropuestaView';
import { cargarPropuesta } from '@/itinerario/propuesta/load';
import { linkSecret } from '@/ops/lib/purpose-key';

// REQ-12510: enlace privado y fuera de buscadores; apagada mientras PROPUESTA_ON sea false.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tu propuesta', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    if (!PROPUESTA_ON) notFound();
    const t = (await searchParams).t;
    const env = process.env as Record<string, string | undefined>;
    const now = new Date();
    const ref = typeof t === 'string' ? await leerPropuesta(t, linkSecret(env, 'itinerary-link'), now) : null;
    const data = ref ? await cargarPropuesta(ref, now) : null;
    if (!data) notFound();
    return <><Navbar /><PropuestaView p={data.propuesta} lang={data.lang} whatsapp={env.WHATSAPP_NUMBER ?? null} /></>;
}
