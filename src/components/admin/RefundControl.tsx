'use client';
// REQ-11207: el PO aprueba en el gestor la cancelación con reembolso según la política del proveedor (lo que Mila dejó
// como «Reembolso por aprobar»). Primero muestra el % y el monto que calcula el sitio; solo con «Sí, aprobar» se ejecuta.
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const smallBtn = 'rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50';
type Plan = { ok: boolean; code?: string; motivo?: string; reembolsoPct?: number; reembolsar?: { centavos: number }[]; mensaje?: string };

export function RefundControl({ id }: { id: string }) {
    const router = useRouter();
    const [plan, setPlan] = useState<Plan | null>(null);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    async function revisar() {
        setBusy(true); setMsg(null);
        const res = await fetch(`/api/admin/solicitudes/${id}/reembolso`, { cache: 'no-store' });
        const json = (await res.json().catch(() => ({}))) as Plan & { message?: string; error?: string };
        setBusy(false);
        if (!res.ok) { setMsg(json.message ?? json.error ?? 'No se pudo revisar.'); return; }
        setPlan(json);
    }
    async function aprobar() {
        setBusy(true); setMsg(null);
        const res = await fetch(`/api/admin/solicitudes/${id}/reembolso`, { method: 'POST' });
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; mensaje?: string; motivo?: string; message?: string; error?: string };
        setBusy(false); setPlan(null);
        setMsg(json.ok ? 'Cancelada y reembolsada. Al cliente le llegó el correo.' : json.motivo ?? json.message ?? json.error ?? 'No se pudo completar.');
        router.refresh();
    }
    const total = plan?.reembolsar?.reduce((a, r) => a + r.centavos, 0) ?? 0;
    return (
        <div className="mt-3 flex flex-wrap items-center gap-2">
            {!plan && <button type="button" disabled={busy} className={smallBtn} onClick={revisar}>Revisar cancelación con reembolso</button>}
            {plan && plan.ok && (
                <>
                    <span className="text-xs text-white">{total ? `¿Cancelar y reembolsar el ${plan.reembolsoPct} % ($${(total / 100).toFixed(2)} MXN) según la política del proveedor?` : '¿Cancelar? Según la política, sin reembolso.'}</span>
                    <button type="button" disabled={busy} className={smallBtn} onClick={aprobar}>Sí, aprobar</button>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => setPlan(null)}>Cancelar</button>
                </>
            )}
            {plan && !plan.ok && <p className="w-full text-xs text-white">{plan.motivo ?? plan.code}</p>}
            {msg && <p className="w-full text-xs text-white">{msg}</p>}
        </div>
    );
}
