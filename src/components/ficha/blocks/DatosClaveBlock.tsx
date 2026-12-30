import type { ReactNode } from 'react';
import type { KeyFactId, KeyFactRow } from '@/ficha/lib/key-facts';

/** REQ-11065 (pedido de ficha M1): un ícono de línea por dato, del mismo trazo; decorativo (el texto lleva la etiqueta). */
const ICON: Record<KeyFactId, ReactNode> = {
    duracion: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    horarios: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
    idiomas: <><path d="M4 6h16v10H9l-5 4z" /></>,
    cancelacion: <><path d="M5 12l4 4 10-10" /></>,
    minimo: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M21 20c0-2-1.5-4-4-4.7" /></>,
    maximo: <><circle cx="12" cy="8" r="3" /><path d="M6 20c0-3 3-5 6-5s6 2 6 5M4 14a3 3 0 0 1 1-5M20 14a3 3 0 0 0-1-5" /></>,
    grupo: <><circle cx="12" cy="8" r="3" /><path d="M6 20c0-3 3-5 6-5s6 2 6 5" /></>,
    temporada: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
    dificultad: <><path d="M3 20l6-10 4 6 3-4 5 8z" /></>,
    permitida: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>, // REQ-11775
    edades: <><circle cx="12" cy="7" r="3" /><path d="M7 21v-5a5 5 0 0 1 10 0v5" /></>,
};

/**
 * REQ-10815 · Bloque 5 «Datos clave» de la ficha única. Solo pinta las filas con dato (ISP); sin filas no pinta nada
 * (nunca casillas vacías ni «N/D»). Sin hooks: sirve en servidor (DIP).
 * REQ-11065 (pedido de ficha M1 y C2): una sola fila con íconos que se acomoda al ancho (ya no casillas en rejilla, donde
 * la edad de niño quedaba suelta en celular).
 */
export function DatosClaveBlock({ rows }: { rows: KeyFactRow[] }) {
    if (rows.length === 0) return null;
    return (
        <dl data-bloque="datos-clave" data-fila="datos-clave" className="mb-8 flex flex-wrap gap-x-6 gap-y-3 border-y border-white/10 py-4">
            {rows.map((r) => (
                // REQ-10641: dentro de <dl> cada grupo es un <div> con solo <dt> y <dd> (WCAG 1.3.1); el ícono va dentro
                // del <dt> en posición absoluta, así se ve igual que antes (20 px + 8 px de separación = pl-7).
                <div key={r.id} data-dato={r.id} className="relative min-w-0 pl-7">
                    <dt className="font-data text-[11px] uppercase tracking-[0.15em] text-[#A9B6D6]">
                        <svg data-icono={r.id} aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="absolute left-0 top-0.5 text-[#7CC4FF]">
                            {ICON[r.id]}
                        </svg>
                        {r.label}
                    </dt>
                    <dd className="text-sm font-semibold text-white">{r.value}</dd>
                </div>
            ))}
        </dl>
    );
}
