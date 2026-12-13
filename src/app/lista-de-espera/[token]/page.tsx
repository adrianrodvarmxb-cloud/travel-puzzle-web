import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { EmailFrame, Hero } from '@/components/booking/email-ui';
import { contactFromEnv } from '@/booking/tour-summary';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { waitlistOn } from '@/waitlist/lib/flag';
import { linkOutcome } from '@/waitlist/lib/link';
import { entryByToken } from '@/waitlist/deps';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Lista de espera', robots: { index: false, follow: false } };

interface Props {
    params: Promise<{ token: string }>;
    searchParams: Promise<{ baja?: string; hecho?: string }>;
}

/**
 * REQ-11409 (REQ-11165, PR 4 de 4): enlace del correo «Se liberó un lugar». Vigente (2 h), lleva al paso de reserva del
 * evento; vencido, lo dice. «Ya no me interesa» pide confirmar con un botón (POST), nunca con el GET del enlace.
 */
export default async function ListaDeEsperaPage({ params, searchParams }: Props) {
    const env = process.env as Record<string, string | undefined>;
    if (!waitlistOn(env.ADULT_CONTACT_CHECK_ENABLED, (await headers()).get('host'))) redirect('/tours');
    const { token } = await params;
    const sp = await searchParams;
    const entry = await entryByToken(token).catch(() => null);
    const out = sp.hecho ? null : linkOutcome(entry, new Date(), sp.baja === '1');
    if (out?.kind === 'reserve') redirect(out.url);

    const c = contactFromEnv(env);
    const wa = whatsappUrl(c.whatsapp, 'Hola Travel Puzzle, tengo una duda sobre la lista de espera.');
    const texto = sp.hecho
        ? { status: 'Lista de espera', title: 'Listo, ya no te avisaremos', subtitle: 'Te sacamos de la lista y el lugar pasa a la siguiente persona.' }
        : out?.kind === 'confirm-baja'
            ? { status: 'Lista de espera', title: '¿Ya no te interesa?', subtitle: 'Si confirmas, te sacamos de la lista y el lugar pasa a la siguiente persona.' }
            : { status: 'Enlace vencido', title: 'Este enlace ya no está vigente', subtitle: 'Las 2 horas para reservar ya pasaron o el lugar pasó a la siguiente persona. Puedes buscar otra fecha en la ficha del tour.' };
    return (
        <EmailFrame wa={wa} socials={c.socials} site={siteFooterFromEnv(env)}>
            <Hero status={texto.status} dot="bg-[#9AAEE0]" statusText="text-[#F3F8B0]" title={texto.title} subtitle={texto.subtitle} />
            <div className="px-6 py-7">
                {out?.kind === 'confirm-baja' ? (
                    <form method="post" action="/api/lista-espera/baja">
                        <input type="hidden" name="token" value={token} />
                        <button type="submit" className="block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">Sí, sácame de la lista</button>
                    </form>
                ) : (
                    <a href="/tours" className="block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">Ver tours</a>
                )}
            </div>
        </EmailFrame>
    );
}
