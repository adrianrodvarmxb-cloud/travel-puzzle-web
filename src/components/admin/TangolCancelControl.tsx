'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { smallBtn } from './trips/fields';

/** REQ-11343: cancelar en Tangol una reserva confirmada desde el gestor, con confirmación. No reembolsa. */
export function TangolCancelControl({ id, numero }: { id: string; numero: string }) {
    const router = useRouter();
    const [ask, setAsk] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    async function run() {
        setBusy(true);
        setMsg(null);
        const res = await fetch(`/api/admin/solicitudes/${id}/tangol-cancelar`, { method: 'POST' });
        const json = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        setBusy(false);
        setAsk(false);
        setMsg(json.message ?? json.error ?? (res.ok ? 'Listo.' : 'No se pudo cancelar.'));
        router.refresh();
    }
    return (
        <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="tangol-cancelar">
            {!ask ? (
                <button type="button" disabled={busy} className={smallBtn} onClick={() => setAsk(true)}>Cancelar en Tangol</button>
            ) : (
                <>
                    <span className="text-xs text-white">¿Cancelar en Tangol la reserva Nº {numero}? Se le avisa al cliente; el reembolso va aparte.</span>
                    <button type="button" disabled={busy} className={smallBtn} onClick={run}>Sí, cancelar</button>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => setAsk(false)}>No</button>
                </>
            )}
            {msg && <p className="w-full text-xs text-white">{msg}</p>}
        </div>
    );
}
