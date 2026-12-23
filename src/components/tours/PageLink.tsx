import type { MouseEvent, ReactNode } from 'react';

const CLS = 'rounded-xl border border-white/20 px-5 py-3 font-semibold text-white';

/** REQ-12001: «Anterior» y «Siguiente» como enlaces: los buscadores los siguen y se pueden abrir en otra pestaña. El clic normal pagina sin recargar. */
export function PageLink({ page, total, href, onGo, children }: { page: number; total: number; href: (n: number) => string; onGo: (n: number) => void; children: ReactNode }) {
    if (page < 1 || page > total) return <span aria-disabled="true" className={`${CLS} opacity-40`}>{children}</span>;
    const go = (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onGo(page);
    };
    return <a href={href(page)} onClick={go} className={`${CLS} hover:border-[#008DFF]`}>{children}</a>;
}
