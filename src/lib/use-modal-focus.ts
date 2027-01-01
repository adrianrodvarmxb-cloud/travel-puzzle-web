'use client';
import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const abiertos: HTMLElement[] = []; // con dos paneles encimados, solo el de arriba atiende el teclado

// REQ-12353 REQ-12354: mientras un panel modal está abierto, el foco entra, no se sale, Escape lo cierra y al cerrar vuelve a donde estaba.
export function useModalFocus(ref: RefObject<HTMLElement | null>, onClose: () => void, active = true) {
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        const el = ref.current;
        if (!active || !el) return;
        const before = document.activeElement as HTMLElement | null;
        // Lo oculto o inerte no puede recibir foco: si cuenta, Tab se atora.
        const items = () => [...el.querySelectorAll<HTMLElement>(FOCUSABLES)].filter((x) => x.getClientRects().length > 0 && !x.closest('[inert]'));
        abiertos.push(el);
        items()[0]?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (abiertos.at(-1) !== el) return;
            if (e.key === 'Escape') close.current();
            if (e.key !== 'Tab') return;
            const all = items();
            if (!all.length) { e.preventDefault(); return; }
            const i = all.indexOf(document.activeElement as HTMLElement);
            const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : (i < 0 || i === all.length - 1 ? 0 : i + 1);
            e.preventDefault();
            all[next].focus();
        };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); abiertos.splice(abiertos.indexOf(el), 1); before?.focus(); };
    }, [active, ref]);
}
