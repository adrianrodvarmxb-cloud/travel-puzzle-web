'use client';

import { useEffect } from 'react';

/** REQ-11977: cada paso recarga la página; el foco va al cuerpo del paso. `autofocus` del HTML no basta con la página en streaming. */
export function FocoAlPaso() {
    useEffect(() => {
        if (document.activeElement === document.body) document.querySelector<HTMLElement>('[data-cuerpo]')?.focus({ preventScroll: true });
        // REQ-12363: al elegir fecha la página recarga arriba y los horarios quedaban fuera de la pantalla.
        document.querySelector('[data-horarios]')?.scrollIntoView({ block: 'nearest' });
    }, []);
    return null;
}
