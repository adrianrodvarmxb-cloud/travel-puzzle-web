'use client';

import { useState } from 'react';
import { VOY_COPY, type Aviso } from '@/booking/lib/voy';
import type { ReservaLang } from '@/booking/lib/reserva-extras';

/** REQ-12447: «¿Vas a ir?». No se manda nada al abrir el enlace, solo al tocar. */
export function Voy({ token, lang, wa }: { token: string; lang: ReservaLang; wa: string | null }) {
    const t = VOY_COPY[lang];
    const [state, setState] = useState<Aviso | 'error' | null>(null);
    const [busy, setBusy] = useState(false);

    async function send(aviso: Aviso) {
        setBusy(true);
        const res = await fetch(`/api/reserva/${encodeURIComponent(token)}/voy`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aviso }) }).catch(() => null);
        setBusy(false);
        setState(res?.ok ? aviso : 'error');
    }

    const secondary = 'rounded-xl border border-[#E6EBF5] bg-white px-4 py-3.5 font-semibold disabled:opacity-60';
    return (
        <section id="voy" className="px-6 pt-6 text-[#0A1330]">
            <div className="space-y-3 rounded-xl border border-[#E6EBF5] bg-[#F4F7FD] p-4">
                <h2 className="text-lg font-bold">{t.pregunta}</h2>
                <div className="flex flex-col gap-2">
                    <button onClick={() => send('si')} disabled={busy} className="rounded-xl bg-[#C12909] px-4 py-3.5 font-bold text-white disabled:opacity-60">{t.si}</button>
                    <button onClick={() => send('tarde')} disabled={busy} className={secondary}>{t.tarde}</button>
                    <button onClick={() => send('no_encuentro')} disabled={busy} className={secondary}>{t.noEncuentro}</button>
                </div>
                {state && <p role={state === 'error' ? 'alert' : 'status'} className="font-semibold">{state === 'error' ? t.error : state === 'si' ? t.graciasSi : t.avisado}</p>}
                {state && state !== 'si' && wa && <a href={wa} className="block text-center font-semibold underline">{t.wa}</a>}
            </div>
        </section>
    );
}
