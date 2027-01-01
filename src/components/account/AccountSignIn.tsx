'use client';
import { cabecerasTurnstile } from '@/ops/lib/turnstile-client';
import { useState } from 'react';
import { errorDeFormulario } from '@/lib/pedir';
import { signIn } from 'next-auth/react';
import { signInCopy, type SignInCopy } from '@/accounts/lib/sign-in-copy';
import { inputCls, primaryBtn, ghostBtn } from './styles';

/** REQ-1599: entrar sin contraseña (enlace al correo) o con Google. */
export function AccountSignIn({ returnTo = '/mi-cuenta/reservas', c = signInCopy('es') }: { returnTo?: string; c?: SignInCopy }) {
    const [busy, setBusy] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
        const res = await fetch('/api/cuenta/enlace', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await cabecerasTurnstile()) }, body: JSON.stringify({ email, volver: returnTo }) }).catch(() => null);
        setBusy(false);
        if (!res?.ok) return setError(errorDeFormulario(res?.status ?? 0, c.badEmail, c.tooMany, c.failed)); // REQ-11930, REQ-11991
        setSentTo(email);
    }

    if (sentTo) {
        return (
            <div className="mt-8 space-y-4" role="status">
                <p className="text-base text-white">{c.check} <strong>{sentTo}</strong>.</p>
                <p className="text-sm text-[#A9B6D6]">{c.sent}</p>
                <button type="button" onClick={() => setSentTo(null)} className="text-sm text-[#9AAEE0] underline">{c.otherEmail}</button>
            </div>
        );
    }

    return (
        <div className="mt-8 space-y-6">
            <form onSubmit={onSubmit} className="space-y-3">
                <label htmlFor="cuenta-email" className="block text-sm text-[#A9B6D6]">{c.emailLabel}</label>
                <input id="cuenta-email" name="email" type="email" required autoComplete="email" placeholder={c.placeholder} className={inputCls} />
                <button type="submit" disabled={busy} className={primaryBtn}>{busy ? c.sending : c.send}</button>
                {error && <p className="text-sm text-[#FF8A73]">{error}</p>}
            </form>
            <div className="border-t border-white/10 pt-6">
                <button type="button" onClick={() => signIn('google', { callbackUrl: returnTo })} className={ghostBtn}>{c.google}</button>
            </div>
            {/* REQ-11200: antes «Al entrar aceptas el aviso de privacidad». */}
            <p className="text-xs text-[#7F8FBF]">{c.legalA} <a href="/terminos" className="underline">{c.terms}</a> {c.and} <a href="/privacidad" className="underline">{c.privacy}</a>.</p>
        </div>
    );
}
