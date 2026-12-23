import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { loginUrlFor } from '@/accounts/lib/booking-identity';
import { datosOperadorDeps } from '@/reservas-proveedor/deps';
import { datosPendientes } from '@/reservas-proveedor/datos-operador';
import { CAMPOS_VIAJERO, campoConCasillaSensible, porViajero } from '@/reservas-proveedor/lib/datos-operador';
import { datosCopy } from '@/reservas-proveedor/lib/datos-copy';
import type { DatoReserva } from '@/reservas-proveedor/lib/config';
import { cartLang } from '@/cart/lib/copy';
import { leerRefPieza } from '@/cart/lib/ref-pieza';
import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Datos para el operador', robots: { index: false, follow: false }, referrer: 'same-origin' as const }; // el enlace firmado no sale a otros sitios; con «no-referrer» el navegador manda Origin: null y el envío da 404

/** REQ-11667: «Datos para el operador» de una reserva bajo solicitud (solo el titular, con sesión). REQ-11732: o de una pieza del carrito, con el enlace firmado de su viaje (`t`, sin cuenta). */
export default async function OperatorDataPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ resultado?: string; campo?: string; t?: string; idioma?: string }> }) {
    const ref = decodeURIComponent((await params).ref).slice(0, 60);
    const sp = await searchParams;
    const pieza = typeof sp.t === 'string' ? leerRefPieza(ref) : null; // REQ-11732
    const email = pieza ? null : (await auth().catch(() => null))?.user?.email;
    if (!pieza && !email) redirect(loginUrlFor(`/mi-cuenta/reservas/${encodeURIComponent(ref)}/datos`)); // REQ-11895: tras entrar regresa al formulario
    const lang = cartLang(sp.idioma);
    const c = datosCopy(lang);
    const firma = pieza ? `?${new URLSearchParams({ t: sp.t!, idioma: lang })}` : '';
    const volver = pieza ? { href: `/arma-tu-viaje?${new URLSearchParams({ autorizado: pieza.folio, t: sp.t! })}`, texto: c.volverViaje } : { href: '/mi-cuenta/reservas', texto: c.volver };
    const listo = sp.resultado === 'ok' ? c.ok : null;
    const p = listo ? null : await datosPendientes(ref, pieza ? { t: sp.t } : email!, datosOperadorDeps(process.env as Record<string, string | undefined>)).catch(() => null);
    if (!listo && !p) notFound();
    const campoMalo = sp.resultado === 'invalido' && sp.campo && Object.hasOwn(c.campos, sp.campo) ? c.campos[sp.campo as DatoReserva] : null;
    const sinConsentimiento = sp.resultado === 'invalido' && sp.campo === 'consentimiento';
    return (
        <>
            <Navbar />
            <main lang={lang} className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-xl px-4 pb-16 pt-28">
                    <nav className="font-data mb-2.5 flex gap-4 text-xs uppercase tracking-[0.3em] text-[#008DFF]">
                        <Link href={volver.href}>{volver.texto}</Link><span className="text-white">{c.titulo}</span>
                    </nav>
                    <h1 className="font-display text-3xl font-bold text-white">{c.titulo}</h1>
                    <p className="mt-2 font-data text-xs uppercase tracking-wider text-[#9AAEE0]">{c.reserva} · {ref}</p>
                    {listo ? <p className="mt-4 text-[#D5DCEE]" role="status">{listo}</p> : (
                        <>
                            <p className="mt-4 text-[#D5DCEE]">{c.intro(p!.solicitud.detalle.proveedor || c.operador)}</p>
                            <p className="mt-2 text-sm text-[#A9B6D6]">{c.obligatorios}</p>{/* REQ-11770 (UX-23) */}
                            {campoMalo && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">{c.campoMal(campoMalo)}</p>}
                            {sinConsentimiento && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">{c.sinPermiso}</p>}
                            {sp.resultado === 'error' && <p className="mt-3 text-sm text-[#FFB4A6]" role="alert">{c.error}</p>}
                            <form method="post" action={`/api/mi-cuenta/reservas/${encodeURIComponent(ref)}/datos${firma}`} className="mt-8 space-y-8">
                                {p!.faltantes.map((k) => porViajero(k) ? ( // REQ-11770
                                    <div key={k} className="space-y-5">
                                        <h2 className="text-base font-semibold text-white">{c.campos[k]}</h2>
                                        {Array.from({ length: p!.viajeros }, (_, i) => (
                                            <fieldset key={i} className="rounded-2xl border border-white/15 p-5">
                                                <legend className="px-1 text-base font-semibold text-white">{c.viajero(i + 1)}</legend>
                                                <div className="grid gap-5">
                                                {CAMPOS_VIAJERO[k as keyof typeof CAMPOS_VIAJERO].map((campo) => (
                                                    <label key={campo} className="block text-sm text-[#D5DCEE]">{c.porViajero[campo]}
                                                        <input name={`${k}_${i + 1}_${campo}`} type={campo === 'vence' ? 'date' : 'text'} required minLength={2} maxLength={100} autoComplete="off"
                                                            className="mt-2 block h-12 w-full rounded-xl border border-white/30 bg-white/5 px-3 text-base text-white [color-scheme:dark]" />
                                                    </label>
                                                ))}
                                                </div>
                                            </fieldset>
                                        ))}
                                    </div>
                                ) : (
                                    <div key={k}>
                                        <label htmlFor={`dato-${k}`} className="block text-sm font-semibold text-white">{c.campos[k]}</label>
                                        {c.ayuda[k] && <p id={`ayuda-${k}`} className="mt-1 text-xs text-[#A9B6D6]">{c.ayuda[k]}</p>}
                                        <textarea id={`dato-${k}`} name={k} required minLength={2} maxLength={600} rows={3} aria-describedby={c.ayuda[k] ? `ayuda-${k}` : undefined}
                                            className="mt-2 w-full rounded-xl border border-white/30 bg-white/5 p-3 text-base text-white" />
                                        {/* REQ-10793: casilla expresa del dictamen §E, sin marcar, debajo del campo. */}
                                        {k === campoConCasillaSensible(p!.faltantes) && (
                                            <label className="mt-3 flex items-start gap-3 text-sm text-[#D5DCEE]">
                                                <input type="checkbox" name="consiento_sensibles" value="si" required className="mt-0.5 size-5 shrink-0" />
                                                <span>{c.permisoSensibles}</span>
                                            </label>
                                        )}
                                    </div>
                                ))}
                                <label className="flex items-start gap-3 text-sm text-[#D5DCEE]">
                                    <input type="checkbox" name="consiento" value="si" required className="mt-0.5 size-5 shrink-0" />
                                    <span>{c.permiso} <Link href="/privacidad" className="text-[#008DFF] underline">{c.aviso}</Link></span>
                                </label>
                                <button type="submit" className="min-h-12 w-full rounded-full bg-[#C12909] px-6 py-3 text-sm font-semibold text-white hover:bg-[#a52208]">{c.mandar}</button>
                            </form>
                        </>
                    )}
                    <Link href={volver.href} className="mt-6 inline-block text-sm text-[#008DFF] underline">{volver.texto}</Link>
                </section>
            </main>
        </>
    );
}
