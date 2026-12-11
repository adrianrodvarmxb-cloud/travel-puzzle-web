import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/layout';
import { unsubscribe } from '@/marketing/unsubscribe';
import { marketingRepo } from '@/marketing/deps';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Darte de baja', robots: { index: false, follow: false } };

const COPY = {
    ok: { title: 'Listo, te diste de baja', body: 'Ya no te enviaremos recomendaciones ni promociones por correo. Los correos de tus reservas (confirmación, recordatorios y cambios) siguen llegando.' },
    unknown: { title: 'No encontramos ese enlace', body: 'Puede que esté incompleto. Si quieres darte de baja, escríbenos y lo hacemos por ti.' },
    failed: { title: 'No pudimos darte de baja', body: 'Fue un problema nuestro. Intenta de nuevo en unos minutos o escríbenos y lo hacemos por ti.' },
} as const;

/** REQ-11203: enlace visible de baja en un clic: abrirlo registra la baja, sin entrar ni confirmar nada más. */
export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const out = await unsubscribe(token, { repo: marketingRepo(), now: new Date().toISOString(), log: console.warn });
    const t = COPY[out];
    return (
        <main className="tp-dark min-h-screen">
            <Navbar />
            <section className="mx-auto w-full max-w-md px-4 py-20">
                <p className="font-data mb-2.5 text-xs uppercase tracking-[0.3em] text-[#008DFF]">TRAVEL PUZZLE</p>
                <h1 className="font-display text-3xl font-bold text-white">{t.title}</h1>
                <p className="mt-3 text-sm leading-relaxed text-[#D5DCEE]">{t.body}</p>
                <Link href="/" className="mt-8 inline-block rounded-xl bg-[#E8202A] px-5 py-3 text-sm font-semibold text-white">Ir a Travel Puzzle</Link>
            </section>
        </main>
    );
}
