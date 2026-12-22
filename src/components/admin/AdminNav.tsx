import Link from 'next/link';
import { adminSecciones } from '@/layout/lib/nav-model';

/** REQ-11703: barra de arriba del gestor; las mismas secciones en cada pantalla, con la actual en blanco. */
export function AdminNav({ actual, className = 'mb-2.5' }: { actual: string; className?: string }) {
    return (
        <nav aria-label="Secciones del gestor" className={`font-data flex flex-wrap gap-x-4 gap-y-2 text-xs uppercase tracking-[0.3em] text-[#008DFF] ${className}`}>
            {adminSecciones(actual).map((s) => (
                <Link key={s.href} href={s.href} aria-current={s.actual ? 'page' : undefined} className={s.actual ? 'text-white' : undefined}>{s.label}</Link>
            ))}
        </nav>
    );
}
