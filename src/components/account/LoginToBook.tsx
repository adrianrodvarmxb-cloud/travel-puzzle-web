'use client';
import type { ReactNode } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { loginToBookCopy } from '@/accounts/lib/login-to-book-copy';
import { loginUrlFor } from '@/accounts/lib/booking-identity';
import { primaryBtn, ghostBtn } from './styles';
import { useGoogleSignIn } from './useGoogleSignIn';

/** REQ-11075: misma regla que el servidor (`BOOKING_LOGIN_REQUIRED`), horneada en el build. */
export const BOOKING_LOGIN_REQUIRED_CLIENT = process.env.NEXT_PUBLIC_BOOKING_LOGIN_REQUIRED === 'true';

/** REQ-11075: correo verificado de la sesión, para llenar y bloquear el campo de correo del formulario. */
export function useSessionEmail(): string | null {
    // La bandera es constante del build: el orden de los hooks no cambia entre renders.
    if (!BOOKING_LOGIN_REQUIRED_CLIENT) return null;
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useSession().data?.user?.email ?? null;
}

/**
 * REQ-11075 (decisión 14 del PO): para reservar o pagar en línea hay que entrar (Google o enlace al correo).
 * Sin sesión muestra «Entra para reservar» en lugar de `children`; al entrar se regresa a la misma página.
 * La ruta de regreso se lee al tocar el botón (no al pintar: render determinista, INC-001).
 */
// REQ-11075
export function LoginToBook({ lang, tone = 'dark', children }: { lang: string; tone?: 'dark' | 'light'; children: ReactNode }) {
    if (!BOOKING_LOGIN_REQUIRED_CLIENT) return <>{children}</>;
    return <Gate lang={lang} tone={tone}>{children}</Gate>;
}

function Gate({ lang, tone, children }: { lang: string; tone: 'dark' | 'light'; children: ReactNode }) {
    const { status } = useSession();
    const google = useGoogleSignIn();
    if (status === 'authenticated') return <>{children}</>;
    if (status === 'loading') return <div aria-busy="true" className="h-40 animate-pulse rounded-2xl bg-white/5" />;
    const c = loginToBookCopy(lang);
    const here = () => `${window.location.pathname}${window.location.search}`;
    const t = tone === 'light'
        ? { box: 'mx-6 space-y-3 rounded-2xl border border-[#0A1330]/10 bg-white p-5', h: 'text-[21px] font-bold tracking-tight text-[#0A1330]', p: 'text-sm text-gray-600', ghost: 'w-full rounded-full border border-[#0A1330]/20 px-5 py-3 text-sm font-semibold text-[#0A1330]', note: 'text-xs text-gray-500' }
        : { box: 'space-y-3 rounded-2xl border border-white/10 bg-[#121D45] p-5', h: 'font-display text-xl font-semibold text-white', p: 'text-sm text-[#A9B6D6]', ghost: ghostBtn, note: 'text-xs text-[#7F8FBF]' };
    return (
        <section aria-labelledby="entrar-para-reservar" className={t.box}>
            <h2 id="entrar-para-reservar" className={t.h}>{c.title}</h2>
            <p className={t.p}>{c.body}</p>
            {google && <button type="button" onClick={() => signIn('google', { callbackUrl: here() })} className={primaryBtn}>{c.google}</button>}
            <button type="button" onClick={() => { window.location.href = loginUrlFor(here()); }} className={google ? t.ghost : primaryBtn}>{c.email}</button>
            <p className={t.note}>{c.note}</p>
        </section>
    );
}
