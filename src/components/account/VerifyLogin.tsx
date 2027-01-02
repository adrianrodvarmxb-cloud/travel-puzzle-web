'use client';
import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { signInCopy, type SignInCopy } from '@/accounts/lib/sign-in-copy';
import { primaryBtn } from './styles';

/**
 * REQ-1591: el enlace no entra solo al abrirse (los filtros de correo abren enlaces y lo gastarían);
 * el cliente confirma con un botón.
 */
export function VerifyLogin({ email, exp, sig, returnTo = '/mi-cuenta/reservas', c = signInCopy('es') }: { email: string; exp: string; sig: string; returnTo?: string; c?: SignInCopy }) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function enter() {
        setBusy(true);
        const res = await signIn('enlace', { email, exp, sig, redirect: false });
        if (res?.error || !res?.ok) {
            setBusy(false);
            return setFailed(true);
        }
        window.location.href = returnTo; // REQ-11075: ruta ya saneada en el servidor
    }

    if (failed) {
        return (
            <div className="mt-8 space-y-4" role="alert">
                <p className="text-sm text-[#D5DCEE]">{c.expired}</p>
                <a href="/mi-cuenta/entrar" className={`${primaryBtn} block text-center`}>{c.askAnother}</a>
            </div>
        );
    }
    return (
        <div className="mt-8 space-y-3">
            <p className="text-sm text-[#A9B6D6]">{c.willEnter} <strong className="break-all text-white">{email}</strong>.</p>
            {/* REQ-12491 (F85): quien recibe un enlace ajeno lo nota antes de comprar dentro de otra cuenta. */}
            <p className="text-sm text-[#A9B6D6]">{c.notYours}</p>
            <button type="button" onClick={enter} disabled={busy} className={primaryBtn}>{busy ? c.entering : returnTo === '/mi-cuenta/reservas' ? c.toAccount : c.toBooking}</button>
        </div>
    );
}
