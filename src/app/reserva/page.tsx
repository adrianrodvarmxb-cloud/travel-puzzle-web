import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout';
import { CODIGO_RESERVA_ON } from '@/booking/lib/codigo-acceso';
import { CodigoForm } from './CodigoForm';

export const metadata: Metadata = { title: 'Mi reserva', robots: { index: false, follow: false } };

/** REQ-3405: entrar a «Mi reserva» con folio y código por WhatsApp. Apagada responde 404. */
export default function Page() {
    if (!CODIGO_RESERVA_ON) notFound();
    return (
        <><Navbar />        <main className="mx-auto max-w-md px-4 py-10">
            <h1 className="mb-6 text-2xl font-bold">Mi reserva</h1>
            <CodigoForm />
        </main></>
    );
}
