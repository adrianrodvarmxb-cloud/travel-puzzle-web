'use client';
import { useState } from 'react';

/**
 * REQ-11163 (PR 4) · «Quitar» una pieza de «Tu viaje por día»: DELETE a la ruta del carrito (solo el dueño, por su
 * cookie) y recarga la página para leer el carrito de nuevo desde el servidor. Sin lógica de negocio aquí.
 */
export function RemoveCartLine({ refId, date, label }: { refId: string; date: string; label: string }) {
    const [busy, setBusy] = useState(false);
    return (
        <button
            type="button"
            disabled={busy}
            data-quitar={`${refId}|${date}`}
            onClick={async () => {
                setBusy(true);
                await fetch('/api/arma-tu-viaje/carrito', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: refId, date }), credentials: 'same-origin' }).catch(() => null);
                window.location.reload();
            }}
            className="min-h-11 text-sm text-sky-300 underline underline-offset-4 hover:text-white disabled:opacity-60"
        >
            {label}
        </button>
    );
}
