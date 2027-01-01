'use client';
import { cabecerasTurnstile } from '@/ops/lib/turnstile-client';
import { CTA } from './cta';
import { useState } from 'react';
import type { PiezaAutorizable } from '@/cart/autorizar';
import type { CartLang } from '@/cart/lib/copy';
import { pagoCopy, pagoCopyNuevo, type CodigoError } from '@/cart/lib/pago-copy';
import { LO_QUIERO } from '@/ficha/lib/lo-quiero';
import { CobroEnPesos } from '@/components/precio/MonedaVisitante';
import { inputCls } from '@/components/account/styles';
import { SEGUNDO_PAGO } from './ViajeAutorizado';

/**
 * REQ-11701 (dictamen 21-12-2026, condición 1), REQ-12398: «Lo quiero» abre en la misma tarjeta los datos y la autorización de
 * esa pieza; quién opera, fecha, monto y política ya están a la vista arriba. Lleva a Stripe, que solo verifica la tarjeta.
 * `children`: «Editar» y «Quitar», que van entre el botón y el formulario.
 */
export function AutorizarViaje({ pieza, titulo, precio, lang, email, children }: { pieza: Pick<PiezaAutorizable, 'itemId' | 'huella'>; titulo: string; precio: string; lang: CartLang; email?: string | null; children?: React.ReactNode }) {
    const c = pagoCopy(lang);
    const [abierto, setAbierto] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<CodigoError | null>(null);

    async function autorizar(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const res = await fetch('/api/arma-tu-viaje/autorizar', {
            method: 'POST', headers: { 'content-type': 'application/json', ...(await cabecerasTurnstile()) }, credentials: 'same-origin',
            body: JSON.stringify({ nombre: f.get('nombre'), apellidos: f.get('apellidos'), email: f.get('email'), idioma: lang, itemId: pieza.itemId, huella: pieza.huella }),
        }).catch(() => null);
        const b = (await res?.json().catch(() => null)) as { url?: string; folio?: string; codigo?: string } | null | undefined;
        if (res?.ok && b?.url) {
            if (b.folio) sessionStorage.setItem(SEGUNDO_PAGO, b.folio); // REQ-11738: si solo falta lo del operador, al volver se abre su pago
            return window.location.assign(b.url);
        }
        setBusy(false);
        setError(b?.codigo && b.codigo in c.errores ? (b.codigo as CodigoError) : 'error');
    }

    return (
        <>
            {!abierto && <button type="button" data-lo-quiero aria-label={`${LO_QUIERO[lang]}: ${titulo}`} onClick={() => setAbierto(true)} className={`${CTA} col-span-full mt-2 sm:mt-0 sm:col-span-1 sm:col-start-3 sm:row-start-2 sm:self-start sm:justify-self-end`}>{LO_QUIERO[lang]}</button>}
            {children}
            {abierto && (
                <form data-autorizar-viaje onSubmit={autorizar} className="col-span-full mt-2 grid gap-4 border-t border-white/20 pt-5 sm:grid-cols-2">
                    <Campo id="nombre" label={c.nombre} autoComplete="given-name" autoFocus />
                    <Campo id="apellidos" label={c.apellidos} autoComplete="family-name" />
                    <div className="sm:col-span-2"><Campo id="email" label={c.correo} type="email" autoComplete="email" defaultValue={email ?? ''} /></div>
                    <p className="text-[15px] leading-relaxed text-slate-200 sm:col-span-2">{pagoCopyNuevo(lang).autorizaUno}{c.rige && ` ${c.rige}`}</p>
                    <button type="submit" disabled={busy} className={`${CTA} sm:col-span-2 sm:justify-self-start`}>{busy ? c.enviando : c.boton}</button>
                    {error && <p role="alert" className="text-sm text-[#FFB4A6] sm:col-span-2">{c.errores[error]}</p>}
                    <p className="text-[13px] leading-normal text-slate-300 sm:col-span-2"><CobroEnPesos text={precio} lang={lang} className="block" />{c.enPesos /* REQ-11619 */}</p>
                </form>
            )}
        </>
    );
}

function Campo({ id, label, ...p }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <label htmlFor={`pago-${id}`} className="block text-sm text-slate-200">
            {label}
            <input {...p} id={`pago-${id}`} name={id} required maxLength={id === 'email' ? 200 : 80} className={`${inputCls} mt-1 min-h-12 border-[#7C89B2] text-base`} />
        </label>
    );
}
