'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { idasYVueltas, rutaConAviso, SEGUNDOS_SIN_ACTIVIDAD, VUELTAS } from '@/booking/lib/mila-sitio-reglas';

const YA = 'tp-mila-aviso';
const yaOfrecido = () => { try { return sessionStorage.getItem(YA) === '1'; } catch { return true; } };

/** REQ-12513: ofrece ayuda una sola vez por visita: sin actividad, con idas y vueltas o con una búsqueda sin resultados. */
export function useOfrecerAyuda(ruta: string, activo: boolean) {
    const [ofrece, setOfrece] = useState(false);
    const recorrido = useRef<string[]>([]);
    const callar = useCallback(() => {
        setOfrece(false);
        try { sessionStorage.setItem(YA, '1'); } catch { /* sin almacenamiento no se ofrece */ }
    }, []);

    useEffect(() => {
        if (recorrido.current.at(-1) !== ruta) recorrido.current = [...recorrido.current, ruta].slice(-30);
        if (!activo || !rutaConAviso(ruta) || yaOfrecido()) return;
        // No encima del aviso de cookies ni mientras se escribe.
        const ofrecer = () => {
            if (document.hidden || yaOfrecido() || document.querySelector('[data-aviso=cookies]') || document.activeElement?.matches('input, textarea, select')) return;
            setOfrece(true);
        };
        if (idasYVueltas(recorrido.current) >= VUELTAS) ofrecer();
        let quieto = window.setTimeout(ofrecer, SEGUNDOS_SIN_ACTIVIDAD * 1000);
        const actividad = () => { window.clearTimeout(quieto); quieto = window.setTimeout(ofrecer, SEGUNDOS_SIN_ACTIVIDAD * 1000); };
        const eventos = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
        eventos.forEach((e) => window.addEventListener(e, actividad, { passive: true }));
        const vacio = window.setInterval(() => { if (document.querySelector('[data-sin-resultados]')) ofrecer(); }, 2000);
        return () => {
            window.clearTimeout(quieto);
            window.clearInterval(vacio);
            eventos.forEach((e) => window.removeEventListener(e, actividad));
            setOfrece(false);
        };
    }, [ruta, activo]);

    return { ofrece, callar };
}
