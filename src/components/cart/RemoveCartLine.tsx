'use client';
import { useState } from 'react';

/**
 * REQ-11163 (PR 4) · «Quitar» una pieza de «Tu viaje por día»: DELETE a la ruta del carrito (solo el dueño, por su
 * cookie) y recarga la página para leer el carrito de nuevo desde el servidor. Sin lógica de negocio aquí.
 * REQ-11811: si falla, no recarga: lo dice junto al botón y se puede intentar otra vez. Zona de toque de 44×44 px (UX-01).
 */
export function RemoveCartLine({ refId, date, label, error }: { refId: string; date: string; label: string; error: string }) {
    const [estado, setEstado] = useState<'listo' | 'quitando' | 'fallo'>('listo');
    return (
        <>
            <button
                type="button"
                disabled={estado === 'quitando'}
                data-quitar={`${refId}|${date}`}
                onClick={async () => {
                    setEstado('quitando');
                    const r = await fetch('/api/arma-tu-viaje/carrito', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: refId, date }), credentials: 'same-origin' }).catch(() => null);
                    if (r?.ok) window.location.reload(); else setEstado('fallo');
                }}
                className="min-h-11 min-w-11 text-left text-sm text-sky-300 underline underline-offset-4 hover:text-white disabled:opacity-60"
            >
                {label}
            </button>
            {estado === 'fallo' && <p role="alert" className="text-sm font-semibold text-[#FFB4A3]">{error}</p>}
        </>
    );
}
