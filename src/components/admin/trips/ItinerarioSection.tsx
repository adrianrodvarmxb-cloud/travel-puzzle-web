'use client';
import { useState } from 'react';
import { diasATexto, parseDias, type Borrador } from '@/itinerario/cotizacion/lib/borrador';
import { pedir } from '@/lib/pedir';
import { TextArea } from './fields';
import type { TripFormState, Patch } from './types';

/** REQ-12509: días del viaje, a mano o desde el PDF de la cotización; el equipo revisa antes de guardar. */
export function ItinerarioSection({ v, patch, onImport }: { v: TripFormState; patch: Patch; onImport: () => void }) {
    const [texto, setTexto] = useState(() => diasATexto(v.itinerary));
    const [msg, setMsg] = useState('');
    async function importar(file: File) {
        setMsg('Leyendo el PDF…');
        const body = new FormData();
        body.set('pdf', file);
        const res = await pedir<Borrador & { error?: string }>('/api/admin/viajes/borrador-pdf', { method: 'POST', body });
        if (!res.ok) return setMsg(res.data.error ?? 'No se pudo leer el PDF');
        const { itinerary = [], includes = [], excludes = [] } = res.data;
        if (!itinerary.length) return setMsg('No encontré días («Día 1», «Día 2»…). Escríbelos aquí.');
        setTexto(diasATexto(itinerary));
        patch({ itinerary, includes, excludes, durationDays: itinerary.length });
        onImport();
        setMsg(`${itinerary.length} días leídos. Revísalos antes de guardar.`);
    }
    return (
        <fieldset className="rounded-2xl border border-white/10 bg-[#121D45] p-5">
            <legend className="px-2 text-sm font-bold text-white">Itinerario por día</legend>
            <label className="block text-xs text-[#9AAEE0]">
                Importar cotización en PDF
                <input type="file" accept="application/pdf" className="mt-1 block min-h-11" onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = ''; }} />
            </label>
            <p role="status" className="my-2 text-xs text-[#7CE3A1]">{msg}</p>
            <TextArea aria-label="Itinerario por día" rows={12} value={texto} placeholder={'Día 1: Llegada\nTraslado al hotel.'} onChange={(e) => { setTexto(e.target.value); patch({ itinerary: parseDias(e.target.value) }); }} />
        </fieldset>
    );
}
