'use client';
// REQ-11207 → REQ-11212 / REQ-11213 (PO, 11-12-2026 00:05 CDMX: «no se devuelve dinero de reembolso hasta que el proveedor lo
// devuelva, y solo lo que devuelva»): en el gestor, el PO anota qué pasa con el dinero del lado del proveedor (ya le pagó,
// pidió la devolución, el proveedor devolvió $X o nada) y solo entonces reembolsa al cliente, por ese monto y con «Sí, reembolsar».
// REQ-11404 (PO, 13-12-2026, opción A): casilla «Cancelación en plazo sin cargo → reembolso total»: con ella, el tope es el total
// cobrado en MXN aunque el proveedor devolviera un poco menos. Viene marcada solo si la reserva por API quedó cancelada con el
// operador (solo se cancela en plazo); el PO la confirma o la quita. El reembolso lo sigue disparando el PO.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const smallBtn = 'rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50';
type Liq = { estado: string; devueltoCentavos: number | null; reembolsadoCentavos: number } | null;
type Plan = { ok: boolean; centavos?: number; motivo?: string };
type Vista = { etapa: string; liquidacion: Liq; cobradoCentavos: number; reembolso: Plan; reembolsoTotal?: Plan; enPlazoSugerido?: boolean };

const ETAPA: Record<string, string> = {
    sin_pago: 'Sin cobro',
    retencion: 'Tarjeta retenida, sin cobrar',
    cobrado: 'Cobrado; aún no le pagas al proveedor',
    pagado_al_proveedor: 'Cobrado y ya pagado al proveedor',
    devolucion_pedida: 'Cancelada: devolución pedida al proveedor',
    devuelto: 'El proveedor devolvió',
    sin_devolucion: 'El proveedor no devuelve nada',
    reembolsado: 'Reembolsado al cliente',
};
const mxn = (c: number) => `$${(c / 100).toFixed(2)} MXN`;

export function RefundControl({ id }: { id: string }) {
    const router = useRouter();
    const [v, setV] = useState<Vista | null>(null);
    const [monto, setMonto] = useState('');
    const [confirmar, setConfirmar] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    const [enPlazo, setEnPlazo] = useState(false); // REQ-11404

    async function cargar() {
        const res = await fetch(`/api/admin/solicitudes/${id}/reembolso`, { cache: 'no-store' });
        const json = (await res.json().catch(() => ({}))) as Vista & { message?: string; error?: string };
        if (!res.ok) { setMsg(json.message ?? json.error ?? 'No se pudo leer.'); return; }
        setV(json);
        setEnPlazo(!!json.enPlazoSugerido); // REQ-11404
    }
    useEffect(() => { void cargar(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

    async function marcar(accion: string, extra: Record<string, unknown> = {}) {
        setBusy(true); setMsg(null);
        const res = await fetch(`/api/admin/solicitudes/${id}/proveedor`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion, ...extra }) });
        const json = (await res.json().catch(() => ({}))) as Vista & { message?: string; error?: string };
        setBusy(false);
        if (!res.ok) { setMsg(json.message ?? json.error ?? 'No se pudo guardar.'); return; }
        setV(json); setMonto('');
    }
    async function reembolsar() {
        setBusy(true); setMsg(null);
        const res = await fetch(`/api/admin/solicitudes/${id}/reembolso`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ totalEnPlazo: enPlazo }) }); // REQ-11404
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; centavos?: number; motivo?: string; message?: string; error?: string };
        setBusy(false); setConfirmar(false);
        setMsg(json.ok ? `Reembolsado ${mxn(json.centavos ?? 0)}. Al cliente le llegó el correo.` : json.motivo ?? json.message ?? json.error ?? 'No se pudo completar.');
        await cargar(); router.refresh();
    }

    if (!v) return msg ? <p className="mt-3 text-xs text-white">{msg}</p> : null;
    const estado = v.liquidacion?.estado ?? 'sin_pagar';
    const r = enPlazo && v.reembolsoTotal ? v.reembolsoTotal : v.reembolso; // REQ-11404
    const devolvio = v.liquidacion?.estado === 'devuelto' && (v.liquidacion.devueltoCentavos ?? 0) > 0;
    return (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-white/15 p-3">
            <p className="text-xs text-white">
                Proveedor: <strong>{ETAPA[v.etapa] ?? v.etapa}</strong>
                {v.liquidacion?.devueltoCentavos ? ` · devolvió ${mxn(v.liquidacion.devueltoCentavos)}` : ''}
                {v.liquidacion?.reembolsadoCentavos ? ` · reembolsado ${mxn(v.liquidacion.reembolsadoCentavos)}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                {estado === 'sin_pagar' && <button type="button" disabled={busy} className={smallBtn} onClick={() => marcar('pagado')}>Ya le pagué al proveedor</button>}
                {estado === 'pagado' && <button type="button" disabled={busy} className={smallBtn} onClick={() => marcar('sin_pagar')}>Aún no le pago</button>}
                {(estado === 'sin_pagar' || estado === 'pagado') && <button type="button" disabled={busy} className={smallBtn} onClick={() => marcar('devolucion_pedida')}>Pedí la devolución</button>}
                {estado !== 'sin_devolucion' && (
                    <>
                        <input inputMode="decimal" placeholder="Devolvió (MXN)" value={monto} onChange={(e) => setMonto(e.target.value)}
                            className="w-32 rounded-full border border-white/25 bg-transparent px-3 py-1 text-xs text-white" aria-label="Monto que devolvió el proveedor, en MXN" />
                        <button type="button" disabled={busy || !(Number(monto) > 0)} className={smallBtn} onClick={() => marcar('devuelto', { montoMXN: Number(monto) })}>Guardar lo que devolvió</button>
                    </>
                )}
                {(estado === 'devolucion_pedida' || estado === 'pagado' || estado === 'sin_pagar') && <button type="button" disabled={busy} className={smallBtn} onClick={() => marcar('sin_devolucion')}>No devuelve nada</button>}
            </div>
            {devolvio && v.reembolsoTotal && (
                <label className="flex items-center gap-2 text-xs text-white">
                    <input type="checkbox" checked={enPlazo} disabled={busy} onChange={(e) => { setEnPlazo(e.target.checked); setConfirmar(false); }} />
                    Cancelación en plazo sin cargo → reembolso total ({mxn(v.cobradoCentavos)}, lo que pagó el cliente)
                </label>
            )}
            {r.ok && !confirmar && <button type="button" disabled={busy} className={smallBtn} onClick={() => setConfirmar(true)}>Reembolsar {mxn(r.centavos ?? 0)} al cliente</button>}
            {r.ok && confirmar && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-white">¿Reembolsar {mxn(r.centavos ?? 0)}, {enPlazo ? 'el total que pagó el cliente (cancelación en plazo sin cargo)' : 'lo que devolvió el proveedor'}?</span>
                    <button type="button" disabled={busy} className={smallBtn} onClick={reembolsar}>Sí, reembolsar</button>
                    <button type="button" disabled={busy} className={smallBtn} onClick={() => setConfirmar(false)}>No</button>
                </div>
            )}
            {!r.ok && r.motivo && <p className="text-xs text-white/70">{r.motivo}</p>}
            {msg && <p className="text-xs text-white">{msg}</p>}
        </div>
    );
}
