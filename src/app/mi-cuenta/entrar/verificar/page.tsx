import { VerifyLogin } from '@/components/account/VerifyLogin';
import { safeReturnTo } from '@/accounts/lib/booking-identity';
import { peekLoginLink } from '@/accounts/login';
import { loginDeps } from '@/accounts/deps';

import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';

/** REQ-1591: confirma la entrada con el enlace del correo. */
export default async function VerifyLoginPage({ searchParams }: { searchParams: Promise<{ email?: string; exp?: string; sig?: string; volver?: string }> }) {
    const q = await searchParams;
    // REQ-12267: el correo de la URL solo se muestra si la firma es nuestra.
    const ok = !!(q.email && q.exp && q.sig) && (await loginDeps().then((d) => peekLoginLink({ email: q.email!, exp: Number(q.exp), sig: q.sig! }, d)).catch(() => false));
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                <div className="mx-auto max-w-sm">
                    <p className="font-data mb-2.5 text-xs uppercase tracking-[0.3em] text-[#008DFF]">TRAVEL PUZZLE · MI CUENTA</p>
                    <h1 className="font-display text-3xl font-bold text-white">Entrar</h1>
                    {ok ? <VerifyLogin email={q.email!} exp={q.exp!} sig={q.sig!} returnTo={safeReturnTo(q.volver)} /> : (
                        <p className="mt-6 text-sm text-[#D5DCEE]">El enlace está incompleto o ya venció. <a href="/mi-cuenta/entrar" className="underline">Pide uno nuevo</a>.</p>
                    )}
                </div>
                </section>
            </main>
        </>
    );
}
