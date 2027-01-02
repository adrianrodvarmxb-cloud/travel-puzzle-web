'use client';
import { useState } from 'react';
import { pedir } from '@/lib/pedir';
import { inputCls } from './trips/fields';

/** REQ-12533: registrar la fecha que el proveedor avisó por correo; manda el aviso al viajero. */
export function CambioFechaControl({ id }: { id: string }) {
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    async function avisar(form: HTMLFormElement) {
        const fecha = String(new FormData(form).get('fecha') ?? '');
        if (!confirm(`Se le escribirá al viajero que su nueva fecha es ${fecha}. ¿Continuar?`)) return;
        setBusy(true);
        const res = await pedir<{ error?: string; resultado?: string }>(`/api/admin/solicitudes/${id}/cambio-fecha`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fecha }) });
        setMsg(!res.ok ? res.data.error ?? 'No se pudo enviar' : res.data.resultado === 'avisado' ? 'Viajero avisado' : 'Sin cambio que avisar');
        setBusy(false);
    }
    return (
        <form className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#9AAEE0]" onSubmit={(e) => { e.preventDefault(); avisar(e.currentTarget); }}>
            <label htmlFor={`cf-${id}`}>El proveedor cambió la fecha:</label>
            <input id={`cf-${id}`} name="fecha" type="date" required className={`${inputCls} w-auto`} />
            <button type="submit" disabled={busy} className="rounded-full border border-white/20 px-3 py-1 font-semibold text-white">Avisar al viajero</button>
            <span role="status">{msg}</span>
        </form>
    );
}
