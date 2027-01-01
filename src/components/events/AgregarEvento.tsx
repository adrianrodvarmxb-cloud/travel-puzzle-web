'use client';

import { useState } from 'react';
import { addFormCopy, addResultMessage } from '@/cart/lib/add-form';

/**
 * REQ-11738 · «Agregar a mi viaje» en la página de reserva de un horario (de pago o free tour, REQ-12539): manda el horario y las personas; el precio
 * lo lee el servidor en vivo. Va fuera de «Entra para reservar»: agregar no pide sesión, pagar sí.
 */
export function AgregarEvento({ eventId, tourId, adults }: { eventId: string; tourId: string; adults: number }) {
    const c = addFormCopy('es'); // el formulario está en español
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    async function agregar() {
        setBusy(true);
        setMsg(null);
        const res = await fetch('/api/arma-tu-viaje/carrito', {
            method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ source: 'evento', evento: Number(eventId), tour: tourId, adults, lang: 'es' }),
        }).catch(() => null);
        const body = await res?.json().catch(() => null);
        setMsg(addResultMessage(res?.status ?? 0, body, 'es'));
        setBusy(false);
    }

    return (
        <div data-agregar-evento className="px-6 pt-4">
            <button type="button" disabled={busy} onClick={agregar} className="block w-full rounded-xl border border-[#0A1330] px-5 py-3 text-center text-base font-semibold text-[#0A1330] hover:bg-[#F4F7FD] disabled:opacity-60">
                {busy ? c.sending : 'Agregar a mi viaje'}
            </button>
            {msg && <p role="status" className={`mt-2 text-center text-sm ${msg.ok ? 'text-[#1F7A43]' : 'text-[#C12909]'}`}>{msg.text}{msg.ok && <> <a href={c.href} className="font-semibold underline">{c.view}</a></>}</p>}
        </div>
    );
}
