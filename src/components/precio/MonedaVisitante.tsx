'use client';
import { useEffect, useState } from 'react';
import { useOptionalLanguage } from '@/lib/language-context';
import { cobroEnPesos, lineaProveedor, textoEnMonedaVisitante, type MonedaVisitante } from '@/fx/lib/moneda-visitante';

/**
 * REQ-11458 · Paso 2 (PO, 17-12-2026): el servidor pinta pesos finales + la moneda del proveedor, igual para todos (el
 * HTML va en caché). En el navegador se pide una sola vez por página la moneda del visitante y los «MXN $…» pasan a su
 * moneda (ya con el 3 %, porque salen de los pesos finales). El primer pintado es idéntico al del servidor (sin errores
 * de hidratación, INC-001); si la ruta falla, está apagada o el visitante es de México, se queda el texto del servidor.
 */
let pedido: Promise<MonedaVisitante | null> | null = null;

function cargarMoneda(): Promise<MonedaVisitante | null> {
    if (!pedido) {
        pedido = fetch('/api/precio-local?solo=moneda', { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : null))
            .then((j: { moneda?: MonedaVisitante | null } | null) => {
                const m = j?.moneda;
                return m && typeof m.code === 'string' && Number.isFinite(m.perMxn) && m.perMxn > 0 ? m : null;
            })
            .catch(() => null);
    }
    return pedido;
}

// REQ-11458
export function useMonedaVisitante(): MonedaVisitante | null {
    const [m, setM] = useState<MonedaVisitante | null>(null);
    useEffect(() => {
        let vivo = true;
        cargarMoneda().then((x) => { if (vivo) setM(x); });
        return () => { vivo = false; };
    }, []);
    return m;
}

/** Monto grande («Desde MXN $1,849» → «Desde EUR €91»). */
// REQ-11458
export function MontoVisitante({ text, corto = false }: { text: string; /** REQ-12398: «$16,575», sin el código (el total sí lo lleva). */ corto?: boolean }) {
    const t = textoEnMonedaVisitante(text, useMonedaVisitante());
    return <>{corto ? t.replace(/^[A-Z]{3} (?=\D)/, '') : t}</>;
}

/** Línea chica: la moneda del proveedor se queda (o los pesos del cargo si es la misma del visitante); «aprox. MXN» se convierte. */
// REQ-11458, REQ-11880: el idioma sale de la visita; pasarlo desde cada tarjeta se olvidó y la nota salía en español.
export function LineaVisitante({ text, main }: { text: string; main: string }) {
    const m = useMonedaVisitante();
    const visita = useOptionalLanguage()?.language;
    // REQ-11906: sin proveedor de idioma, el de <html>; `m` solo existe ya en el navegador y el primer pintado no cambia.
    const lang = (m && (visita ?? document.documentElement.lang.slice(0, 2))) || 'es';
    return <>{lineaProveedor(text, main, m, lang)}</>;
}

/** Bajo el total del carrito: los pesos que se cobran, cuando el monto grande sale en otra moneda. */
// REQ-11837
export function CobroEnPesos({ text, lang = 'es', aprox, className }: { text: string; lang?: string; aprox?: string; className?: string }) {
    const t = cobroEnPesos(text, useMonedaVisitante(), lang, aprox);
    return t ? <span data-cobro-pesos className={className}>{t}</span> : null;
}
