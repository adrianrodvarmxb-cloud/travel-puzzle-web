import { VerifyLogin } from '@/components/account/VerifyLogin';
import { primaryBtn } from '@/components/account/styles';
import { safeReturnTo } from '@/accounts/lib/booking-identity';
import { peekLoginLink } from '@/accounts/login';
import { loginDeps } from '@/accounts/deps';

import { signInCopy } from '@/accounts/lib/sign-in-copy';
import { getRouteLanguage } from '@/i18n/server';
import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';

/** REQ-1591: confirma la entrada con el enlace del correo. */
export default async function VerifyLoginPage({ searchParams }: { searchParams: Promise<{ email?: string; exp?: string; sig?: string; volver?: string }> }) {
    const q = await searchParams;
    // REQ-12267: el correo de la URL solo se muestra si la firma es nuestra.
    const ok = !!(q.email && q.exp && q.sig) && (await loginDeps().then((d) => peekLoginLink({ email: q.email!, exp: Number(q.exp), sig: q.sig! }, d)).catch(() => false));
    const c = signInCopy(await getRouteLanguage()); // REQ-11930
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                <div className="mx-auto max-w-sm">
                    <p className="font-data mb-2.5 text-xs uppercase tracking-[0.3em] text-[#008DFF]">{c.kicker}</p>
                    <h1 className="font-display text-3xl font-bold text-white">{c.enter}</h1>
                    {ok ? <VerifyLogin email={q.email!} exp={q.exp!} sig={q.sig!} returnTo={safeReturnTo(q.volver)} c={c} /> : (
                        <div className="mt-6 space-y-4">
                            <p className="text-sm text-[#D5DCEE]">{c.incomplete}</p>
                            {/* REQ-12267: zona de toque de 44 px o más (UX-01). */}
                            <a href="/mi-cuenta/entrar" className={`${primaryBtn} block min-h-11 text-center`}>{c.askNew}</a>
                        </div>
                    )}
                </div>
                </section>
            </main>
        </>
    );
}
