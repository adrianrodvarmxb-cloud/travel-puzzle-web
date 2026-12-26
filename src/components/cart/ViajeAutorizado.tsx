'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ViajeVista } from '@/cart/gestionar-viaje';
import { shortDateIn, type CartLang } from '@/cart/lib/copy';
import { mxnTexto, pagoCopy } from '@/cart/lib/pago-copy';

/** Marca de esta pestaña: folio del viaje que se está autorizando y que tiene un segundo pago. */
export const SEGUNDO_PAGO = 'tp-segundo-pago';

const btn = 'min-h-11 rounded-full border border-white/25 px-4 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-60';

/**
 * REQ-11701 (dictamen 21-12-2026, condición 7): «Tu viaje autorizado», con el estado de cada servicio, «Quitar servicio» y
 * «Quitar tarjeta». Se confirma en la página (sin diálogos del navegador). `t` es la firma del enlace: sirve sin cuenta.
 */
export function ViajeAutorizado({ viaje, t, lang, siguiente = null, enCarrito = false }: { viaje: ViajeVista; t: string; lang: CartLang; /** REQ-11738: el pago que sigue, con el operador. */ siguiente?: string | null; /** REQ-12398: recién autorizado y ya a la vista en su tarjeta del carrito; aquí solo se espera a Stripe. */ enCarrito?: boolean }) {
    const c = pagoCopy(lang);
    const router = useRouter();
    const [porQuitar, setPorQuitar] = useState<string | null>(null); // itemId, o 'tarjeta'
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);
    const verificando = viaje.estado === 'verificando';

    // Al volver de Stripe, el aviso puede tardar unos segundos: se vuelve a leer 5 veces y luego queda el botón «Actualizar».
    useEffect(() => {
        if (!verificando) return;
        let n = 0;
        const id = setInterval(() => { if (++n > 5) clearInterval(id); else router.refresh(); }, 3000);
        return () => clearInterval(id);
    }, [verificando, router]);

    // REQ-11738 (PO, 22-12-2026: «Total y pagos seguidos»): solo al volver de autorizar, no al abrir el enlace otro día.
    useEffect(() => {
        if (viaje.estado !== 'autorizado' || !siguiente || sessionStorage.getItem(SEGUNDO_PAGO) !== viaje.folio) return;
        sessionStorage.removeItem(SEGUNDO_PAGO);
        window.location.assign(siguiente);
    }, [viaje.estado, viaje.folio, siguiente]);

    async function quitar(que: string) {
        setBusy(true);
        setError(false);
        const res = await fetch('/api/arma-tu-viaje/autorizado', {
            method: 'DELETE', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ folio: viaje.folio, t, ...(que === 'tarjeta' ? {} : { itemId: que }) }),
        }).catch(() => null);
        setBusy(false);
        setPorQuitar(null);
        setError(!res?.ok);
        router.refresh();
    }

    const confirmar = (que: string, pregunta: string) => (
        <div role="group" aria-label={pregunta} className="flex w-full flex-wrap items-center gap-2">
            <p className="w-full text-sm text-white">{pregunta}</p>
            <button type="button" disabled={busy} onClick={() => quitar(que)} className={`${btn} border-transparent bg-[#C62A21] hover:bg-[#A8231B]`}>{c.siQuitar}</button>
            <button type="button" disabled={busy} onClick={() => setPorQuitar(null)} className={btn}>{c.no}</button>
        </div>
    );

    if (enCarrito) return <p role="status" className={verificando ? 'mt-6 text-base text-slate-100' : 'sr-only'}>{c.viaje[viaje.estado]}</p>;
    return (
        <section id={`viaje-${viaje.folio}`} data-viaje-autorizado={viaje.folio} className="mt-8 scroll-mt-24 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-5 md:p-6">
            <h2 className="text-xl font-bold text-white">{c.tuViaje}</h2>
            <p className="mt-1 text-sm text-slate-300">{c.folio} {viaje.folio}{viaje.ultimos4 && viaje.estado === 'autorizado' ? ` · ${c.tarjeta(viaje.ultimos4)}` : ''}</p>
            <p role="status" className="mt-3 text-base text-slate-100">{c.viaje[viaje.estado]}</p>
            <ul className="mt-3 divide-y divide-white/10">
                {viaje.piezas.map((p) => (
                    <li key={p.itemId} data-pieza-autorizada={p.itemId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                        <div className="min-w-0 flex-1 basis-56">
                            <p className="font-semibold text-white">{p.servicio}</p>
                            <p className="text-sm text-slate-200">{c.opera(p.opera)} · {shortDateIn(p.fecha, lang)} · {mxnTexto(p.montoMxn)} · {p.politica}</p>
                            {!verificando && <p className="text-sm font-semibold text-emerald-200">{c.pieza[p.estado]}</p>}
                            {p.datosHref && <a href={p.datosHref} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-white underline">{c.datos}</a>}
                        </div>
                        {p.quitable && porQuitar !== p.itemId && <button type="button" aria-label={`${c.quitarServicio}: ${p.servicio}`} onClick={() => setPorQuitar(p.itemId)} className={btn}>{c.quitarServicio}</button>}
                        {porQuitar === p.itemId && confirmar(p.itemId, c.seguroServicio)}
                    </li>
                ))}
            </ul>
            {(verificando || viaje.estado === 'autorizado') && <p className="mt-2 font-bold text-white">{c.total}: {mxnTexto(viaje.totalMxn)}</p>}
            <div className="mt-4">
                {verificando && <button type="button" onClick={() => router.refresh()} className={btn}>{c.actualizar}</button>}
                {viaje.estado === 'autorizado' && (porQuitar === 'tarjeta' ? confirmar('tarjeta', c.seguroTarjeta) : <button type="button" onClick={() => setPorQuitar('tarjeta')} className={btn}>{c.quitarTarjeta}</button>)}
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-[#FFB4A6]">{c.errorQuitar}</p>}
        </section>
    );
}
