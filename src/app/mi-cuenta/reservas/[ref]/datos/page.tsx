import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { datosOperadorDeps } from '@/reservas-proveedor/deps';
import { datosPendientes } from '@/reservas-proveedor/datos-operador';
import { ETIQUETAS } from '@/reservas-proveedor/lib/solicitud';
import type { DatoReserva } from '@/reservas-proveedor/lib/config';
import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Datos para el operador', robots: { index: false, follow: false } };

// REQ-11667: ayuda por campo (lo que el operador necesita, sin pedir más de lo que exige su convenio).
const AYUDA: Partial<Record<DatoReserva, string>> = {
    pasaporte: 'Nombre como aparece en el pasaporte, número, nacionalidad y vencimiento de cada viajero.',
    documento: 'Tipo y número de documento de cada viajero.',
    vuelos: 'Aerolínea, número de vuelo, fecha y hora de llegada y salida.',
    dieta: 'Alergias o alimentación especial. Si no hay, escribe «Ninguna».',
    necesidades: 'Movilidad reducida u otra necesidad. Si no hay, escribe «Ninguna».',
    habitaciones: 'Cuántas habitaciones y de qué tipo (doble, dos camas, sencilla).',
    regimen: 'Plan de comidas que prefieres, si el viaje lo ofrece.',
    contacto: 'Teléfono o correo de contacto durante el viaje.',
};

const MENSAJE: Record<string, string> = {
    ok: 'Listo: le mandamos tus datos al operador por el hilo de tu reserva. No los guardamos en nuestro sitio.',
    error: 'No pudimos mandarlos ahora. Inténtalo en unos minutos o escríbele a Mila.',
};

/** REQ-11667: «Datos para el operador» de una reserva bajo solicitud (solo el titular, con sesión). */
export default async function OperatorDataPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ resultado?: string; campo?: string }> }) {
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) redirect('/mi-cuenta/entrar');
    const ref = decodeURIComponent((await params).ref).slice(0, 60);
    const sp = await searchParams;
    const listo = sp.resultado === 'ok' ? MENSAJE.ok : null;
    const p = listo ? null : await datosPendientes(ref, email, datosOperadorDeps(process.env as Record<string, string | undefined>)).catch(() => null);
    if (!listo && !p) notFound();
    const campoMalo = sp.resultado === 'invalido' && sp.campo && sp.campo in ETIQUETAS ? ETIQUETAS[sp.campo as DatoReserva].es : null;
    const sinConsentimiento = sp.resultado === 'invalido' && sp.campo === 'consentimiento';
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                    <nav className="font-data mb-2.5 flex gap-4 text-xs uppercase tracking-[0.3em] text-[#008DFF]">
                        <Link href="/mi-cuenta/reservas">Mis reservas</Link><span className="text-white">Datos para el operador</span>
                    </nav>
                    <h1 className="font-display text-3xl font-bold text-white">Datos para el operador</h1>
                    <p className="mt-2 font-data text-xs uppercase tracking-wider text-[#9AAEE0]">Reserva · {ref}</p>
                    {listo ? <p className="mt-4 text-[#D5DCEE]" role="status">{listo}</p> : (
                        <>
                            <p className="mt-4 text-[#D5DCEE]">{p!.solicitud.detalle.proveedor || 'El operador'} necesita estos datos para tu reserva. Se los mandamos directo por el hilo de tu reserva y no se guardan en nuestro sitio.</p>
                            {campoMalo && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">Falta o sobra texto en «{campoMalo}».</p>}
                            {sinConsentimiento && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">Para mandarlos necesitamos tu autorización (la casilla de abajo).</p>}
                            {sp.resultado === 'error' && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">{MENSAJE.error}</p>}
                            <form method="post" action={`/api/mi-cuenta/reservas/${encodeURIComponent(ref)}/datos`} className="mt-6 space-y-5">
                                {p!.faltantes.map((k) => (
                                    <div key={k}>
                                        <label htmlFor={`dato-${k}`} className="block text-sm font-semibold text-white">{ETIQUETAS[k].es}</label>
                                        {AYUDA[k] && <p id={`ayuda-${k}`} className="mt-1 text-xs text-[#A9B6D6]">{AYUDA[k]}</p>}
                                        <textarea id={`dato-${k}`} name={k} required minLength={2} maxLength={600} rows={3} aria-describedby={AYUDA[k] ? `ayuda-${k}` : undefined}
                                            className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 p-3 text-sm text-white" />
                                    </div>
                                ))}
                                <label className="flex items-start gap-3 text-sm text-[#D5DCEE]">
                                    <input type="checkbox" name="consiento" value="si" required className="mt-1" />
                                    <span>Autorizo que Travel Puzzle le comparta estos datos al operador solo para esta reserva, incluidos los de salud que escriba (alergias, movilidad). <Link href="/privacidad" className="text-[#008DFF] underline">Aviso de privacidad</Link></span>
                                </label>
                                <button type="submit" className="rounded-full bg-tp-blue-primary px-5 py-2.5 text-sm font-semibold text-white">Mandar al operador</button>
                            </form>
                        </>
                    )}
                    <Link href="/mi-cuenta/reservas" className="mt-6 inline-block text-sm text-[#008DFF] underline">Volver a Mis reservas</Link>
                </section>
            </main>
        </>
    );
}
