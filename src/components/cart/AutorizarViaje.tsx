'use client';
import { useState } from 'react';
import type { ResumenAutorizacion } from '@/cart/autorizar';
import { cartCopy, shortDateIn, type CartLang } from '@/cart/lib/copy';
import { TablaCancelacion } from '@/components/ficha/TablaCancelacion';
import { mxnTexto, pagoCopy, pagoCopyNuevo, type CodigoError } from '@/cart/lib/pago-copy';
import { SEGUNDO_PAGO } from './ViajeAutorizado';
import { inputCls } from '@/components/account/styles';

/**
 * REQ-11701 (dictamen 21-12-2026, condición 1): «Autorizar y pagar mi viaje». La lista de servicios, quién opera, montos en
 * pesos, política y total máximo a la vista, y el botón que autoriza. Lleva a Stripe, que solo verifica la tarjeta.
 */
export function AutorizarViaje({ resumen, lang, email, segundoPago = false }: { resumen: ResumenAutorizacion; lang: CartLang; email?: string | null; segundoPago?: boolean }) {
    const c = pagoCopy(lang);
    // REQ-12423: textos nuevos (singular o «Servicio 1 de 2»); sin ellos, todo como antes.
    const n = resumen.nuevo ? pagoCopyNuevo(lang) : null;
    const varios = resumen.piezas.length;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<CodigoError | null>(null);

    async function autorizar(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const res = await fetch('/api/arma-tu-viaje/autorizar', {
            method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ nombre: f.get('nombre'), apellidos: f.get('apellidos'), email: f.get('email'), idioma: lang, huella: resumen.huella }),
        }).catch(() => null);
        const b = (await res?.json().catch(() => null)) as { url?: string; folio?: string; codigo?: string } | null | undefined;
        if (res?.ok && b?.url) {
            if (segundoPago && b.folio) sessionStorage.setItem(SEGUNDO_PAGO, b.folio); // REQ-11738: al volver autorizado se abre el segundo pago
            return window.location.assign(b.url);
        }
        setBusy(false);
        setError(b?.codigo && b.codigo in c.errores ? (b.codigo as CodigoError) : 'error');
    }

    return (
        <section data-autorizar-viaje aria-labelledby="autorizar-viaje" className="mt-8 rounded-2xl border border-[#008DFF]/40 bg-[#008DFF]/10 p-5 md:p-6">
            <h2 id="autorizar-viaje" className="scroll-mt-24 text-xl font-bold text-white">{segundoPago ? cartCopy(lang).firstPay /* REQ-11738: con dos pagos no dice «Pagas una vez» */ : n ? (varios === 1 ? n.tituloUno : n.tituloVarios) : c.titulo}</h2>
            {n && <p className="mt-1 text-base text-slate-200">{n.hoy}</p>}
            {n ? ( // REQ-12423
                <div className="mt-4 space-y-3">
                    {resumen.piezas.map((p, k) => (
                        <div key={p.itemId} data-pieza-pago={p.itemId} className="rounded-xl border border-white/15 p-4">
                            {varios > 1 && <p className="mb-1 text-xs font-semibold text-slate-300">{n.servicio(k + 1, varios)}</p>}
                            <p className="font-semibold text-white">{p.servicio}</p>
                            <p className="text-sm text-slate-200">{c.opera(p.opera)} · {shortDateIn(p.fecha, lang)}{p.personas ? ` · ${n.personas(p.personas)}` : ''}</p>
                            {varios > 1 && <p className="mt-1 font-semibold text-[#EAF54F]">{mxnTexto(p.montoMxn).replace('.00 ', ' ')}</p>}
                            <div className="mt-3 border-t border-white/15 pt-1">
                                {p.tabla ? <TablaCancelacion v={p.tabla} /> : <ul data-politica className="space-y-0.5 pt-2 text-sm text-slate-200">{p.politica.split('. ').map((r) => <li key={r}>{r}</li>)}</ul>}
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <ul className="mt-4 divide-y divide-white/10">
                    {resumen.piezas.map((p) => (
                        <li key={p.itemId} data-pieza-pago={p.itemId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                            <p className="font-semibold text-white">{p.servicio}</p>
                            <p className="font-semibold text-[#EAF54F]">{mxnTexto(p.montoMxn)}</p>
                            <p className="w-full text-sm text-slate-200">{c.opera(p.opera)} · {shortDateIn(p.fecha, lang)}</p>
                            {/* REQ-11723: cada plazo de cancelación en su renglón */}
                            <ul data-politica className="w-full space-y-0.5 text-sm text-slate-200">{p.politica.split('. ').map((r) => <li key={r}>{r}</li>)}</ul>
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-3 text-lg font-bold text-white">{c.total}: {n ? mxnTexto(resumen.totalMxn).replace('.00 ', ' ') : mxnTexto(resumen.totalMxn)}</p>
            <p className="mt-1 text-sm text-slate-300">{c.enPesos /* REQ-11619 */}</p>
            <p className="mt-3 text-base text-slate-100">{n ? (varios === 1 ? n.autorizaUno : n.autorizaVarios(varios)) : c.autoriza}{c.rige && ` ${c.rige}`}</p>
            {resumen.hayAparte && <p className="mt-3 text-sm text-slate-300">{c.aparte}</p>}
            <form onSubmit={autorizar} className="mt-5 grid gap-4 sm:grid-cols-2">
                <Campo id="nombre" label={c.nombre} autoComplete="given-name" />
                <Campo id="apellidos" label={c.apellidos} autoComplete="family-name" />
                <div className="sm:col-span-2"><Campo id="email" label={c.correo} type="email" autoComplete="email" defaultValue={email ?? ''} /></div>
                <button type="submit" disabled={busy} className="min-h-12 rounded-full bg-[#C12909] px-6 text-base font-bold text-white hover:bg-[#A32207] disabled:opacity-60 sm:col-span-2 sm:justify-self-start">
                    {busy ? c.enviando : c.boton}
                </button>
            </form>
            {error && <p role="alert" className="mt-3 text-sm text-[#FFB4A6]">{c.errores[error]}</p>}
        </section>
    );
}

function Campo({ id, label, ...p }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <label htmlFor={`pago-${id}`} className="block text-sm text-slate-200">
            {label}
            <input {...p} id={`pago-${id}`} name={id} required maxLength={id === 'email' ? 200 : 80} className={`${inputCls} mt-1 min-h-11 text-base`} />
        </label>
    );
}
